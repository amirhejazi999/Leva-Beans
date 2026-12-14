import { Router } from 'express';
import crypto from 'node:crypto';
import {
  all, get, run, tx, mapProduct, mapPost, mapReview, mapOrder, mapUser, getSettings, effectivePrice, PRODUCT_SELECT,
} from '../db.js';
import { optionalAuth, requireAuth, signToken, verifyPassword, normalizePhone } from '../auth.js';
import { sendOtpSms, smsConfigured } from '../sms.js';

/* Each OTP is a paid SMS: cap requests per phone and per IP (in-memory, resets on restart). */
const hits = new Map();
function overLimit(key, max, windowMs) {
  const now = Date.now();
  const list = (hits.get(key) || []).filter(t => now - t < windowMs);
  if (list.length >= max) { hits.set(key, list); return true; }
  list.push(now); hits.set(key, list);
  if (hits.size > 50_000) hits.clear();
  return false;
}

/* Admin login lockout: 5 failures per ip+username locks that pair for 15 minutes. */
const loginFails = new Map();
const LOGIN_MAX = 5;
const LOGIN_LOCK_MS = 15 * 60_000;

const r = Router();
r.use(optionalAuth);

const bad = (res, msg, code = 400) => res.status(code).json({ error: msg });
const listProduct = row => { const p = mapProduct(row); delete p.description; delete p.seoTitle; delete p.seoDescription; return p; };

/* ---------- stock reservation ---------- */

/*
 * Stock is taken when the order is created, not when it is paid: otherwise two customers can
 * pass the "in stock" check and both pay for the last unit. Each take is a single conditional
 * UPDATE, so it is atomic. A NULL stock_qty means unlimited and never blocks.
 * Released when payment fails and re-taken on retry.
 */
function reserve(lines) {
  const taken = [];
  for (const l of lines) {
    const res = run(
      `UPDATE products SET stock_qty = CASE WHEN stock_qty IS NULL THEN NULL ELSE stock_qty - ? END
       WHERE id = ? AND (stock_qty IS NULL OR stock_qty >= ?)`,
      l.qty, l.productId, l.qty);
    if (!res.changes) { release(taken); return l; }
    run('UPDATE products SET in_stock = 0 WHERE id = ? AND stock_qty = 0', l.productId);
    taken.push(l);
  }
  return null;
}

function release(lines) {
  for (const l of lines) {
    run('UPDATE products SET stock_qty = CASE WHEN stock_qty IS NULL THEN NULL ELSE stock_qty + ? END WHERE id = ?', l.qty, l.productId);
    run('UPDATE products SET in_stock = 1 WHERE id = ? AND stock_qty IS NOT NULL AND stock_qty > 0', l.productId);
  }
}

/* ---------- settings / catalog ---------- */

r.get('/settings', (_req, res) => {
  const s = getSettings();
  res.json({ store: s.store, contact: s.contact, shipping: s.shipping, home: s.home, faq: s.faq, seo: s.seo });
});

r.get('/categories', (_req, res) => {
  const rows = all(`SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.status = 'published' AND (p.category_id = c.id OR p.category_id IN (SELECT id FROM categories WHERE parent_id = c.id))) AS count
    FROM categories c ORDER BY sort, id`);
  res.json(rows.map(c => ({ id: c.id, slug: c.slug, name: c.name, parentId: c.parent_id, description: c.description, image: c.image, count: c.count })));
});

r.get('/brands', (_req, res) => {
  res.json(all(`SELECT brand AS name, COUNT(*) AS count FROM products WHERE status = 'published' AND brand != '' GROUP BY brand ORDER BY count DESC`));
});

function categoryIds(slug) {
  const c = get('SELECT id FROM categories WHERE slug = ?', slug);
  if (!c) return [-1];
  return [c.id, ...all('SELECT id FROM categories WHERE parent_id = ?', c.id).map(x => x.id)];
}

r.get('/products', (req, res) => {
  const q = req.query;
  const where = [`p.status = 'published'`];
  const params = [];
  if (q.q) { where.push('(p.name LIKE ? OR p.brand LIKE ? OR p.excerpt LIKE ?)'); const s = `%${q.q}%`; params.push(s, s, s); }
  if (q.category) { const ids = categoryIds(String(q.category)); where.push(`p.category_id IN (${ids.map(() => '?').join(',')})`); params.push(...ids); }
  if (q.brand) { const b = String(q.brand).split(','); where.push(`p.brand IN (${b.map(() => '?').join(',')})`); params.push(...b); }
  if (q.usage) { where.push(`(p.usage = ? OR p.usage = 'both')`); params.push(String(q.usage)); }
  if (q.inStock === '1') where.push('p.in_stock = 1');
  if (q.featured === '1') where.push('p.featured = 1');
  if (q.onSale === '1') {
    where.push(`p.sale_price IS NOT NULL AND p.sale_price < p.price AND (p.sale_ends_at IS NULL OR p.sale_ends_at > ?)`);
    params.push(new Date().toISOString());
  }
  if (q.ids) { const ids = String(q.ids).split(',').map(Number).filter(Boolean); where.push(`p.id IN (${ids.map(() => '?').join(',') || 'NULL'})`); params.push(...ids); }
  if (q.slugs) { const s = String(q.slugs).split(','); where.push(`p.slug IN (${s.map(() => '?').join(',')})`); params.push(...s); }
  if (q.min) { where.push('COALESCE(p.sale_price, p.price) >= ?'); params.push(Number(q.min)); }
  if (q.max) { where.push('COALESCE(p.sale_price, p.price) <= ?'); params.push(Number(q.max)); }

  const sorts = {
    newest: 'p.created_at DESC, p.id DESC', popular: 'p.sales_count DESC, p.id DESC',
    'price-asc': 'p.price IS NULL, COALESCE(p.sale_price, p.price) ASC', 'price-desc': 'COALESCE(p.sale_price, p.price) DESC',
    default: 'p.in_stock DESC, p.featured DESC, p.sales_count DESC, p.id DESC',
  };
  const order = sorts[q.sort] || sorts.default;
  const limit = Math.min(Number(q.limit) || 12, 100);
  const page = Math.max(Number(q.page) || 1, 1);
  const whereSql = where.join(' AND ');
  const total = get(`SELECT COUNT(*) AS n FROM products p WHERE ${whereSql}`, ...params).n;
  const rows = all(`${PRODUCT_SELECT} WHERE ${whereSql} ORDER BY ${order} LIMIT ? OFFSET ?`, ...params, limit, (page - 1) * limit);
  const range = get(`SELECT MIN(COALESCE(sale_price, price)) AS min, MAX(COALESCE(sale_price, price)) AS max FROM products WHERE status = 'published' AND price IS NOT NULL`);
  res.json({ items: rows.map(listProduct), total, page, pages: Math.ceil(total / limit), priceRange: range });
});

r.get('/products/:slug', (req, res) => {
  const row = get(`${PRODUCT_SELECT} WHERE p.slug = ? AND p.status = 'published'`, req.params.slug);
  if (!row) return bad(res, 'محصول پیدا نشد.', 404);
  const p = mapProduct(row);
  p.reviews = all(`SELECT * FROM reviews WHERE product_id = ? AND status = 'approved' ORDER BY created_at DESC`, p.id).map(mapReview);
  p.related = all(`${PRODUCT_SELECT} WHERE p.status = 'published' AND p.category_id = ? AND p.id != ? ORDER BY p.in_stock DESC, p.sales_count DESC LIMIT 8`, p.categoryId, p.id).map(listProduct);
  if (p.categoryId) {
    const cat = get('SELECT c.*, pc.slug AS parent_slug, pc.name AS parent_name FROM categories c LEFT JOIN categories pc ON pc.id = c.parent_id WHERE c.id = ?', p.categoryId);
    p.breadcrumb = [cat.parent_slug && { slug: cat.parent_slug, name: cat.parent_name }, { slug: cat.slug, name: cat.name }].filter(Boolean);
  }
  res.json(p);
});

r.post('/products/:id/reviews', (req, res) => {
  const { rating, body, name } = req.body || {};
  const pid = Number(req.params.id);
  if (!get('SELECT id FROM products WHERE id = ?', pid)) return bad(res, 'محصول پیدا نشد.', 404);
  const rt = Number(rating);
  if (!(rt >= 1 && rt <= 5)) return bad(res, 'امتیاز باید بین ۱ تا ۵ باشد.');
  if (!body || String(body).trim().length < 10) return bad(res, 'متن نظر باید حداقل ۱۰ حرف باشد.');
  const displayName = String(name || req.user?.name || '').trim() || 'کاربر لوا کافی';
  let verified = 0;
  if (req.user) {
    verified = all(`SELECT items FROM orders WHERE user_id = ? AND status IN ('paid','processing','shipped','delivered')`, req.user.id)
      .some(o => JSON.parse(o.items).some(it => it.productId === pid)) ? 1 : 0;
  }
  run('INSERT INTO reviews(product_id, user_id, name, rating, body, verified_buyer) VALUES(?,?,?,?,?,?)',
    pid, req.user?.id ?? null, displayName.slice(0, 60), rt, String(body).trim().slice(0, 2000), verified);
  res.status(201).json({ ok: true, message: 'نظر شما ثبت شد و پس از تأیید نمایش داده می‌شود.' });
});

/* ---------- content ---------- */

r.get('/posts', (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 12, 50);
  const rows = all(`SELECT id, slug, title, excerpt, cover, tags, status, published_at, updated_at FROM posts WHERE status = 'published' ORDER BY published_at DESC LIMIT ?`, limit);
  res.json(rows.map(mapPost));
});

r.get('/posts/:slug', (req, res) => {
  const post = mapPost(get(`SELECT * FROM posts WHERE slug = ? AND status = 'published'`, req.params.slug));
  if (!post) return bad(res, 'مقاله پیدا نشد.', 404);
  post.related = all(`SELECT id, slug, title, excerpt, cover, tags, status, published_at, updated_at FROM posts WHERE status='published' AND id != ? ORDER BY published_at DESC LIMIT 3`, post.id).map(mapPost);
  res.json(post);
});

r.get('/pages/:slug', (req, res) => {
  const p = get('SELECT slug, title, content, updated_at AS updatedAt FROM pages WHERE slug = ?', req.params.slug);
  if (!p) return bad(res, 'صفحه پیدا نشد.', 404);
  res.json(p);
});

r.post('/inquiries', (req, res) => {
  const { type, name, phone, business, city, message, meta } = req.body || {};
  if (!['wholesale', 'contact'].includes(type)) return bad(res, 'نوع درخواست نامعتبر است.');
  const ph = normalizePhone(phone);
  if (!name || !String(name).trim()) return bad(res, 'نام را وارد کنید.');
  if (!ph) return bad(res, 'شماره موبایل معتبر نیست.');
  if (type === 'contact' && (!message || String(message).trim().length < 5)) return bad(res, 'متن پیام را وارد کنید.');
  run('INSERT INTO inquiries(type, name, phone, business, city, message, meta) VALUES(?,?,?,?,?,?,?)',
    type, String(name).slice(0, 100), ph, String(business || '').slice(0, 100), String(city || '').slice(0, 60),
    String(message || '').slice(0, 3000), JSON.stringify(meta || {}));
  res.status(201).json({ ok: true });
});

/* ---------- auth ---------- */

r.post('/auth/otp/request', async (req, res) => {
  const phone = normalizePhone(req.body?.phone);
  if (!phone) return bad(res, 'شماره موبایل معتبر نیست. مثال: ۰۹۱۲۳۴۵۶۷۸۹');
  const existing = get('SELECT expires_at FROM otp_codes WHERE phone = ?', phone);
  if (existing && existing.expires_at - Date.now() > 90_000) return bad(res, 'کد قبلی هنوز معتبر است. کمی بعد دوباره تلاش کنید.', 429);
  if (overLimit(`p:${phone}`, 5, 3_600_000) || overLimit(`i:${req.ip}`, 15, 3_600_000)) {
    return bad(res, 'درخواست‌های ورود زیاد بود. لطفاً یک ساعت دیگر دوباره تلاش کنید.', 429);
  }
  const code = String(crypto.randomInt(10000, 100000));
  run(`INSERT INTO otp_codes(phone, code, expires_at, attempts) VALUES(?,?,?,0)
    ON CONFLICT(phone) DO UPDATE SET code = excluded.code, expires_at = excluded.expires_at, attempts = 0`, phone, code, Date.now() + 120_000);
  try {
    await sendOtpSms(phone, code);
  } catch (e) {
    console.error('[otp] send failed:', e.message); // provider text stays in the log, never in the response
    run('DELETE FROM otp_codes WHERE phone = ?', phone);
    return bad(res, 'ارسال پیامک با خطا روبه‌رو شد. چند دقیقه دیگر دوباره تلاش کنید.', 503);
  }
  // The code goes back to the browser only in dev mode and only while no SMS provider is configured.
  const dev = process.env.OTP_DEV_MODE !== 'false' && !smsConfigured();
  res.json({ ok: true, expiresIn: 120, ...(dev ? { devCode: code } : {}) });
});

r.post('/auth/otp/verify', (req, res) => {
  const phone = normalizePhone(req.body?.phone);
  const code = String(req.body?.code || '').replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
  const row = phone && get('SELECT * FROM otp_codes WHERE phone = ?', phone);
  if (!row || row.expires_at < Date.now()) return bad(res, 'کد منقضی شده است. دوباره درخواست دهید.');
  if (row.attempts >= 5) return bad(res, 'تعداد تلاش‌ها زیاد بود. کد جدید بگیرید.', 429);
  if (row.code !== code) { run('UPDATE otp_codes SET attempts = attempts + 1 WHERE phone = ?', phone); return bad(res, 'کد واردشده درست نیست.'); }
  run('DELETE FROM otp_codes WHERE phone = ?', phone);
  let user = get('SELECT * FROM users WHERE phone = ?', phone);
  const isNew = !user;
  if (!user) { run('INSERT INTO users(phone) VALUES(?)', phone); user = get('SELECT * FROM users WHERE phone = ?', phone); }
  const u = mapUser(user);
  res.json({ token: signToken(u), user: u, isNew });
});

r.post('/auth/admin/login', (req, res) => {
  const username = String(req.body?.username || '').trim();
  const key = `${req.ip}:${username.toLowerCase()}`;
  const now = Date.now();
  const rec = loginFails.get(key);
  if (rec?.until > now) {
    return bad(res, `تلاش‌های ناموفق زیاد بود. ${Math.ceil((rec.until - now) / 60000).toLocaleString('fa-IR')} دقیقه دیگر دوباره تلاش کنید.`, 429);
  }
  const user = get(`SELECT * FROM users WHERE username = ? AND role = 'admin'`, username);
  const ok = !!user && verifyPassword(String(req.body?.password || ''), user.password_hash);
  if (!ok) {
    const n = !rec || (rec.until && rec.until <= now) ? 1 : (rec.n ?? 0) + 1;
    loginFails.set(key, n >= LOGIN_MAX ? { n, until: now + LOGIN_LOCK_MS } : { n, until: 0 });
    if (loginFails.size > 5000) for (const [k, v] of loginFails) if (!v.until || v.until < now) loginFails.delete(k);
    const left = LOGIN_MAX - n;
    return bad(res, left > 0
      ? `نام کاربری یا رمز عبور اشتباه است. ${left.toLocaleString('fa-IR')} تلاش باقی مانده.`
      : 'تلاش‌های ناموفق زیاد بود. ۱۵ دقیقه صبر کنید.', 401);
  }
  loginFails.delete(key);
  const u = mapUser(user);
  res.json({ token: signToken(u), user: u });
});

/* ---------- account ---------- */

r.get('/me', requireAuth, (req, res) => res.json(req.user));

r.put('/me', requireAuth, (req, res) => {
  const { name, email, addresses } = req.body || {};
  run('UPDATE users SET name = COALESCE(?, name), email = COALESCE(?, email), addresses = COALESCE(?, addresses) WHERE id = ?',
    name != null ? String(name).slice(0, 80) : null, email != null ? String(email).slice(0, 120) : null,
    Array.isArray(addresses) ? JSON.stringify(addresses.slice(0, 5)) : null, req.user.id);
  res.json(mapUser(get('SELECT * FROM users WHERE id = ?', req.user.id)));
});

r.get('/me/orders', requireAuth, (req, res) => {
  res.json(all('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC', req.user.id).map(mapOrder));
});

r.get('/me/wishlist', requireAuth, (req, res) => {
  res.json(all(`${PRODUCT_SELECT} JOIN wishlist w ON w.product_id = p.id WHERE w.user_id = ?`, req.user.id).map(listProduct));
});
r.post('/me/wishlist/:id', requireAuth, (req, res) => {
  run('INSERT OR IGNORE INTO wishlist(user_id, product_id) VALUES(?, ?)', req.user.id, Number(req.params.id));
  res.json({ ok: true });
});
r.delete('/me/wishlist/:id', requireAuth, (req, res) => {
  run('DELETE FROM wishlist WHERE user_id = ? AND product_id = ?', req.user.id, Number(req.params.id));
  res.json({ ok: true });
});

/* ---------- cart pricing / orders ---------- */

function priceCart(items, couponCode, shippingMethod) {
  const settings = getSettings();
  const lines = [];
  const problems = [];
  for (const it of Array.isArray(items) ? items : []) {
    const row = get(`${PRODUCT_SELECT} WHERE p.id = ? AND p.status = 'published'`, Number(it.productId));
    if (!row) { problems.push('یکی از محصولات سبد دیگر موجود نیست.'); continue; }
    const p = mapProduct(row);
    const qty = Math.max(1, Math.min(20, Number(it.qty) || 1));
    let price = p.finalPrice; let inStock = p.inStock; let variant = '';
    if (p.variants.length) {
      const v = p.variants.find(v => v.label === it.variant) || null;
      if (!v) { problems.push(`برای «${p.name}» گزینه را انتخاب کنید.`); continue; }
      variant = v.label; price = v.price; inStock = v.inStock;
    }
    if (!inStock || !price) { problems.push(`«${p.name}${variant ? ' – ' + variant : ''}» ناموجود است.`); continue; }
    const color = p.colors.includes(it.color) ? it.color : (p.colors[0] || '');
    lines.push({ productId: p.id, slug: p.slug, name: p.name, image: p.images[0] || '', variant, color, qty, price, lineTotal: price * qty });
  }
  const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
  let discount = 0; let coupon = null; let couponError = null;
  if (couponCode) {
    const c = get('SELECT * FROM coupons WHERE code = ? COLLATE NOCASE', String(couponCode).trim());
    if (!c || !c.active) couponError = 'کد تخفیف معتبر نیست.';
    else if (c.expires_at && new Date(c.expires_at) < new Date()) couponError = 'کد تخفیف منقضی شده است.';
    else if (c.max_uses != null && c.used >= c.max_uses) couponError = 'ظرفیت این کد تخفیف تمام شده است.';
    else if (subtotal < c.min_total) couponError = `حداقل مبلغ سفارش برای این کد ${c.min_total.toLocaleString('fa-IR')} تومان است.`;
    else { coupon = c.code; discount = c.type === 'percent' ? Math.round(subtotal * c.value / 100) : Math.min(c.value, subtotal); }
  }
  const sh = settings.shipping;
  const free = subtotal - discount >= sh.freeThreshold;
  const shipping = !lines.length ? 0 : free ? 0 : shippingMethod === 'yazd_express' ? sh.yazdExpressFee : sh.postFee;
  return { lines, subtotal, discount, coupon, couponError, shipping, total: subtotal - discount + shipping, problems, freeShipping: free };
}

r.post('/cart/quote', (req, res) => {
  const { items, coupon, shippingMethod } = req.body || {};
  res.json(priceCart(items, coupon, shippingMethod || 'post'));
});

r.post('/orders', requireAuth, (req, res) => {
  const { items, coupon, shippingMethod, customer, address, notes } = req.body || {};
  if (!['yazd_express', 'post'].includes(shippingMethod)) return bad(res, 'روش ارسال را انتخاب کنید.');
  const phone = normalizePhone(customer?.phone);
  if (!customer?.name?.trim()) return bad(res, 'نام و نام خانوادگی را وارد کنید.');
  if (!phone) return bad(res, 'شماره موبایل گیرنده معتبر نیست.');
  if (!address?.city?.trim() || !address?.line?.trim() || !address?.province?.trim()) return bad(res, 'نشانی کامل را وارد کنید.');
  const postalCode = String(address.postalCode || '').trim().replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
  if (!postalCode) return bad(res, 'کد پستی را وارد کنید.');
  if (!/^\d{10}$/.test(postalCode)) return bad(res, 'کد پستی باید ۱۰ رقم باشد.');
  if (shippingMethod === 'yazd_express' && !/یزد/.test(address.city)) return bad(res, 'ارسال فوری فقط برای شهر یزد فعال است.');
  const q = priceCart(items, coupon, shippingMethod);
  if (q.problems.length) return bad(res, q.problems.join(' '));
  if (!q.lines.length) return bad(res, 'سبد خرید خالی است.');
  if (coupon && q.couponError) return bad(res, q.couponError);

  const conflict = reserve(q.lines);
  if (conflict) {
    return bad(res, `«${conflict.name}${conflict.variant ? ' – ' + conflict.variant : ''}» همین حالا تمام شد. سبد را بازبینی کنید.`, 409);
  }

  const code = 'LV-' + Date.now().toString(36).toUpperCase().slice(-5) + crypto.randomInt(10, 99);
  let order;
  try {
    order = tx(() => {
      const ins = run(`INSERT INTO orders(code, user_id, status, items, subtotal, shipping, discount, total, coupon, customer, address, shipping_method, notes)
        VALUES(?,?, 'pending_payment', ?,?,?,?,?,?,?,?,?,?)`, code, req.user.id, JSON.stringify(q.lines), q.subtotal, q.shipping, q.discount, q.total,
        q.coupon || '', JSON.stringify({ name: customer.name.trim().slice(0, 80), phone }),
        JSON.stringify({ province: address.province.trim(), city: address.city.trim(), line: address.line.trim().slice(0, 300), postalCode }),
        shippingMethod, String(notes || '').slice(0, 500));
      if (!req.user.name) run('UPDATE users SET name = ? WHERE id = ?', customer.name.trim().slice(0, 80), req.user.id);
      return mapOrder(get('SELECT * FROM orders WHERE id = ?', Number(ins.lastInsertRowid)));
    });
  } catch (e) {
    release(q.lines);
    throw e;
  }
  res.status(201).json(order);
});

r.get('/orders/:code', requireAuth, (req, res) => {
  const o = mapOrder(get('SELECT * FROM orders WHERE code = ?', req.params.code));
  if (!o || (o.userId !== req.user.id && req.user.role !== 'admin')) return bad(res, 'سفارش پیدا نشد.', 404);
  res.json(o);
});

/**
 * Mock payment gateway callback. Replace with a real PSP (Zarinpal, IDPay, ...) verify call in production.
 * The success flag comes from the sandbox page in the storefront.
 * Stock was already reserved at order creation, so only sales counters and coupons move here.
 */
r.post('/orders/:code/pay', requireAuth, (req, res) => {
  const row = get('SELECT * FROM orders WHERE code = ?', req.params.code);
  const o = mapOrder(row);
  if (!o || o.userId !== req.user.id) return bad(res, 'سفارش پیدا نشد.', 404);
  if (o.status !== 'pending_payment') return res.json(o);
  if (!req.body?.success) {
    tx(() => {
      run(`UPDATE orders SET status = 'failed', updated_at = datetime('now') WHERE id = ?`, o.id);
      release(o.items);
    });
    return res.json(mapOrder(get('SELECT * FROM orders WHERE id = ?', o.id)));
  }
  tx(() => {
    run(`UPDATE orders SET status = 'paid', payment_ref = ?, updated_at = datetime('now') WHERE id = ?`, 'SANDBOX-' + crypto.randomInt(100000, 999999), o.id);
    if (o.coupon) run('UPDATE coupons SET used = used + 1 WHERE code = ?', o.coupon);
    for (const it of o.items) run('UPDATE products SET sales_count = sales_count + ? WHERE id = ?', it.qty, it.productId);
  });
  res.json(mapOrder(get('SELECT * FROM orders WHERE id = ?', o.id)));
});

r.post('/orders/:code/retry', requireAuth, (req, res) => {
  const o = mapOrder(get('SELECT * FROM orders WHERE code = ?', req.params.code));
  if (!o || o.userId !== req.user.id) return bad(res, 'سفارش پیدا نشد.', 404);
  if (o.status === 'failed') {
    const conflict = reserve(o.items);
    if (conflict) return bad(res, `«${conflict.name}» ناموجود شد. سفارش جدید ثبت کنید.`, 409);
    run(`UPDATE orders SET status = 'pending_payment', updated_at = datetime('now') WHERE id = ?`, o.id);
  }
  res.json(mapOrder(get('SELECT * FROM orders WHERE id = ?', o.id)));
});

export { effectivePrice };
export default r;
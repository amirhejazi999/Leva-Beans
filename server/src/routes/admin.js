import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  all, get, run, tx, mapProduct, mapOrder, mapPost, mapReview, mapInquiry, mapUser, mapCoupon,
  getSettings, setSetting, PRODUCT_SELECT,
} from '../db.js';
import { optionalAuth, requireAdmin, hashPassword, verifyPassword } from '../auth.js';

const r = Router();
r.use(optionalAuth, requireAdmin);

const bad = (res, msg, code = 400) => res.status(code).json({ error: msg });
const num = v => (v === '' || v == null ? null : Number(v));
const slugify = s => String(s || '').trim().toLowerCase().replace(/[^a-z0-9؀-ۿ]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);

/* ---------- upload ---------- */
const UPLOAD_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'uploads');
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (_req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${path.extname(file.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => cb(null, /^image\/(png|jpe?g|webp|gif|svg\+xml)$/.test(file.mimetype)),
});
r.post('/upload', upload.array('files', 10), (req, res) => {
  if (!req.files?.length) return bad(res, 'فایل تصویری معتبر ارسال نشد (حداکثر ۵ مگابایت).');
  res.json({ urls: req.files.map(f => `/uploads/${f.filename}`) });
});

/* ---------- dashboard ---------- */
const PAID = `('paid','processing','shipped','delivered')`;
r.get('/stats', (_req, res) => {
  const since = d => new Date(Date.now() - d * 86400000).toISOString().replace('T', ' ').slice(0, 19);
  const k = (from, to) => get(`SELECT COUNT(*) AS orders, COALESCE(SUM(total),0) AS revenue FROM orders WHERE status IN ${PAID} AND created_at >= ? AND created_at < ?`, from, to);
  const cur = k(since(30), since(-1));
  const prev = k(since(60), since(30));
  const daily = all(`SELECT substr(created_at,1,10) AS day, COUNT(*) AS orders, SUM(total) AS revenue FROM orders WHERE status IN ${PAID} AND created_at >= ? GROUP BY day ORDER BY day`, since(30));
  res.json({
    revenue30: cur.revenue, orders30: cur.orders, aov30: cur.orders ? Math.round(cur.revenue / cur.orders) : 0,
    revenuePrev30: prev.revenue, ordersPrev30: prev.orders,
    daily,
    statusCounts: Object.fromEntries(all('SELECT status, COUNT(*) AS n FROM orders GROUP BY status').map(x => [x.status, x.n])),
    toFulfil: get(`SELECT COUNT(*) AS n FROM orders WHERE status IN ('paid','processing')`).n,
    newInquiries: get(`SELECT COUNT(*) AS n FROM inquiries WHERE status = 'new'`).n,
    pendingReviews: get(`SELECT COUNT(*) AS n FROM reviews WHERE status = 'pending'`).n,
    customers: get(`SELECT COUNT(*) AS n FROM users WHERE role = 'customer'`).n,
    products: get('SELECT COUNT(*) AS n FROM products').n,
    outOfStock: all(`SELECT id, slug, name, images FROM products WHERE (in_stock = 0 OR (price IS NULL AND variants = '[]')) ORDER BY sales_count DESC LIMIT 8`).map(p => ({ ...p, images: JSON.parse(p.images) })),
    outOfStockCount: get(`SELECT COUNT(*) AS n FROM products WHERE (in_stock = 0 OR (price IS NULL AND variants = '[]'))`).n,
    demoOrders: get('SELECT COUNT(*) AS n FROM orders WHERE is_demo = 1').n,
    topProducts: all('SELECT id, slug, name, images, sales_count FROM products ORDER BY sales_count DESC LIMIT 5').map(p => ({ ...p, images: JSON.parse(p.images) })),
    recentOrders: all('SELECT * FROM orders ORDER BY created_at DESC LIMIT 6').map(mapOrder),
  });
});

/* ---------- products ---------- */
r.get('/products', (req, res) => {
  const q = req.query; const where = ['1=1']; const params = [];
  if (q.q) { where.push('(p.name LIKE ? OR p.slug LIKE ? OR p.brand LIKE ?)'); params.push(`%${q.q}%`, `%${q.q}%`, `%${q.q}%`); }
  if (q.category) { where.push('(p.category_id = ? OR p.category_id IN (SELECT id FROM categories WHERE parent_id = ?))'); params.push(Number(q.category), Number(q.category)); }
  if (q.stock === 'in') where.push(`NOT (p.in_stock = 0 OR (p.price IS NULL AND p.variants = '[]'))`);
  if (q.stock === 'out') where.push(`(p.in_stock = 0 OR (p.price IS NULL AND p.variants = '[]'))`);
  if (q.status) { where.push('p.status = ?'); params.push(q.status); }
  const limit = Math.min(Number(q.limit) || 20, 100); const page = Math.max(Number(q.page) || 1, 1);
  const total = get(`SELECT COUNT(*) AS n FROM products p WHERE ${where.join(' AND ')}`, ...params).n;
  const rows = all(`${PRODUCT_SELECT} WHERE ${where.join(' AND ')} ORDER BY p.updated_at DESC, p.id DESC LIMIT ? OFFSET ?`, ...params, limit, (page - 1) * limit);
  res.json({ items: rows.map(x => { const p = mapProduct(x); delete p.description; return p; }), total, page, pages: Math.ceil(total / limit) });
});

r.get('/products/:id', (req, res) => {
  const p = mapProduct(get(`${PRODUCT_SELECT} WHERE p.id = ?`, Number(req.params.id)));
  if (!p) return bad(res, 'محصول پیدا نشد.', 404);
  res.json(p);
});

function productPayload(b) {
  const name = String(b.name || '').trim();
  if (!name) throw new Error('نام محصول الزامی است.');
  const slug = slugify(b.slug || name);
  if (!slug) throw new Error('نامک (slug) معتبر نیست.');
  const price = num(b.price); const sale = num(b.salePrice);
  if (price != null && price < 0) throw new Error('قیمت نامعتبر است.');
  if (sale != null && price != null && sale >= price) throw new Error('قیمت حراج باید کمتر از قیمت اصلی باشد.');
  const variants = (Array.isArray(b.variants) ? b.variants : []).filter(v => v.label?.trim()).map(v => ({
    label: v.label.trim(), sku: v.sku || '', price: num(v.price), inStock: !!v.inStock,
  }));
  return [
    slug, name, String(b.brand || '').trim(), num(b.categoryId), ['home', 'cafe', 'both'].includes(b.usage) ? b.usage : 'both',
    price, sale, b.saleEndsAt || null, b.inStock ? 1 : 0, num(b.stockQty),
    JSON.stringify((b.images || []).filter(Boolean)), JSON.stringify((b.specs || []).filter(s => s.key?.trim() && s.value?.trim())),
    JSON.stringify((b.colors || []).filter(Boolean)), JSON.stringify(variants), String(b.excerpt || ''), String(b.description || ''),
    String(b.warranty || ''), String(b.seoTitle || ''), String(b.seoDescription || ''), b.featured ? 1 : 0,
    b.status === 'draft' ? 'draft' : 'published',
  ];
}

const COLS = 'slug, name, brand, category_id, usage, price, sale_price, sale_ends_at, in_stock, stock_qty, images, specs, colors, variants, excerpt, description, warranty, seo_title, seo_description, featured, status';

r.post('/products', (req, res) => {
  try {
    const vals = productPayload(req.body || {});
    if (get('SELECT id FROM products WHERE slug = ?', vals[0])) return bad(res, 'این نامک قبلاً استفاده شده است.');
    const ins = run(`INSERT INTO products(${COLS}) VALUES(${COLS.split(',').map(() => '?').join(',')})`, ...vals);
    res.status(201).json(mapProduct(get(`${PRODUCT_SELECT} WHERE p.id = ?`, Number(ins.lastInsertRowid))));
  } catch (e) { bad(res, e.message); }
});

r.put('/products/:id', (req, res) => {
  const id = Number(req.params.id);
  try {
    const vals = productPayload(req.body || {});
    if (get('SELECT id FROM products WHERE slug = ? AND id != ?', vals[0], id)) return bad(res, 'این نامک قبلاً استفاده شده است.');
    run(`UPDATE products SET ${COLS.split(',').map(c => `${c.trim()} = ?`).join(', ')}, updated_at = datetime('now') WHERE id = ?`, ...vals, id);
    res.json(mapProduct(get(`${PRODUCT_SELECT} WHERE p.id = ?`, id)));
  } catch (e) { bad(res, e.message); }
});

r.patch('/products/:id', (req, res) => {
  const id = Number(req.params.id); const b = req.body || {};
  if ('inStock' in b) run(`UPDATE products SET in_stock = ?, updated_at = datetime('now') WHERE id = ?`, b.inStock ? 1 : 0, id);
  if ('featured' in b) run(`UPDATE products SET featured = ?, updated_at = datetime('now') WHERE id = ?`, b.featured ? 1 : 0, id);
  if ('status' in b) run(`UPDATE products SET status = ?, updated_at = datetime('now') WHERE id = ?`, b.status === 'draft' ? 'draft' : 'published', id);
  if ('price' in b) run(`UPDATE products SET price = ?, updated_at = datetime('now') WHERE id = ?`, num(b.price), id);
  res.json(mapProduct(get(`${PRODUCT_SELECT} WHERE p.id = ?`, id)));
});

r.delete('/products/:id', (req, res) => {
  run('DELETE FROM products WHERE id = ?', Number(req.params.id));
  res.json({ ok: true });
});

/* ---------- categories ---------- */
r.get('/categories', (_req, res) => {
  res.json(all(`SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) AS count FROM categories c ORDER BY sort, id`)
    .map(c => ({ id: c.id, slug: c.slug, name: c.name, parentId: c.parent_id, description: c.description, image: c.image, sort: c.sort, count: c.count })));
});
function catVals(b, id) {
  const name = String(b.name || '').trim(); if (!name) throw new Error('نام دسته الزامی است.');
  const slug = slugify(b.slug || name);
  const parent = num(b.parentId);
  if (parent && id && parent === id) throw new Error('دسته نمی‌تواند والد خودش باشد.');
  if (parent && get('SELECT parent_id FROM categories WHERE id = ?', parent)?.parent_id) throw new Error('حداکثر دو سطح دسته‌بندی مجاز است.');
  return [slug, name, parent, String(b.description || ''), String(b.image || ''), Number(b.sort) || 0];
}
r.post('/categories', (req, res) => {
  try {
    const v = catVals(req.body || {});
    if (get('SELECT id FROM categories WHERE slug = ?', v[0])) return bad(res, 'این نامک تکراری است.');
    const ins = run('INSERT INTO categories(slug, name, parent_id, description, image, sort) VALUES(?,?,?,?,?,?)', ...v);
    res.status(201).json({ id: Number(ins.lastInsertRowid) });
  } catch (e) { bad(res, e.message); }
});
r.put('/categories/:id', (req, res) => {
  const id = Number(req.params.id);
  try {
    const v = catVals(req.body || {}, id);
    if (get('SELECT id FROM categories WHERE slug = ? AND id != ?', v[0], id)) return bad(res, 'این نامک تکراری است.');
    run('UPDATE categories SET slug=?, name=?, parent_id=?, description=?, image=?, sort=? WHERE id = ?', ...v, id);
    res.json({ ok: true });
  } catch (e) { bad(res, e.message); }
});
r.delete('/categories/:id', (req, res) => {
  const id = Number(req.params.id);
  const n = get('SELECT COUNT(*) AS n FROM products WHERE category_id = ?', id).n;
  if (n) return bad(res, `${n.toLocaleString('fa-IR')} محصول در این دسته است. ابتدا آن‌ها را منتقل کنید.`);
  run('UPDATE categories SET parent_id = NULL WHERE parent_id = ?', id);
  run('DELETE FROM categories WHERE id = ?', id);
  res.json({ ok: true });
});

/* ---------- orders ---------- */
const ORDER_STATUSES = ['pending_payment', 'failed', 'paid', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded'];
r.get('/orders', (req, res) => {
  const q = req.query; const where = ['1=1']; const params = [];
  if (q.status) { where.push('status = ?'); params.push(q.status); }
  if (q.q) { where.push('(code LIKE ? OR customer LIKE ?)'); params.push(`%${q.q}%`, `%${q.q}%`); }
  const limit = Math.min(Number(q.limit) || 20, 100); const page = Math.max(Number(q.page) || 1, 1);
  const total = get(`SELECT COUNT(*) AS n FROM orders WHERE ${where.join(' AND ')}`, ...params).n;
  const rows = all(`SELECT * FROM orders WHERE ${where.join(' AND ')} ORDER BY created_at DESC LIMIT ? OFFSET ?`, ...params, limit, (page - 1) * limit);
  res.json({ items: rows.map(mapOrder), total, page, pages: Math.ceil(total / limit) });
});
r.get('/orders/:id', (req, res) => {
  const o = mapOrder(get('SELECT * FROM orders WHERE id = ?', Number(req.params.id)));
  if (!o) return bad(res, 'سفارش پیدا نشد.', 404);
  o.user = o.userId ? mapUser(get('SELECT * FROM users WHERE id = ?', o.userId)) : null;
  res.json(o);
});
r.patch('/orders/:id', (req, res) => {
  const id = Number(req.params.id); const b = req.body || {};
  if (b.status && !ORDER_STATUSES.includes(b.status)) return bad(res, 'وضعیت نامعتبر است.');
  const before = mapOrder(get('SELECT * FROM orders WHERE id = ?', id));
  if (!before) return bad(res, 'سفارش پیدا نشد.', 404);
  const counted = ['paid', 'processing', 'shipped', 'delivered'];
  const releasing = ['cancelled', 'refunded', 'failed'];
  if (b.status && releasing.includes(b.status)) {
    if (counted.includes(before.status)) {
      // money already came in: give stock, sales count and the coupon use back
      tx(() => {
        for (const it of before.items) {
          run('UPDATE products SET sales_count = MAX(sales_count - ?, 0), stock_qty = CASE WHEN stock_qty IS NULL THEN NULL ELSE stock_qty + ? END WHERE id = ?', it.qty, it.qty, it.productId);
          run('UPDATE products SET in_stock = 1 WHERE id = ? AND stock_qty IS NOT NULL AND stock_qty > 0', it.productId);
        }
        if (before.coupon) run('UPDATE coupons SET used = MAX(used - 1, 0) WHERE code = ?', before.coupon);
      });
    } else if (before.status === 'pending_payment') {
      // stock was held at checkout but never paid for — release it, nothing else to undo
      tx(() => {
        for (const it of before.items) {
          run('UPDATE products SET stock_qty = CASE WHEN stock_qty IS NULL THEN NULL ELSE stock_qty + ? END WHERE id = ?', it.qty, it.productId);
          run('UPDATE products SET in_stock = 1 WHERE id = ? AND stock_qty IS NOT NULL AND stock_qty > 0', it.productId);
        }
      });
    }
  }
  run(`UPDATE orders SET status = COALESCE(?, status), tracking_code = COALESCE(?, tracking_code), admin_note = COALESCE(?, admin_note), updated_at = datetime('now') WHERE id = ?`,
    b.status ?? null, b.trackingCode ?? null, b.adminNote ?? null, id);
  res.json(mapOrder(get('SELECT * FROM orders WHERE id = ?', id)));
});

/* ---------- customers ---------- */
r.get('/customers', (req, res) => {
  const q = req.query; const where = [`u.role = 'customer'`]; const params = [];
  if (q.q) { where.push('(u.phone LIKE ? OR u.name LIKE ?)'); params.push(`%${q.q}%`, `%${q.q}%`); }
  const rows = all(`SELECT u.*, (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS order_count,
      (SELECT COALESCE(SUM(total),0) FROM orders o WHERE o.user_id = u.id AND o.status IN ${PAID}) AS spent
    FROM users u WHERE ${where.join(' AND ')} ORDER BY u.created_at DESC LIMIT 200`, ...params);
  res.json(rows.map(u => ({ ...mapUser(u), orderCount: u.order_count, spent: u.spent })));
});
r.get('/customers/:id', (req, res) => {
  const u = mapUser(get(`SELECT * FROM users WHERE id = ?`, Number(req.params.id)));
  if (!u) return bad(res, 'مشتری پیدا نشد.', 404);
  u.orders = all('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC', u.id).map(mapOrder);
  res.json(u);
});

/* ---------- reviews ---------- */
r.get('/reviews', (req, res) => {
  const where = req.query.status ? 'WHERE r.status = ?' : '';
  const rows = all(`SELECT r.*, p.name AS product_name, p.slug AS product_slug FROM reviews r JOIN products p ON p.id = r.product_id ${where} ORDER BY r.created_at DESC LIMIT 200`, ...(req.query.status ? [req.query.status] : []));
  res.json(rows.map(mapReview));
});
r.patch('/reviews/:id', (req, res) => {
  const b = req.body || {};
  if (b.status && !['pending', 'approved', 'rejected'].includes(b.status)) return bad(res, 'وضعیت نامعتبر است.');
  run('UPDATE reviews SET status = COALESCE(?, status), reply = COALESCE(?, reply) WHERE id = ?', b.status ?? null, b.reply ?? null, Number(req.params.id));
  res.json({ ok: true });
});
r.delete('/reviews/:id', (req, res) => { run('DELETE FROM reviews WHERE id = ?', Number(req.params.id)); res.json({ ok: true }); });

/* ---------- posts ---------- */
r.get('/posts', (_req, res) => res.json(all('SELECT id, slug, title, excerpt, cover, tags, status, published_at, updated_at FROM posts ORDER BY published_at DESC').map(mapPost)));
r.get('/posts/:id', (req, res) => { const p = mapPost(get('SELECT * FROM posts WHERE id = ?', Number(req.params.id))); p ? res.json(p) : bad(res, 'مقاله پیدا نشد.', 404); });
function postVals(b) {
  const title = String(b.title || '').trim(); if (!title) throw new Error('عنوان الزامی است.');
  return [slugify(b.slug || title), title, String(b.excerpt || ''), String(b.content || ''), String(b.cover || ''),
    JSON.stringify(Array.isArray(b.tags) ? b.tags : String(b.tags || '').split(/[،,]/).map(s => s.trim()).filter(Boolean)),
    b.status === 'draft' ? 'draft' : 'published', b.publishedAt || new Date().toISOString().replace('T', ' ').slice(0, 19)];
}
r.post('/posts', (req, res) => {
  try {
    const v = postVals(req.body || {});
    if (get('SELECT id FROM posts WHERE slug = ?', v[0])) return bad(res, 'این نامک تکراری است.');
    const ins = run('INSERT INTO posts(slug, title, excerpt, content, cover, tags, status, published_at) VALUES(?,?,?,?,?,?,?,?)', ...v);
    res.status(201).json(mapPost(get('SELECT * FROM posts WHERE id = ?', Number(ins.lastInsertRowid))));
  } catch (e) { bad(res, e.message); }
});
r.put('/posts/:id', (req, res) => {
  const id = Number(req.params.id);
  try {
    const v = postVals(req.body || {});
    if (get('SELECT id FROM posts WHERE slug = ? AND id != ?', v[0], id)) return bad(res, 'این نامک تکراری است.');
    run(`UPDATE posts SET slug=?, title=?, excerpt=?, content=?, cover=?, tags=?, status=?, published_at=?, updated_at=datetime('now') WHERE id = ?`, ...v, id);
    res.json(mapPost(get('SELECT * FROM posts WHERE id = ?', id)));
  } catch (e) { bad(res, e.message); }
});
r.delete('/posts/:id', (req, res) => { run('DELETE FROM posts WHERE id = ?', Number(req.params.id)); res.json({ ok: true }); });

/* ---------- pages ---------- */
r.get('/pages', (_req, res) => res.json(all('SELECT id, slug, title, content, updated_at AS updatedAt FROM pages ORDER BY id')));
r.put('/pages/:id', (req, res) => {
  const b = req.body || {};
  if (!String(b.title || '').trim()) return bad(res, 'عنوان الزامی است.');
  run(`UPDATE pages SET title = ?, content = ?, updated_at = datetime('now') WHERE id = ?`, b.title.trim(), String(b.content || ''), Number(req.params.id));
  res.json({ ok: true });
});
r.post('/pages', (req, res) => {
  const b = req.body || {}; const slug = slugify(b.slug || b.title);
  if (!b.title?.trim() || !slug) return bad(res, 'عنوان و نامک الزامی است.');
  if (get('SELECT id FROM pages WHERE slug = ?', slug)) return bad(res, 'این نامک تکراری است.');
  const ins = run('INSERT INTO pages(slug, title, content) VALUES(?,?,?)', slug, b.title.trim(), String(b.content || ''));
  res.status(201).json({ id: Number(ins.lastInsertRowid) });
});
r.delete('/pages/:id', (req, res) => {
  const p = get('SELECT slug FROM pages WHERE id = ?', Number(req.params.id));
  if (['about', 'shipping', 'returns', 'warranty', 'privacy'].includes(p?.slug)) return bad(res, 'صفحه‌های اصلی سایت حذف‌شدنی نیستند.');
  run('DELETE FROM pages WHERE id = ?', Number(req.params.id)); res.json({ ok: true });
});

/* ---------- inquiries ---------- */
r.get('/inquiries', (req, res) => {
  const where = []; const params = [];
  if (req.query.type) { where.push('type = ?'); params.push(req.query.type); }
  if (req.query.status) { where.push('status = ?'); params.push(req.query.status); }
  res.json(all(`SELECT * FROM inquiries ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY created_at DESC LIMIT 300`, ...params).map(mapInquiry));
});
r.patch('/inquiries/:id', (req, res) => {
  if (!['new', 'in_progress', 'done'].includes(req.body?.status)) return bad(res, 'وضعیت نامعتبر است.');
  run('UPDATE inquiries SET status = ? WHERE id = ?', req.body.status, Number(req.params.id)); res.json({ ok: true });
});
r.delete('/inquiries/:id', (req, res) => { run('DELETE FROM inquiries WHERE id = ?', Number(req.params.id)); res.json({ ok: true }); });

/* ---------- coupons ---------- */
r.get('/coupons', (_req, res) => res.json(all('SELECT * FROM coupons ORDER BY id DESC').map(mapCoupon)));
function couponVals(b) {
  const code = String(b.code || '').trim().toUpperCase();
  if (!/^[A-Z0-9_-]{3,30}$/.test(code)) throw new Error('کد باید ۳ تا ۳۰ حرف لاتین یا عدد باشد.');
  const value = Number(b.value);
  if (!(value > 0)) throw new Error('مقدار تخفیف نامعتبر است.');
  if (b.type === 'percent' && value > 90) throw new Error('درصد تخفیف حداکثر ۹۰ است.');
  return [code, b.type === 'fixed' ? 'fixed' : 'percent', value, Number(b.minTotal) || 0, num(b.maxUses), b.expiresAt || null, b.active === false ? 0 : 1];
}
r.post('/coupons', (req, res) => {
  try {
    const v = couponVals(req.body || {});
    if (get('SELECT id FROM coupons WHERE code = ?', v[0])) return bad(res, 'این کد قبلاً ساخته شده است.');
    run('INSERT INTO coupons(code, type, value, min_total, max_uses, expires_at, active) VALUES(?,?,?,?,?,?,?)', ...v);
    res.status(201).json({ ok: true });
  } catch (e) { bad(res, e.message); }
});
r.put('/coupons/:id', (req, res) => {
  try {
    const v = couponVals(req.body || {});
    run('UPDATE coupons SET code=?, type=?, value=?, min_total=?, max_uses=?, expires_at=?, active=? WHERE id = ?', ...v, Number(req.params.id));
    res.json({ ok: true });
  } catch (e) { bad(res, e.message); }
});
r.delete('/coupons/:id', (req, res) => { run('DELETE FROM coupons WHERE id = ?', Number(req.params.id)); res.json({ ok: true }); });

/* ---------- settings ---------- */
r.get('/settings', (_req, res) => res.json(getSettings()));
r.put('/settings', (req, res) => {
  const allowed = ['store', 'contact', 'shipping', 'home', 'faq', 'seo'];
  const b = req.body || {};
  if (b.contact) {
    // keep messenger links derived from one source of truth (brief §6.1 #4/#5)
    const intl = String(b.contact.whatsapp || '').replace(/\D/g, '').replace(/^0/, '98');
    if (intl && !/^989\d{9}$/.test(intl)) return bad(res, 'شماره واتساپ باید به شکل ۹۸۹xxxxxxxxx باشد.');
    b.contact.whatsapp = intl;
    b.contact.telegram = String(b.contact.telegram || '').replace(/^@/, '').trim();
    b.contact.instagram = String(b.contact.instagram || '').replace(/^@/, '').trim();
  }
  if (b.home?.specialOfferProductId) {
    const p = get('SELECT in_stock, price, variants FROM products WHERE id = ?', Number(b.home.specialOfferProductId));
    if (!p) return bad(res, 'محصول پیشنهاد ویژه پیدا نشد.');
    if (!p.in_stock || (p.price == null && p.variants === '[]')) return bad(res, 'محصول ناموجود را نمی‌توان در پیشنهاد ویژه نمایش داد.');
  }
  tx(() => { for (const k of allowed) if (b[k] !== undefined) setSetting(k, b[k]); });
  res.json(getSettings());
});

/* ---------- admin account ---------- */
r.put('/account/password', (req, res) => {
  const { current, next } = req.body || {};
  const u = get('SELECT * FROM users WHERE id = ?', req.user.id);
  if (!verifyPassword(String(current || ''), u.password_hash)) return bad(res, 'رمز فعلی درست نیست.');
  if (String(next || '').length < 8) return bad(res, 'رمز جدید باید حداقل ۸ کاراکتر باشد.');
  run('UPDATE users SET password_hash = ? WHERE id = ?', hashPassword(next), req.user.id);
  res.json({ ok: true });
});

export default r;

/* ---------- admin users ---------- */
r.get('/users', (req, res) => {
  const role = req.query.role === 'admin' ? 'admin' : 'customer';
  res.json(all('SELECT * FROM users WHERE role = ? ORDER BY created_at DESC LIMIT 200', role).map(mapUser));
});

r.post('/users', (req, res) => {
  const username = String(req.body?.username || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const role = req.body?.role === 'admin' ? 'admin' : 'customer';
  if (!/^[a-z0-9._-]{3,32}$/.test(username)) return bad(res, 'نام کاربری باید ۳ تا ۳۲ حرف لاتین، عدد، نقطه، خط تیره یا زیرخط باشد.');
  if (password.length < 8) return bad(res, 'رمز عبور حداقل ۸ کاراکتر است.');
  if (get('SELECT id FROM users WHERE username = ?', username)) return bad(res, 'این نام کاربری قبلاً گرفته شده است.');
  const ins = run('INSERT INTO users(username, password_hash, role, name) VALUES(?,?,?,?)',
    username, hashPassword(password), role, String(req.body?.name || '').slice(0, 80));
  res.status(201).json(mapUser(get('SELECT * FROM users WHERE id = ?', Number(ins.lastInsertRowid))));
});

r.delete('/users/:id', (req, res) => {
  const id = Number(req.params.id);
  const u = get('SELECT * FROM users WHERE id = ?', id);
  if (!u) return bad(res, 'کاربر پیدا نشد.', 404);
  if (u.id === req.user.id) return bad(res, 'حساب خودتان را نمی‌توانید حذف کنید.');
  if (u.role === 'admin' && get(`SELECT COUNT(*) AS n FROM users WHERE role = 'admin'`).n <= 1) return bad(res, 'آخرین مدیر را نمی‌توان حذف کرد.');
  run('DELETE FROM users WHERE id = ?', id);
  res.json({ ok: true });
});

/* ---------- admin users ---------- */
r.get('/users', (req, res) => {
  const role = req.query.role === 'admin' ? 'admin' : 'customer';
  res.json(all('SELECT * FROM users WHERE role = ? ORDER BY created_at DESC LIMIT 200', role).map(mapUser));
});

r.post('/users', (req, res) => {
  const username = String(req.body?.username || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const role = req.body?.role === 'admin' ? 'admin' : 'customer';
  if (!/^[a-z0-9._-]{3,32}$/.test(username)) return bad(res, 'نام کاربری باید ۳ تا ۳۲ حرف لاتین، عدد، نقطه، خط تیره یا زیرخط باشد.');
  if (password.length < 8) return bad(res, 'رمز عبور حداقل ۸ کاراکتر است.');
  if (get('SELECT id FROM users WHERE username = ?', username)) return bad(res, 'این نام کاربری قبلاً گرفته شده است.');
  const ins = run('INSERT INTO users(username, password_hash, role, name) VALUES(?,?,?,?)',
    username, hashPassword(password), role, String(req.body?.name || '').slice(0, 80));
  res.status(201).json(mapUser(get('SELECT * FROM users WHERE id = ?', Number(ins.lastInsertRowid))));
});

r.delete('/users/:id', (req, res) => {
  const id = Number(req.params.id);
  const u = get('SELECT * FROM users WHERE id = ?', id);
  if (!u) return bad(res, 'کاربر پیدا نشد.', 404);
  if (u.id === req.user.id) return bad(res, 'حساب خودتان را نمی‌توانید حذف کنید.');
  if (u.role === 'admin' && get(`SELECT COUNT(*) AS n FROM users WHERE role = 'admin'`).n <= 1) return bad(res, 'آخرین مدیر را نمی‌توان حذف کرد.');
  run('DELETE FROM users WHERE id = ?', id);
  res.json({ ok: true });
});

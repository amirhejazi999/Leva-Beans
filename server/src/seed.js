import fs from 'node:fs';
import path from 'node:path';
import { db, run, get, tx, DATA_DIR, setSetting } from './db.js';
import { hashPassword } from './auth.js';

const CATEGORIES = [
  { slug: 'coffee-beans', name: 'دان قهوه', description: 'دان قهوه تازه‌برشت روپل و برندهای ایتالیایی؛ بسته‌های ۱ کیلویی برای خانه و کافه.', image: 'https://levabeans.ir/wp-content/uploads/2025/11/coffee-beans-with-white-cup_2829-18123-1.webp' },
  { slug: 'rupel-roastery', name: 'برشته‌کاری روپل و لوا', parent: 'coffee-beans', description: 'ترکیب‌های اسپرسو با درصدهای مختلف عربیکا و روبوستا، برشته‌شده با رستر پروبات.' },
  { slug: 'italian-coffee', name: 'قهوه ایتالیایی', parent: 'coffee-beans', description: 'لاوازا، کورسینی، ساکوئلا، لوکافه، تونینو لامبورگینی و دیگر برندهای اصیل ایتالیایی.' },
  { slug: 'coffee-makers', name: 'قهوه‌ساز', description: 'اسپرسوساز خانگی و نیمه‌صنعتی، موکاپات و فرنچ پرس با گارانتی ۲۴ ماهه روپل سرویس.', image: 'https://levabeans.ir/wp-content/uploads/2025/11/%D8%A8%D9%86%D8%B1-%D8%A8%DB%8C%D9%86-%D8%B5%D9%81%D8%AD%D9%87-%D8%A7%D8%B5%D9%84%DB%8C-2-%D8%B9%D8%AF%D8%AF%DB%8C.jpg' },
  { slug: 'espresso-home', name: 'اسپرسوساز خانگی', parent: 'coffee-makers', description: 'اسپرسوسازهای روپل برای خانه و محل کار؛ از مدل‌های اقتصادی تا دستگاه‌های دارای آسیاب داخلی.' },
  { slug: 'espresso-semi-pro', name: 'اسپرسوساز نیمه‌صنعتی', parent: 'coffee-makers', description: 'دستگاه‌های دو بویلر و پرقدرت برای کافه‌های کوچک، دفاتر و کترینگ.' },
  { slug: 'manual-brewing', name: 'دم‌آوری دستی', parent: 'coffee-makers', description: 'موکاپات و فرنچ پرس برای دم‌آوری ساده و بی‌دردسر.' },
  { slug: 'grinders', name: 'آسیاب قهوه', description: 'آسیاب‌های اسپرسو با تیغه فلت و تنظیم دقیق درجه.' },
  { slug: 'drink-powders', name: 'پودرهای نوشیدنی', description: 'قهوه یزدی، کاپوچینو، هات‌چاکلت، چای ماسالا و پودرهای شیر گیاهی.' },
  { slug: 'barista-tools', name: 'ابزار باریستا', description: 'تمپر، لولر، فانل، پاک‌اسکرین، پیچر و ملزومات سرو در دو سایز ۵۱ و ۵۸.' },
  { slug: 'cleaning', name: 'شوینده و نگهداری', description: 'محلول‌های رسوب‌زدا و شوینده برای افزایش عمر دستگاه.' },
];

const PAGES = [
  {
    slug: 'about', title: 'درباره لوا کافی',
    content: `<p><strong>لوا</strong> در زبان سوئدی یعنی «زیستن». ما در لوا کافی باور داریم یک فنجان قهوه خوب، بخشی از یک زندگی خوب است؛ برای همین از یزد شروع کردیم تا قهوه باکیفیت و تجهیزات اسپرسو را با مشاوره درست به خانه‌ها و کافه‌های سراسر ایران برسانیم.</p>
<h2>چه کاری انجام می‌دهیم</h2>
<ul><li>عرضه رسمی اسپرسوسازها، آسیاب‌ها و دان قهوه برند <strong>روپل</strong> با گارانتی ۲۴ ماهه روپل سرویس</li><li>تأمین دان قهوه اصیل ایتالیایی از برندهای شناخته‌شده</li><li>مشاوره پیش از خرید برای انتخاب دستگاه و قهوه مناسب</li><li>تأمین عمده برای کافه‌ها، دفاتر و کسب‌وکارهای کوچک</li></ul>
<h2>چشم‌انداز</h2>
<p>تبدیل شدن به مرجع تخصصی قهوه و تجهیزات اسپرسو در ایران؛ با دسترسی آسان به برندهای معتبر، آموزش و حمایت از باریستاها و تجربه خریدی ساده و مطمئن.</p>`,
  },
  {
    slug: 'shipping', title: 'شرایط ارسال',
    content: `<h2>ارسال در شهر یزد</h2><p>سفارش‌هایی که تا ساعت ۱۴ ثبت و پرداخت شوند، همان روز با پیک ارسال می‌شوند.</p><h2>ارسال به سایر شهرها</h2><p>سفارش‌ها از طریق پست پیشتاز یا تیپاکس ارسال می‌شوند و بسته به مقصد بین ۲ تا ۶ روز کاری به دست شما می‌رسند. کد رهگیری پس از ارسال در حساب کاربری و از طریق پیامک در اختیار شما قرار می‌گیرد.</p><h2>هزینه ارسال</h2><p>هزینه ارسال هنگام تکمیل سفارش و بر اساس روش ارسال محاسبه و نمایش داده می‌شود. برای سفارش‌های بالای سقف اعلام‌شده در سبد خرید، ارسال رایگان است.</p>`,
  },
  {
    slug: 'returns', title: 'بازگشت کالا و ضمانت ۷ روزه',
    content: `<p>اگر کالای دریافتی با مشخصات سفارش مطابقت نداشته باشد یا آسیب دیده باشد، تا ۷ روز پس از تحویل می‌توانید درخواست بازگشت ثبت کنید.</p><h2>شرایط</h2><ul><li>کالا باید در بسته‌بندی اصلی و بدون استفاده باشد (برای دان قهوه و پودرها: پلمب باز نشده باشد).</li><li>برای ثبت درخواست با پشتیبانی تماس بگیرید و کد سفارش را اعلام کنید.</li><li>پس از بررسی و تأیید، وجه حداکثر ظرف ۳ روز کاری به حساب شما بازگردانده می‌شود.</li></ul>`,
  },
  {
    slug: 'warranty', title: 'گارانتی و خدمات پس از فروش',
    content: `<p>اسپرسوسازها و آسیاب‌های روپل با <strong>گارانتی ۲۴ ماهه روپل سرویس</strong> عرضه می‌شوند. کارت گارانتی همراه دستگاه ارسال می‌شود.</p><h2>موارد خارج از گارانتی</h2><ul><li>آسیب ناشی از رسوب به‌دلیل استفاده نکردن از آب مناسب یا رسوب‌زدایی نکردن دوره‌ای</li><li>ضربه، شکستگی و آسیب ناشی از نوسان برق</li><li>تعمیر توسط افراد غیرمجاز</li></ul>`,
  },
  {
    slug: 'privacy', title: 'حریم خصوصی',
    content: `<p>اطلاعاتی که هنگام ثبت سفارش وارد می‌کنید (نام، شماره موبایل و نشانی) فقط برای پردازش و ارسال سفارش و اطلاع‌رسانی درباره آن استفاده می‌شود و در اختیار شخص ثالث، جز شرکت حمل‌ونقل، قرار نمی‌گیرد.</p><p>پرداخت‌ها از طریق درگاه بانکی دارای مجوز شاپرک انجام می‌شود و اطلاعات کارت شما در سایت ذخیره نمی‌شود.</p>`,
  },
];

const FAQ = [
  { q: 'سفارش من چه زمانی ارسال می‌شود؟', a: 'در یزد سفارش‌های تا ساعت ۱۴ همان روز ارسال می‌شوند. برای سایر شهرها ۲ تا ۶ روز کاری زمان لازم است.' },
  { q: 'آیا محصولات اصل هستند؟', a: 'همه محصولات از نمایندگی یا وارد‌کننده رسمی تأمین می‌شوند و دستگاه‌های روپل گارانتی ۲۴ ماهه روپل سرویس دارند.' },
  { q: 'کدام اسپرسوساز برای من مناسب است؟', a: 'از «راهنمای انتخاب دستگاه» استفاده کنید یا با کارشناسان ما تماس بگیرید تا بر اساس بودجه و میزان مصرف، دستگاه مناسب را پیشنهاد دهیم.' },
  { q: 'برای کافه خرید عمده دارید؟', a: 'بله. در صفحه «خرید عمده و همکاری با کافه‌ها» فرم استعلام را پر کنید تا پیش‌فاکتور اختصاصی برایتان ارسال شود.' },
  { q: 'امکان بازگشت کالا وجود دارد؟', a: 'بله، تا ۷ روز پس از تحویل و طبق شرایط صفحه بازگشت کالا.' },
];

const SETTINGS = {
  store: {
    name: 'لوا کافی', nameEn: 'Leva Coffee', tagline: 'یک فنجان زندگی',
    logo: 'https://levabeans.ir/wp-content/uploads/2025/10/%D9%84%D9%88%DA%AF%D9%88.png',
    city: 'یزد', address: '', postalCode: '', hours: 'شنبه تا پنجشنبه ۹ تا ۲۱',
    mapUrl: '', enamadUrl: 'https://levabeans.ir/enamad/', enamadCode: '',
  },
  contact: {
    salesPhone: '09001090133', salesLabel: 'فروش و مشاوره (تماس و واتساپ)',
    supportPhone: '035-91090133', supportLabel: 'پشتیبانی و خدمات پس از فروش',
    email: '', whatsapp: '989001090133', telegram: '', instagram: 'levabeans.ir',
  },
  shipping: { yazdExpressFee: 80000, postFee: 150000, freeThreshold: 5000000, yazdCutoffHour: 14, otherDays: '۲ تا ۶ روز کاری' },
  home: {
    heroTitle: 'قهوه‌ای که هر روز منتظرش هستی',
    heroSubtitle: 'اسپرسوسازهای روپل با گارانتی ۲۴ ماهه، دان قهوه تازه‌برشت و ایتالیایی، و مشاوره رایگان پیش از خرید.',
    heroImage: 'https://levabeans.ir/wp-content/uploads/2025/11/%D8%A8%D9%86%D8%B1-%D8%A8%DB%8C%D9%86-%D8%B5%D9%81%D8%AD%D9%87-%D8%A7%D8%B5%D9%84%DB%8C-2-%D8%B9%D8%AF%D8%AF%DB%8C.jpg',
    announcement: 'ارسال همان‌روز در یزد برای سفارش‌های تا ساعت ۱۴',
    specialOfferProductId: null, specialOfferEndsAt: null,
  },
  faq: FAQ,
  seo: { title: 'لوا کافی | اسپرسوساز روپل، دان قهوه و تجهیزات باریستا در یزد', description: 'خرید اسپرسوساز و آسیاب روپل با گارانتی ۲۴ ماهه، دان قهوه تازه‌برشت و ایتالیایی، ابزار باریستا و خرید عمده قهوه برای کافه‌ها با ارسال همان‌روز در یزد.' },
};

function demoOrders(products) {
  const pick = slug => products.find(p => p.slug === slug);
  const names = ['سارا محمدی', 'علی رضایی', 'مریم احمدی', 'حسین کریمی', 'زهرا موسوی', 'رضا حسینی', 'نرگس جعفری', 'امیر صادقی', 'فاطمه نوری', 'محمد طاهری', 'الهام شریفی', 'مهدی رحیمی'];
  const cities = ['یزد', 'یزد', 'تهران', 'اصفهان', 'یزد', 'شیراز', 'یزد', 'مشهد', 'کرمان', 'یزد', 'تهران', 'یزد'];
  const baskets = [
    ['rupel-cm8040', 'rupel-party'], ['yazdi-coffee', 'hot-chocolate'], ['lavazza-qualita-rossa'], ['tamper-metal', 'puck-screen'],
    ['rupel-moka-pot-6-cup', 'corsini-gourmet'], ['rupel-gm5070-grinder'], ['masala-chai', 'cappuccino-powder', 'coffee-mix'],
    ['lucaffe-classic', 'lavazza-top-class'], ['rupel-moka-pot-3-cup'], ['leva-coffee-beans', 'espresso-machine-descaler'],
    ['tonino-lamborghini-platinum'], ['saffron-pistachio-milk', 'almond-milk-powder'],
  ];
  const statuses = ['delivered', 'delivered', 'shipped', 'processing', 'delivered', 'processing', 'paid', 'delivered', 'shipped', 'delivered', 'cancelled', 'paid'];
  return baskets.map((b, i) => {
    const items = b.map(pick).filter(Boolean).map(p => {
      const v = p.variants[0];
      return { productId: p.id, slug: p.slug, name: p.name, image: p.images[0], variant: v?.label || '', color: '', qty: i % 4 === 0 ? 2 : 1, price: v?.price || p.salePrice || p.price };
    });
    const subtotal = items.reduce((s, it) => s + it.price * it.qty, 0);
    const yazd = cities[i] === 'یزد';
    const shipping = subtotal >= 5000000 ? 0 : yazd ? 80000 : 150000;
    const d = new Date(Date.now() - (i * 2.3 + 0.4) * 86400000);
    return {
      code: `LV-DEMO${String(1001 + i)}`, status: statuses[i], items, subtotal, shipping, total: subtotal + shipping,
      customer: { name: names[i], phone: `0912000${String(1000 + i).slice(-4)}` },
      address: { province: cities[i], city: cities[i], line: 'نشانی نمونه برای داده آزمایشی', postalCode: '' },
      shippingMethod: yazd ? 'yazd_express' : 'post', createdAt: d.toISOString().replace('T', ' ').slice(0, 19),
    };
  });
}

export function seed({ reset = false } = {}) {
  const has = get('SELECT COUNT(*) AS n FROM products').n;
  if (has && !reset) return false;
  const catalog = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'catalog.json'), 'utf8'));

  tx(() => {
    if (reset) {
      for (const t of ['wishlist', 'reviews', 'orders', 'products', 'categories', 'posts', 'pages', 'inquiries', 'coupons', 'settings', 'otp_codes', 'users']) {
        db.exec(`DELETE FROM ${t}`);
      }
      db.exec(`DELETE FROM sqlite_sequence`);
    }
    const catId = {};
    CATEGORIES.forEach((c, i) => {
      const r = run('INSERT INTO categories(slug, name, parent_id, description, image, sort) VALUES(?,?,?,?,?,?)',
        c.slug, c.name, c.parent ? catId[c.parent] : null, c.description || '', c.image || '', i);
      catId[c.slug] = Number(r.lastInsertRowid);
    });

    const order = ['rupel-cm8040', 'rupel-gm5070-grinder', 'rupel-party', 'yazdi-coffee', 'rupel-moka-pot-6-cup', 'lavazza-qualita-rossa'];
    const products = [];
    for (const p of catalog.products) {
      const warranty = p.brand === 'روپل' && ['espresso-home', 'espresso-semi-pro', 'grinders'].includes(p.category) ? '۲۴ ماه گارانتی روپل سرویس' : '';
      const featured = order.includes(p.slug) ? 1 : 0;
      const r = run(`INSERT INTO products(slug, name, brand, category_id, usage, price, sale_price, in_stock, images, specs, colors, variants, excerpt, description, warranty, featured, sales_count)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        p.slug, p.name, p.brand, catId[p.category], p.usage, p.price, p.salePrice, p.inStock ? 1 : 0,
        JSON.stringify(p.images), JSON.stringify(p.specs), JSON.stringify(p.colors), JSON.stringify(p.variants),
        p.excerpt, p.description, warranty, featured, 0);
      products.push({ ...p, id: Number(r.lastInsertRowid) });
    }

    for (const post of catalog.posts) {
      run('INSERT INTO posts(slug, title, excerpt, content, cover, tags, published_at) VALUES(?,?,?,?,?,?,?)',
        post.slug, post.title, post.excerpt, post.content, post.cover || '', JSON.stringify(post.tags), post.publishedAt.replace('T', ' '));
    }
    for (const pg of PAGES) run('INSERT INTO pages(slug, title, content) VALUES(?,?,?)', pg.slug, pg.title, pg.content);

    // Special offer: an in-stock product only (brief §6.1 #6)
    const offer = products.find(p => p.slug === 'rupel-party');
    if (offer) {
      run('UPDATE products SET sale_price = ?, sale_ends_at = ? WHERE id = ?', 2380000,
        new Date(Date.now() + 5 * 86400000).toISOString(), offer.id);
      SETTINGS.home.specialOfferProductId = offer.id;
    }
    for (const [k, v] of Object.entries(SETTINGS)) setSetting(k, v);

    run(`INSERT INTO coupons(code, type, value, min_total, max_uses) VALUES('WELCOME10', 'percent', 10, 1000000, 500)`);

    const username = process.env.ADMIN_USERNAME || 'admin';
    const password = process.env.ADMIN_PASSWORD || 'leva-admin-1405';
    run(`INSERT INTO users(username, name, role, password_hash) VALUES(?, 'مدیر فروشگاه', 'admin', ?)`, username, hashPassword(password));

    // Demo data so the admin dashboard is not empty — flagged is_demo and deletable from the panel.
    for (const o of demoOrders(products)) {
      run(`INSERT INTO orders(code, status, items, subtotal, shipping, discount, total, customer, address, shipping_method, is_demo, created_at, updated_at)
        VALUES(?,?,?,?,?,0,?,?,?,?,1,?,?)`, o.code, o.status, JSON.stringify(o.items), o.subtotal, o.shipping, o.total,
        JSON.stringify(o.customer), JSON.stringify(o.address), o.shippingMethod, o.createdAt, o.createdAt);
      if (o.status !== 'cancelled') for (const it of o.items) run('UPDATE products SET sales_count = sales_count + ? WHERE id = ?', it.qty, it.productId);
    }
    run(`INSERT INTO inquiries(type, name, phone, business, city, message, meta) VALUES('wholesale', 'نمونه: کافه آفتاب', '09120001111', 'کافه آفتاب', 'یزد', 'برای راه‌اندازی کافه به دستگاه نیمه‌صنعتی، آسیاب و ماهانه ۱۰ کیلو دان قهوه نیاز داریم.', '{"monthlyKg":"10","needs":["machine","grinder","beans"]}')`);
  });
  return true;
}

if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  const done = seed({ reset: process.argv.includes('--reset') });
  console.log(done ? 'Database seeded.' : 'Database already has data (use --reset).');
}

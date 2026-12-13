import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = path.join(here, '..', 'data');
export const DB_PATH = process.env.DB_PATH || path.join(DATA_DIR, 'app.db');

export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  phone TEXT UNIQUE,
  username TEXT UNIQUE,
  name TEXT DEFAULT '',
  email TEXT DEFAULT '',
  role TEXT NOT NULL DEFAULT 'customer',
  password_hash TEXT,
  addresses TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS otp_codes (
  phone TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  parent_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  description TEXT DEFAULT '',
  image TEXT DEFAULT '',
  sort INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  brand TEXT DEFAULT '',
  category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  usage TEXT NOT NULL DEFAULT 'both',
  price INTEGER,
  sale_price INTEGER,
  sale_ends_at TEXT,
  in_stock INTEGER NOT NULL DEFAULT 1,
  stock_qty INTEGER,
  images TEXT NOT NULL DEFAULT '[]',
  specs TEXT NOT NULL DEFAULT '[]',
  colors TEXT NOT NULL DEFAULT '[]',
  variants TEXT NOT NULL DEFAULT '[]',
  excerpt TEXT DEFAULT '',
  description TEXT DEFAULT '',
  warranty TEXT DEFAULT '',
  seo_title TEXT DEFAULT '',
  seo_description TEXT DEFAULT '',
  featured INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'published',
  sales_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  rating INTEGER NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  reply TEXT DEFAULT '',
  verified_buyer INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT UNIQUE NOT NULL,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'pending_payment',
  items TEXT NOT NULL,
  subtotal INTEGER NOT NULL,
  shipping INTEGER NOT NULL DEFAULT 0,
  discount INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL,
  coupon TEXT DEFAULT '',
  customer TEXT NOT NULL,
  address TEXT NOT NULL,
  shipping_method TEXT NOT NULL,
  notes TEXT DEFAULT '',
  admin_note TEXT DEFAULT '',
  tracking_code TEXT DEFAULT '',
  payment_ref TEXT DEFAULT '',
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS coupons (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT UNIQUE NOT NULL,
  type TEXT NOT NULL DEFAULT 'percent',
  value INTEGER NOT NULL,
  min_total INTEGER NOT NULL DEFAULT 0,
  max_uses INTEGER,
  used INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT,
  active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  excerpt TEXT DEFAULT '',
  content TEXT DEFAULT '',
  cover TEXT DEFAULT '',
  tags TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'published',
  published_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS pages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  content TEXT DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS inquiries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  business TEXT DEFAULT '',
  city TEXT DEFAULT '',
  message TEXT DEFAULT '',
  meta TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'new',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS wishlist (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, product_id)
);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_reviews_product ON reviews(product_id, status);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
`);

const parse = (v, fallback) => {
  if (v == null || v === '') return fallback;
  try { return JSON.parse(v); } catch { return fallback; }
};

export const all = (sql, ...p) => db.prepare(sql).all(...p);
export const get = (sql, ...p) => db.prepare(sql).get(...p);
export const run = (sql, ...p) => db.prepare(sql).run(...p);

/* Nested calls join the outer transaction instead of issuing a second BEGIN. */
let depth = 0;
export function tx(fn) {
  if (depth > 0) {
    depth++;
    try { return fn(); } finally { depth--; }
  }
  db.exec('BEGIN');
  depth = 1;
  try {
    const r = fn();
    db.exec('COMMIT');
    return r;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  } finally {
    depth = 0;
  }
}

/** Effective price of a product right now (sale only while it is active). */
export function effectivePrice(p) {
  const saleActive = p.salePrice != null && p.salePrice < (p.price ?? Infinity) &&
    (!p.saleEndsAt || new Date(p.saleEndsAt) > new Date());
  return saleActive ? p.salePrice : p.price;
}

export function mapProduct(r) {
  if (!r) return null;
  const p = {
    id: r.id, slug: r.slug, name: r.name, brand: r.brand, categoryId: r.category_id,
    categorySlug: r.category_slug, categoryName: r.category_name, usage: r.usage,
    price: r.price, salePrice: r.sale_price, saleEndsAt: r.sale_ends_at,
    inStock: !!r.in_stock, stockQty: r.stock_qty,
    images: parse(r.images, []), specs: parse(r.specs, []), colors: parse(r.colors, []),
    variants: parse(r.variants, []), excerpt: r.excerpt, warranty: r.warranty,
    featured: !!r.featured, status: r.status, salesCount: r.sales_count,
    rating: r.rating_avg ? Math.round(r.rating_avg * 10) / 10 : null, reviewCount: r.rating_count || 0,
    createdAt: r.created_at, updatedAt: r.updated_at,
  };
  if (r.description !== undefined) p.description = r.description;
  if (r.seo_title !== undefined) { p.seoTitle = r.seo_title; p.seoDescription = r.seo_description; }
  p.finalPrice = effectivePrice(p);
  if (p.variants.length) {
    // a variable product is in stock when any variant is
    p.inStock = p.inStock && p.variants.some(v => v.inStock);
  }
  return p;
}

export function mapOrder(r) {
  if (!r) return null;
  return {
    id: r.id, code: r.code, userId: r.user_id, status: r.status, items: parse(r.items, []),
    subtotal: r.subtotal, shipping: r.shipping, discount: r.discount, total: r.total, coupon: r.coupon,
    customer: parse(r.customer, {}), address: parse(r.address, {}), shippingMethod: r.shipping_method,
    notes: r.notes, adminNote: r.admin_note, trackingCode: r.tracking_code, paymentRef: r.payment_ref,
    isDemo: !!r.is_demo, createdAt: r.created_at, updatedAt: r.updated_at,
  };
}

export const mapPost = r => r && ({
  id: r.id, slug: r.slug, title: r.title, excerpt: r.excerpt, content: r.content, cover: r.cover,
  tags: parse(r.tags, []), status: r.status, publishedAt: r.published_at, updatedAt: r.updated_at,
});

export const mapReview = r => r && ({
  id: r.id, productId: r.product_id, productName: r.product_name, productSlug: r.product_slug, userId: r.user_id,
  name: r.name, rating: r.rating, body: r.body, status: r.status, reply: r.reply,
  verifiedBuyer: !!r.verified_buyer, createdAt: r.created_at,
});

export const mapInquiry = r => r && ({
  id: r.id, type: r.type, name: r.name, phone: r.phone, business: r.business, city: r.city,
  message: r.message, meta: parse(r.meta, {}), status: r.status, createdAt: r.created_at,
});

export const mapUser = r => r && ({
  id: r.id, phone: r.phone, username: r.username, name: r.name, email: r.email, role: r.role,
  addresses: parse(r.addresses, []), createdAt: r.created_at,
});

export const mapCoupon = r => r && ({
  id: r.id, code: r.code, type: r.type, value: r.value, minTotal: r.min_total, maxUses: r.max_uses,
  used: r.used, expiresAt: r.expires_at, active: !!r.active,
});

export function getSettings() {
  const rows = all('SELECT key, value FROM settings');
  return Object.fromEntries(rows.map(r => [r.key, parse(r.value, null)]));
}

export function setSetting(key, value) {
  run('INSERT INTO settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key, JSON.stringify(value));
}

export const PRODUCT_SELECT = `
  SELECT p.*, c.slug AS category_slug, c.name AS category_name,
    (SELECT AVG(rating) FROM reviews r WHERE r.product_id = p.id AND r.status = 'approved') AS rating_avg,
    (SELECT COUNT(*) FROM reviews r WHERE r.product_id = p.id AND r.status = 'approved') AS rating_count
  FROM products p LEFT JOIN categories c ON c.id = p.category_id`;
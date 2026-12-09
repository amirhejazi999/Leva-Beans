# Leva Coffee (levabeans.ir) — project context

> فایل کانتکست کامل پروژه برای توسعه‌دهنده یا دستیار هوش مصنوعی. متن انگلیسی است تا ابزارهای AI راحت‌تر بخوانند؛ متن‌های رابط کاربری سایت فارسی است.

This file is the single source of context for anyone (human or AI) continuing work on this project. Read it fully before changing code. Last updated: 2026-12-09.

---

## 1. What this is

**Leva Coffee (لوا کافی)** is a coffee shop and espresso-equipment store in **Yazd, Iran**. It sells Rupel (روپل) espresso machines, grinders, moka pots, Rupel roastery beans, Italian coffee brands (Lavazza, Saquella, Corsini, Lucaffe, Tonino Lamborghini…), drink powders and barista tools.

The old site was a WordPress/WooCommerce site. This project is a **full rewrite**: a React storefront + a full admin panel + a Node.js API, built from a design brief/audit of the old site. It is **live in production** at **https://levabeans.ir** (the old WordPress site is no longer on the domain).

- Language: Persian (fa-IR), **RTL** layout, Persian digits in the UI (`Intl` fa-IR), prices in **Toman**.
- Catalog: 61 products and 6 blog posts, imported from the old site's WooCommerce public API into `server/data/catalog.json`.

---

## 2. Tech stack

| Layer | Tech |
|---|---|
| Monorepo | npm workspaces: `server`, `web` (root `package.json`) |
| API | Node.js **≥ 22.13** (uses built-in `node:sqlite`; production runs Node 24, dev was Node 25), Express 5, ES modules |
| DB | SQLite via `node:sqlite` `DatabaseSync` — file `server/data/app.db` (no native build step) |
| Auth | JWT (`jsonwebtoken`), scrypt password hashing (admin), phone OTP login (customers) |
| Uploads | `multer` → `server/uploads/`, served at `/uploads` |
| Web | Vite 6, React 19, TypeScript, Tailwind CSS v4 (`@tailwindcss/vite`), `@tanstack/react-query`, `react-router` v7, `lucide-react` icons, `dompurify` for HTML, font `@fontsource-variable/vazirmatn` |
| SMS | sms.ir "verify" (OTP template) API |
| Hosting | Debian 13 VPS, Nginx reverse proxy, Let's Encrypt SSL, systemd service |
| DNS / email | Cloudflare (DNS only, not proxied) + Cloudflare Email Routing |

---

## 3. Run locally

```bash
npm install
cp server/.env.example server/.env    # then edit values
npm run seed                          # creates/resets server/data/app.db from catalog.json + demo data
npm run dev                           # API on :4000, web on http://localhost:5173 (Vite proxies /api and /uploads to :4000)
```

- Storefront: `http://localhost:5173` — Admin: `http://localhost:5173/admin` (user/pass from `server/.env`).
- In dev (`OTP_DEV_MODE=true` and no SMS key) the login code is returned by the API and **shown on the login form** — no SMS needed.
- Production build: `npm run build` (builds `web/dist`), then `npm start` — the Node server serves both the API and `web/dist` (SPA fallback).
- `npm run seed` **wipes the database** (`--reset`). Never run it on production unless you mean to.

### Environment variables (`server/.env`, see `.env.example`)

| Var | Meaning |
|---|---|
| `API_PORT` | API port (default 4000). Named `API_PORT` on purpose: some runners set `PORT` for the whole process. |
| `JWT_SECRET` | Token signing secret. Server refuses to start in production with the default. |
| `ADMIN_USERNAME` / `ADMIN_PASSWORD` | Admin account created by the seed script. |
| `SMS_API_KEY` / `SMS_TEMPLATE_ID` / `SMS_PARAM_NAME` | sms.ir verify settings (param default `CODE`). Empty = no SMS. |
| `OTP_DEV_MODE` | `true` = code is logged and returned to the browser (only when no SMS key is set). Must be `false` in production. |
| `DB_PATH` | Optional override of the SQLite file path. |

---

## 4. Repository layout

```
package.json              workspaces + scripts (dev, seed, build, start)
CONTEXT.md                this file
README.md                 short Persian readme
server/
  .env.example
  data/catalog.json       imported products + posts (source data for seed)
  src/index.js            Express app: trust proxy, /api, /api/admin, /uploads, serves web/dist in production
  src/db.js               schema (CREATE TABLE …), mappers (mapProduct, mapOrder, …), helpers (get/all/run/tx, getSettings, setSetting)
  src/auth.js             signToken, hashPassword/verifyPassword, optionalAuth/requireAuth/requireAdmin, normalizePhone
  src/sms.js              sms.ir client: sendOtpSms(phone, code), smsConfigured()
  src/seed.js             builds categories, imports catalog, pages, settings, coupon, admin user, demo orders
  src/routes/public.js    storefront API
  src/routes/admin.js     admin API (all behind requireAdmin)
  uploads/                admin-uploaded images (git-ignored)
web/
  index.html              favicon, fonts, root
  vite.config.ts          React + Tailwind plugins, proxy to :4000
  src/main.tsx            router (admin is lazy-loaded at /admin/*)
  src/index.css           Tailwind v4 theme tokens + @utility component classes
  src/lib/                api.ts (fetch wrapper, tokens), types.ts, format.ts (toman, faNum, dates), store.tsx (auth, cart, lists, settings providers)
  src/components/         Layout (header, mega menu, live search, footer, WhatsApp button, mobile drawer), CartDrawer, LoginModal, ProductCard, Logo, ui.tsx
  src/pages/              storefront pages
  src/admin/              admin panel (AdminApp, Login, AdminLayout, components/kit.tsx, components/HtmlEditor.tsx, pages/*)
```

---

## 5. Data model (SQLite tables in `server/src/db.js`)

`users` (phone login, name, email, addresses JSON) · `otp_codes` (one row per phone, expires, attempts) · `categories` (two-level tree via parent_id) · `products` (price, sale price/until, stock, `variants` JSON e.g. tamper sizes 51/58, `colors`, `specs`, images, featured, usage home/cafe, sales_count) · `reviews` (pending → approved by admin, optional admin reply, verified-buyer flag) · `orders` (code like `LV-XXXXX`, status, items JSON, totals, coupon, customer/address JSON, shipping method, tracking code, admin note, `is_demo`) · `coupons` · `posts` (blog) · `pages` (about, shipping, returns, warranty, privacy) · `inquiries` (contact + wholesale forms) · `settings` (key → JSON: `store`, `contact`, `shipping`, `home`, `faq`, `seo`) · `wishlist`.

Rules worth knowing:
- A product with variants takes price/stock from the chosen variant; **cart prices are always recomputed on the server** (`priceCart` in `public.js`), never trusted from the client.
- Order statuses: `pending_payment, failed, paid, processing, shipped, delivered, cancelled, refunded`. Cancelling/refunding a paid order **restores stock, sales_count and the coupon use**.
- "Out of stock or no price" = `in_stock=0 OR (price IS NULL AND variants='[]')` — such products show «استعلام موجودی» (ask on WhatsApp) instead of add-to-cart.
- The home-page "special offer" must point at an in-stock product (validated on save).
- Address on an order requires province, city, full address and a **10-digit postal code** (required since 2026-12-09, checked in the form and on the server; Persian digits accepted).
- Shipping: `yazd_express` (same-day courier, only if city contains «یزد») or `post`; free above `settings.shipping.freeThreshold`.

---

## 6. API overview

Public (`/api`): `settings`, `categories`, `brands`, `products` (filters `q, category, brand, usage, inStock, featured, onSale, ids, slugs, min, max, sort, page, limit`), `products/:slug`, `POST products/:id/reviews`, `posts`, `posts/:slug`, `pages/:slug`, `POST inquiries`, `POST auth/otp/request`, `POST auth/otp/verify`, `POST auth/admin/login`, `me` (GET/PUT), `me/orders`, `me/wishlist`, `POST cart/quote`, `POST orders`, `GET orders/:code`, `POST orders/:code/pay`, `POST orders/:code/retry`.

Admin (`/api/admin`, admin JWT): `upload`, `stats`, `products` CRUD + PATCH, `categories`, `orders` (list, detail, PATCH status/tracking/note, `DELETE orders/demo`), `customers`, `reviews`, `posts`, `pages`, `inquiries`, `coupons`, `settings`, `account/password`.

Errors are returned as `{ error: "<Persian message>" }` with a 4xx/5xx status. Provider error text (sms.ir) is logged, never sent to the client.

---

## 7. Frontend notes

- Storefront routes: `/`, `/shop`, `/category/:slug`, `/brand/:brand`, `/product/:slug`, `/cart`, `/checkout`, `/payment/:code`, `/account/*`, `/wishlist`, `/compare`, `/guide` (3-question machine finder), `/blog`, `/blog/:slug`, `/about`, `/policies/:slug`, `/contact`, `/wholesale`, `*` 404.
- Admin routes under `/admin`: dashboard, products (+edit/new), categories, orders (+detail), customers, reviews, posts (+edit), pages (+edit), inquiries, coupons, settings (tabs: store, contact & socials, shipping, home page, FAQ, SEO, admin account).
- localStorage keys: `leva.token`, `leva.adminToken`, `leva.cart`, `leva.compare` (max 4 ids), `leva.wishlist`. sessionStorage `leva.ann` hides the announcement bar.
- Tailwind v4: custom classes (`btn`, `btn-*`, `input`, `card`, `chip`, `badge`, …) are defined with `@utility` in `index.css` — **not** `@apply` on unknown classes (that breaks v4). Theme colors: `espresso-*`, `crema-*`, `paper`, `ink`, `muted`, `line`.
- Grid columns that contain wide content (thumbnail strips, tables) need `min-w-0` / `minmax(0,1fr)` or the page overflows on mobile — this bug already happened twice.
- Logo: bean mark image cropped with `object-cover object-[79%_50%]`. The eNAMAD trust seal is shown **only** if the admin enters the official seal code in settings — never fake it.

---

## 8. Production deployment

| Item | Value |
|---|---|
| Domain | `levabeans.ir` (www → redirects to apex). DNS at Cloudflare, records are **DNS only** (grey cloud). If you ever enable the proxy, set Cloudflare SSL mode to **Full (strict)**. |
| Server | Debian 13 VPS, IP `109.122.250.78`, 2 vCPU / 2 GB RAM / 50 GB disk. SSH as root with a key (ask the owner to add your public key; there is no password login for you). |
| App dir | `/opt/levabeans` (same layout as the repo; deps installed with `npm ci --omit=dev -w server`, hoisted to `/opt/levabeans/node_modules`) |
| Secrets | `/opt/levabeans/server/.env` (mode 600, owner `leva`) — holds JWT secret, admin password, sms.ir key. Not in the repo. |
| Process | systemd unit `levabeans.service`, runs as system user `leva`, `ExecStart=/usr/bin/node --env-file=.env src/index.js`, `NODE_ENV=production`, hardened (`ProtectSystem=strict`, writable only `data/` and `uploads/`) |
| Web server | Nginx `/etc/nginx/sites-available/levabeans` → proxy to `127.0.0.1:4000`; `/wp-content/uploads/` served directly from `/opt/levabeans/wp-content/uploads` (old WordPress images, see below); default server returns 444 for bare-IP requests; `client_max_body_size 10m` |
| SSL | Let's Encrypt via certbot (nginx plugin), auto-renew timer `certbot.timer` |
| Firewall | ufw: only OpenSSH and Nginx Full |
| Backups | `/usr/local/bin/levabeans-backup` via `/etc/cron.d/levabeans-backup` daily 03:30 → `/var/backups/levabeans` (SQLite `.backup` gzipped + uploads tarball, 14 days kept). These stay on the same server — copy them off-site for real safety. |

### Deploy a change

```bash
npm run build
rsync -az --exclude node_modules --exclude .env --exclude 'data/*.db*' --exclude 'uploads/*' server/ root@109.122.250.78:/opt/levabeans/server/
rsync -az --delete web/dist/ root@109.122.250.78:/opt/levabeans/web/dist/
ssh root@109.122.250.78 'chown -R leva:leva /opt/levabeans/server /opt/levabeans/web && systemctl restart levabeans'
```
If `server/package.json` dependencies changed, also copy root `package.json`/`package-lock.json` and run `npm ci --omit=dev -w server` in `/opt/levabeans`.
Logs: `journalctl -u levabeans -f`. **Never** rsync the local `app.db` over production data.

### Images

Product/post/logo images still use their original URLs `https://levabeans.ir/wp-content/uploads/...`. Since the domain moved to the new server, those 136 files were copied to `/opt/levabeans/wp-content/uploads/` and Nginx serves them at the same paths. New images uploaded in the admin go to `/uploads/...`.

---

## 9. Integrations status

| Integration | Status |
|---|---|
| **SMS login (sms.ir)** | **Live.** Verify template id `601359` (approved), text: «کد ورود لوا کافی: #CODE# / این کد را به کسی ندهید. / levabeans.ir», param `CODE`. API `POST https://api.sms.ir/v1/send/verify`, header `x-api-key`, mobile as 10 digits without leading 0. Rate limit in `public.js`: 5 codes/hour per phone, 15/hour per IP (in-memory), a new code only 30 s after the previous one, code valid 120 s, 5 wrong attempts max. |
| **Payment gateway** | **Not real yet.** `POST /api/orders/:code/pay {success}` is a sandbox page ("درگاه آزمایشی"). Must be replaced with a real Iranian gateway (Zarinpal / IDPay / bank) **with server-side verify** before customers can actually pay. This is the top remaining task. |
| **Email** | Cloudflare Email Routing: `info@levabeans.ir` → forwards to the owner's Gmail. Catch-all is off (other addresses are dropped). Old cPanel mail (MX `mail.levabeans.ir`) was removed. |
| **Old host** | Old WordPress/cPanel server `193.5.44.117` (`mail.levabeans.ir` A record still points there). Not used by the new site anymore. |

---

## 10. Content / business gaps

- Store address, opening hours, map, eNAMAD code and Telegram id were unknown — fill them in **Admin → Settings**.
- Policy pages (shipping, returns, warranty, privacy) are drafts; the business must review them.
- Demo orders (`LV-DEMO…`) may still exist in production for dashboard looks; delete them with the button on the admin Orders page before real use.
- Many machines are out of stock in the real catalog (this mirrors the old site); the UI handles it with "ask for availability".

---

## 11. Conventions for future changes

- Validate everything on the server; the client is only for UX. Keep error messages in Persian.
- Keep the admin panel and storefront in sync with the API types in `web/src/lib/types.ts`.
- Never fabricate trust signals (fake ratings, review counts, seals, "authorized dealer" claims). The brief explicitly asked for this.
- Do not commit `server/.env`, `*.db`, or `uploads/`. Rotate any secret that leaks into chat or git.
- Test on mobile width (390 px) — most customers are on phones.

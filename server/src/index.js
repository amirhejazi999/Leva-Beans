import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import './db.js';
import { seed } from './seed.js';
import publicRoutes from './routes/public.js';
import adminRoutes from './routes/admin.js';
import { sweepUnpaid } from './sweep.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const app = express();
// behind Nginx: req.ip is the visitor's address (used by the OTP rate limit)
app.set('trust proxy', 'loopback');
app.disable('x-powered-by');
app.use(express.json({ limit: '2mb' }));

if (seed()) console.log('[db] empty database seeded with the levabeans catalog');

app.use('/uploads', express.static(path.join(here, '..', 'uploads'), { maxAge: '30d' }));
app.use('/api/admin', adminRoutes);
app.use('/api', publicRoutes);
app.use('/api', (_req, res) => res.status(404).json({ error: 'مسیر API پیدا نشد.' }));

// In production serve the built storefront + admin SPA
const dist = path.join(here, '..', '..', 'web', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist, { index: false, maxAge: '7d' }));
  app.get(/^(?!\/api|\/uploads).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.expose ? err.message : 'خطای داخلی سرور. دوباره تلاش کنید.' });
});

/* Abandoned checkouts hold stock; release it on boot and every minute after. */
const runSweep = () => {
  try {
    const n = sweepUnpaid();
    if (n) console.log(`[sweep] released ${n} abandoned order(s)`);
  } catch (e) { console.error('[sweep]', e.message); }
};

const port = Number(process.env.API_PORT) || 4000;
app.listen(port, () => {
  console.log(`[api] http://localhost:${port}`);
  runSweep();
  setInterval(runSweep, 60_000).unref();
});
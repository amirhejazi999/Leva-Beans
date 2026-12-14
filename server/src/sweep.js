import { all, run, tx } from './db.js';

const MINUTES = Number(process.env.UNPAID_TIMEOUT_MIN) || 30;

/**
 * Cancels unpaid orders past the reservation window and gives their stock back.
 * Only touches pending_payment, so a paid order is never affected.
 */
export function sweepUnpaid() {
  const cutoff = new Date(Date.now() - MINUTES * 60_000).toISOString().replace('T', ' ').slice(0, 19);
  const stale = all(`SELECT id, items FROM orders WHERE status = 'pending_payment' AND created_at < ?`, cutoff);
  if (!stale.length) return 0;
  tx(() => {
    for (const o of stale) {
      for (const it of JSON.parse(o.items)) {
        run('UPDATE products SET stock_qty = CASE WHEN stock_qty IS NULL THEN NULL ELSE stock_qty + ? END WHERE id = ?', it.qty, it.productId);
        run('UPDATE products SET in_stock = 1 WHERE id = ? AND stock_qty IS NOT NULL AND stock_qty > 0', it.productId);
      }
      run(`UPDATE orders SET status = 'cancelled',
             admin_note = COALESCE(NULLIF(admin_note, ''), 'لغو خودکار: پرداخت در مهلت مقرر انجام نشد.'),
             updated_at = datetime('now')
           WHERE id = ? AND status = 'pending_payment'`, o.id);
    }
  });
  return stale.length;
}
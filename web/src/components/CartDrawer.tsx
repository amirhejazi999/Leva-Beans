import { Link, useNavigate } from 'react-router';
import { Minus, Plus, ShoppingBag, Trash2, Truck } from 'lucide-react';
import { lineKey, useCart, useSettings } from '../lib/store';
import { faNum, toman } from '../lib/format';
import { Drawer, Empty } from './ui';

export function QtyStepper({ value, onChange, size = 'md' }: { value: number; onChange: (n: number) => void; size?: 'sm' | 'md' }) {
  const h = size === 'sm' ? 'h-8' : 'h-11';
  return (
    <div className={`inline-flex ${h} items-center rounded-xl border border-line bg-white`}>
      <button type="button" className="grid h-full w-9 place-items-center text-espresso-800 disabled:opacity-30" onClick={() => onChange(value + 1)} disabled={value >= 20} aria-label="افزایش"><Plus className="size-4" /></button>
      <span className="min-w-7 text-center text-sm font-bold">{faNum(value)}</span>
      <button type="button" className="grid h-full w-9 place-items-center text-espresso-800 disabled:opacity-30" onClick={() => onChange(value - 1)} disabled={value <= 1} aria-label="کاهش"><Minus className="size-4" /></button>
    </div>
  );
}

export function FreeShippingBar({ subtotal }: { subtotal: number }) {
  const { data: s } = useSettings();
  if (!s) return null;
  const left = s.shipping.freeThreshold - subtotal;
  const pct = Math.min(100, (subtotal / s.shipping.freeThreshold) * 100);
  return (
    <div className="rounded-2xl bg-crema-50 p-3.5">
      <p className="flex items-center gap-2 text-[13px] text-espresso-800">
        <Truck className="size-4 text-crema-600" />
        {left > 0 ? <>فقط <b>{toman(left)}</b> تا ارسال رایگان</> : <b>ارسال این سفارش رایگان است 🎉</b>}
      </p>
      <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-crema-200"><div className="h-full rounded-full bg-crema-500 transition-all" style={{ width: `${pct}%` }} /></div>
    </div>
  );
}

export default function CartDrawer() {
  const { items, open, setOpen, setQty, remove, subtotal, count } = useCart();
  const nav = useNavigate();
  return (
    <Drawer open={open} onClose={() => setOpen(false)} title={<>سبد خرید {count > 0 && <span className="text-muted">({faNum(count)})</span>}</>}>
      {items.length === 0 ? (
        <Empty icon={<ShoppingBag className="size-7" />} title="سبد خرید خالی است" text="محصولات موردعلاقه‌تان را از فروشگاه انتخاب کنید."
          action={<button className="btn-primary" onClick={() => { setOpen(false); nav('/shop'); }}>رفتن به فروشگاه</button>} />
      ) : (
        <div className="flex h-full flex-col">
          <div className="p-4"><FreeShippingBar subtotal={subtotal} /></div>
          <ul className="flex-1 divide-y divide-line px-4">
            {items.map(i => {
              const k = lineKey(i);
              return (
                <li key={k} className="flex gap-3 py-4">
                  <Link to={`/product/${i.slug}`} onClick={() => setOpen(false)} className="size-20 shrink-0 overflow-hidden rounded-xl bg-crema-50">
                    <img src={i.image} alt="" className="size-full object-contain" />
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <Link to={`/product/${i.slug}`} onClick={() => setOpen(false)} className="text-sm leading-6 font-medium text-espresso-900 line-clamp-2">{i.name}</Link>
                    {(i.variant || i.color) && <span className="text-xs text-muted">{[i.variant, i.color].filter(Boolean).join(' · ')}</span>}
                    <div className="mt-auto flex items-center justify-between pt-2">
                      <QtyStepper size="sm" value={i.qty} onChange={n => setQty(k, n)} />
                      <b className="text-sm text-espresso-900">{toman(i.price * i.qty)}</b>
                    </div>
                  </div>
                  <button onClick={() => remove(k)} className="self-start p-1 text-muted hover:text-red-600" aria-label="حذف"><Trash2 className="size-4" /></button>
                </li>
              );
            })}
          </ul>
          <div className="sticky bottom-0 border-t border-line bg-white p-4">
            <div className="mb-3 flex items-center justify-between text-sm"><span className="text-muted">جمع سبد</span><b className="text-base text-espresso-900">{toman(subtotal)}</b></div>
            <div className="grid grid-cols-2 gap-2">
              <button className="btn-outline" onClick={() => { setOpen(false); nav('/cart'); }}>مشاهده سبد</button>
              <button className="btn-primary" onClick={() => { setOpen(false); nav('/checkout'); }}>تکمیل خرید</button>
            </div>
          </div>
        </div>
      )}
    </Drawer>
  );
}

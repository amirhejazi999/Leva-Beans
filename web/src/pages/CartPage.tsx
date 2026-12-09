import { Link, useNavigate } from 'react-router';
import { ShoppingBag, Trash2, ShieldCheck } from 'lucide-react';
import { lineKey, useCart } from '../lib/store';
import { toman } from '../lib/format';
import { QtyStepper, FreeShippingBar } from '../components/CartDrawer';
import { Empty, useSeo } from '../components/ui';

export default function CartPage() {
  const { items, setQty, remove, subtotal, clear } = useCart();
  const nav = useNavigate();
  useSeo('سبد خرید');
  if (!items.length) return (
    <div className="container-x pt-10"><Empty icon={<ShoppingBag className="size-7" />} title="سبد خرید شما خالی است" text="سری به فروشگاه بزنید؛ از دان قهوه تازه تا اسپرسوساز روپل." action={<Link to="/shop" className="btn-primary">رفتن به فروشگاه</Link>} /></div>
  );
  return (
    <div className="container-x pt-8">
      <h1 className="mb-6 text-2xl font-black text-espresso-900">سبد خرید</h1>
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="card divide-y divide-line">
          {items.map(i => {
            const k = lineKey(i);
            return (
              <div key={k} className="flex gap-4 p-4 sm:p-5">
                <Link to={`/product/${i.slug}`} className="size-24 shrink-0 overflow-hidden rounded-2xl bg-crema-50"><img src={i.image} alt="" className="size-full object-contain p-1" /></Link>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <Link to={`/product/${i.slug}`} className="font-semibold leading-7 text-espresso-900 hover:text-crema-600">{i.name}</Link>
                  {(i.variant || i.color) && <span className="text-xs text-muted">{[i.variant, i.color].filter(Boolean).join(' · ')}</span>}
                  <span className="text-xs text-muted">قیمت واحد: {toman(i.price)}</span>
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-2">
                    <div className="flex items-center gap-2"><QtyStepper size="sm" value={i.qty} onChange={n => setQty(k, n)} />
                      <button onClick={() => remove(k)} className="btn-icon size-8 text-muted hover:text-red-600" aria-label="حذف"><Trash2 className="size-4" /></button></div>
                    <b className="text-espresso-900">{toman(i.price * i.qty)}</b>
                  </div>
                </div>
              </div>
            );
          })}
          <div className="flex justify-between p-4"><Link to="/shop" className="btn-ghost btn-sm">ادامه خرید</Link><button onClick={clear} className="btn-ghost btn-sm text-red-600">خالی کردن سبد</button></div>
        </div>
        <aside className="space-y-4 lg:sticky lg:top-36 lg:self-start">
          <FreeShippingBar subtotal={subtotal} />
          <div className="card space-y-3 p-5">
            <div className="flex justify-between text-sm"><span className="text-muted">جمع کالاها</span><span>{toman(subtotal)}</span></div>
            <div className="flex justify-between text-sm"><span className="text-muted">هزینه ارسال</span><span className="text-muted">در مرحله بعد</span></div>
            <div className="flex justify-between border-t border-line pt-3"><b>مبلغ قابل پرداخت</b><b className="text-lg">{toman(subtotal)}</b></div>
            <button className="btn-primary w-full" onClick={() => nav('/checkout')}>ادامه و تکمیل سفارش</button>
            <p className="flex items-center justify-center gap-1.5 text-xs text-muted"><ShieldCheck className="size-4 text-emerald-600" /> پرداخت امن با کلیه کارت‌های عضو شتاب</p>
          </div>
        </aside>
      </div>
    </div>
  );
}

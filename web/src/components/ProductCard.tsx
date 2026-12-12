import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { GitCompareArrows, Heart, ShoppingBag, ShieldCheck } from 'lucide-react';
import type { Product } from '../lib/types';
import { useCart, useLists } from '../lib/store';
import { cx, discountPercent, faNum } from '../lib/format';
import { Stars, useToast } from './ui';

export function PriceTag({ p, size = 'md' }: { p: Product; size?: 'md' | 'lg' }) {
  if (!p.finalPrice) return <span className="text-sm font-semibold text-crema-600">استعلام قیمت</span>;
  if (!p.inStock) return <span className="text-sm font-semibold text-muted">ناموجود</span>;
  const off = p.variants.length ? 0 : discountPercent(p.price, p.finalPrice);
  return (
    <div className="flex flex-col items-end leading-tight">
      {off > 0 && (
        <span className="flex items-center gap-1.5">
          <s className="text-xs text-muted">{faNum(p.price!)}</s>
          <span className="badge bg-red-50 px-1.5 text-[11px] font-bold text-red-600">٪{faNum(off)}</span>
        </span>
      )}
      <span className={cx('font-extrabold text-espresso-900', size === 'lg' ? 'text-2xl' : 'text-[15px]')}>
        {p.variants.length > 1 && <span className="text-xs font-medium text-muted">از </span>}
        {faNum(p.finalPrice)} <span className="text-xs font-medium text-muted">تومان</span>
      </span>
    </div>
  );
}

// Warranty can be free text ("۲۴ ماهه روپل سرویس") or a number of months
const warrantyLabel = (w: Product['warranty']) =>
  typeof w === 'number' ? `${faNum(w)} ماهه` : w === true ? 'دارد' : w;

export default function ProductCard({ p, className }: { p: Product; className?: string }) {
  const { add } = useCart();
  const { toggleCompare, compare, toggleWishlist, wishlist } = useLists();
  const toast = useToast();
  const nav = useNavigate();
  const liked = wishlist.includes(p.id);
  const compared = compare.includes(p.id);
  const canBuy = p.inStock && !!p.finalPrice;
  const warranty = warrantyLabel(p.warranty);

  const quickAdd = () => {
    if (p.variants.length || p.colors.length > 1) return nav(`/product/${p.slug}`);
    add(p);
  };

  return (
    <article className={cx('group relative flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-line bg-white transition duration-300 hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)]', className)}>
      <Link to={`/product/${p.slug}`} className="relative block aspect-square overflow-hidden bg-gradient-to-b from-crema-50 to-white">
        {p.images[0] ? (
          <img src={p.images[0]} alt={p.name} loading="lazy" className={cx('size-full object-contain p-4 transition duration-500 group-hover:scale-105', !canBuy && 'opacity-60 grayscale-[30%]')} />
        ) : <div className="size-full" />}
        <div className="absolute start-3 top-3 flex flex-col items-start gap-1.5">
          {!p.inStock && <span className="badge bg-espresso-900/85 text-crema-50">ناموجود</span>}
          {p.inStock && discountPercent(p.price, p.finalPrice) > 0 && !p.variants.length && <span className="badge bg-red-600 text-white">٪{faNum(discountPercent(p.price, p.finalPrice))} تخفیف</span>}
          {warranty && <span className="badge bg-white/90 text-espresso-800 shadow-sm"><ShieldCheck className="size-3.5 text-emerald-600" /> گارانتی {warranty}</span>}
        </div>
      </Link>
      <div className="absolute end-3 top-3 flex flex-col gap-1.5 opacity-100 transition sm:translate-x-2 sm:opacity-0 sm:group-hover:translate-x-0 sm:group-hover:opacity-100">
        <button onClick={() => { const on = toggleWishlist(p.id); toast(on ? 'به علاقه‌مندی‌ها اضافه شد.' : 'از علاقه‌مندی‌ها حذف شد.'); }}
          className={cx('grid size-9 place-items-center rounded-full bg-white shadow-md transition hover:scale-110', liked ? 'text-red-500' : 'text-espresso-700')}
          aria-label="علاقه‌مندی" aria-pressed={liked}><Heart className={cx('size-[18px]', liked && 'fill-current')} /></button>
        <button onClick={() => { const r = toggleCompare(p.id); toast(r === 'full' ? 'حداکثر ۴ محصول را می‌توانید مقایسه کنید.' : r === 'added' ? 'به لیست مقایسه اضافه شد.' : 'از مقایسه حذف شد.', r === 'full' ? 'error' : 'success'); }}
          className={cx('grid size-9 place-items-center rounded-full bg-white shadow-md transition hover:scale-110', compared ? 'text-crema-600' : 'text-espresso-700')}
          aria-label="مقایسه" aria-pressed={compared}><GitCompareArrows className="size-[18px]" /></button>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4 pt-3">
        <div className="flex items-center justify-between gap-2 text-[11px] text-muted">
          <span className="truncate">{p.brand || p.categoryName}</span>
          {p.rating ? <span className="flex items-center gap-1"><Stars value={p.rating} /> ({faNum(p.reviewCount)})</span> : null}
        </div>
        <h3 className="text-sm leading-6 font-semibold text-espresso-900 line-clamp-2 min-h-12">
          <Link to={`/product/${p.slug}`} className="hover:text-crema-600">{p.name}</Link>
        </h3>
        {p.variants.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {p.variants.map(v => <span key={v.label} className={cx('rounded-md border px-1.5 py-0.5 text-[11px]', v.inStock ? 'border-line text-espresso-700' : 'border-dashed border-line text-muted line-through')}>{v.label.replace('سایز ', '')}</span>)}
          </div>
        )}
        <div className="mt-auto flex items-end justify-between gap-2 pt-1">
          {canBuy ? (
            <button onClick={quickAdd} className="grid size-10 shrink-0 place-items-center rounded-xl bg-espresso-900 text-crema-50 transition hover:bg-crema-500 hover:text-espresso-950" aria-label={`افزودن ${p.name} به سبد`}>
              <ShoppingBag className="size-[18px]" />
            </button>
          ) : (
            <Link to={`/product/${p.slug}`} className="text-xs font-semibold text-crema-600 hover:underline">{p.finalPrice ? 'استعلام موجودی' : 'تماس بگیرید'}</Link>
          )}
          <PriceTag p={p} />
        </div>
      </div>
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-white">
      <div className="skeleton aspect-square rounded-none" />
      <div className="space-y-2 p-4"><div className="skeleton h-3 w-1/3" /><div className="skeleton h-4 w-5/6" /><div className="skeleton h-4 w-2/3" /><div className="skeleton mt-4 h-9 w-full" /></div>
    </div>
  );
}

export function Countdown({ to, className }: { to: string; className?: string }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const ms = Math.max(0, new Date(to).getTime() - now);
  const d = Math.floor(ms / 86400000), h = Math.floor(ms / 3600000) % 24, m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60;
  const cells = [[d, 'روز'], [h, 'ساعت'], [m, 'دقیقه'], [s, 'ثانیه']] as const;
  return (
    <div className={cx('flex gap-2', className)} aria-label="زمان باقی‌مانده">
      {cells.map(([v, l]) => (
        <div key={l} className="grid w-14 place-items-center rounded-xl bg-white/10 py-2 backdrop-blur">
          <b className="text-xl tabular-nums">{faNum(String(v).padStart(2, '0'))}</b><span className="text-[10px] opacity-75">{l}</span>
        </div>
      ))}
    </div>
  );
}
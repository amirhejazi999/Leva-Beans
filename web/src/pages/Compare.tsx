import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { GitCompareArrows, X, Plus } from 'lucide-react';
import { api } from '../lib/api';
import { useCart, useLists } from '../lib/store';
import type { Paged, Product } from '../lib/types';
import { USAGE_LABEL } from '../lib/types';
import { cx, toman } from '../lib/format';
import { Empty, useSeo } from '../components/ui';

export default function Compare() {
  const { compare, toggleCompare, clearCompare } = useLists();
  const { add } = useCart();
  const [onlyDiff, setOnlyDiff] = useState(false);
  useSeo('مقایسه محصولات');
  const { data, isLoading } = useQuery({
    queryKey: ['products', 'compare', compare], enabled: compare.length > 0,
    queryFn: async () => {
      const list = await api<Paged<Product>>(`/products?ids=${compare.join(',')}&limit=4`);
      // list endpoint omits nothing we need for specs, but keep the user's order
      return compare.map(id => list.items.find(p => p.id === id)).filter(Boolean) as Product[];
    },
  });
  const items = data ?? [];

  const rows = useMemo(() => {
    const keys: string[] = [];
    for (const p of items) for (const s of p.specs) if (!keys.includes(s.key)) keys.push(s.key);
    const r = keys.map(k => ({ key: k, values: items.map(p => p.specs.find(s => s.key === k)?.value ?? '—') }));
    return onlyDiff ? r.filter(x => new Set(x.values).size > 1) : r;
  }, [items, onlyDiff]);

  if (!compare.length) return (
    <div className="container-x pt-10"><Empty icon={<GitCompareArrows className="size-7" />} title="محصولی برای مقایسه انتخاب نشده"
      text="از روی کارت هر محصول، آیکون مقایسه را بزنید (تا ۴ محصول). برای اسپرسوسازها بهترین راه انتخاب است."
      action={<Link to="/category/coffee-makers" className="btn-primary">مقایسه اسپرسوسازها</Link>} /></div>
  );

  return (
    <div className="container-x pt-8">
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-black text-espresso-900">مقایسه محصولات</h1>
        <label className="ms-auto flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-espresso-900" checked={onlyDiff} onChange={e => setOnlyDiff(e.target.checked)} /> فقط تفاوت‌ها</label>
        <button className="btn-ghost btn-sm text-red-600" onClick={clearCompare}>پاک کردن همه</button>
      </div>
      <div className="overflow-x-auto rounded-[var(--radius-card)] border border-line bg-white">
        <table className="w-full min-w-[640px] table-fixed text-sm">
          <thead>
            <tr>
              <th className="w-40 bg-crema-50 p-4 text-start align-bottom text-xs font-medium text-muted">مشخصات</th>
              {isLoading ? compare.map(i => <th key={i} className="p-4"><div className="skeleton aspect-square" /></th>) : items.map(p => (
                <th key={p.id} className="relative p-4 align-top font-normal">
                  <button onClick={() => toggleCompare(p.id)} className="absolute end-2 top-2 btn-icon size-8" aria-label="حذف از مقایسه"><X className="size-4" /></button>
                  <Link to={`/product/${p.slug}`}><img src={p.images[0]} alt="" className="mx-auto aspect-square w-32 object-contain" /></Link>
                  <Link to={`/product/${p.slug}`} className="mt-2 block text-sm leading-6 font-semibold text-espresso-900 line-clamp-2">{p.name}</Link>
                  <p className="mt-1 font-bold">{p.inStock && p.finalPrice ? toman(p.finalPrice) : <span className="text-muted">ناموجود</span>}</p>
                  {p.inStock && p.finalPrice && <button className="btn-primary btn-sm mt-2 w-full" onClick={() => (p.variants.length ? location.assign(`/product/${p.slug}`) : add(p))}>افزودن به سبد</button>}
                </th>
              ))}
              {items.length < 4 && !isLoading && (
                <th className="p-4 align-middle"><Link to="/shop" className="mx-auto grid aspect-square w-32 place-items-center rounded-2xl border-2 border-dashed border-line text-muted hover:border-crema-400"><span><Plus className="mx-auto size-6" /><span className="text-xs">افزودن محصول</span></span></Link></th>
              )}
            </tr>
          </thead>
          <tbody>
            {[{ key: 'برند', values: items.map(p => p.brand || '—') }, { key: 'مناسب برای', values: items.map(p => USAGE_LABEL[p.usage]) }, { key: 'گارانتی', values: items.map(p => p.warranty || '—') }, ...rows].map((r, k) => (
              <tr key={r.key} className={cx('border-t border-line', k % 2 === 1 && 'bg-crema-50/40')}>
                <th className="bg-crema-50 p-3 text-start text-xs font-medium text-muted">{r.key}</th>
                {r.values.map((v, i) => <td key={i} className="p-3 leading-7 text-espresso-900">{v}</td>)}
                {items.length < 4 && <td />}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

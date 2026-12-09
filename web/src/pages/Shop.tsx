import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { SlidersHorizontal, X, PackageSearch, ChevronLeft } from 'lucide-react';
import { api, qs } from '../lib/api';
import type { Paged, Product } from '../lib/types';
import { cx, faNum, toEnDigits } from '../lib/format';
import ProductCard, { ProductCardSkeleton } from '../components/ProductCard';
import { useCategories } from '../components/Layout';
import { Drawer, Empty, Pagination, useSeo } from '../components/ui';

const SORTS = [
  { v: '', label: 'پیشنهاد لوا' },
  { v: 'popular', label: 'پرفروش‌ترین' },
  { v: 'newest', label: 'جدیدترین' },
  { v: 'price-asc', label: 'ارزان‌ترین' },
  { v: 'price-desc', label: 'گران‌ترین' },
];

function Filters({ onDone }: { onDone?: () => void }) {
  const { slug, brand: brandParam } = useParams();
  const [sp, setSp] = useSearchParams();
  const nav = useNavigate();
  const { data: cats = [] } = useCategories();
  const { data: brands = [] } = useQuery({ queryKey: ['brands'], queryFn: () => api<{ name: string; count: number }[]>('/brands') });
  const selectedBrands = (sp.get('brand') || brandParam || '').split(',').filter(Boolean);
  const [min, setMin] = useState(sp.get('min') || '');
  const [max, setMax] = useState(sp.get('max') || '');
  useEffect(() => { setMin(sp.get('min') || ''); setMax(sp.get('max') || ''); }, [sp]);

  const set = (k: string, v: string | null) => {
    const n = new URLSearchParams(sp);
    if (v) n.set(k, v); else n.delete(k);
    n.delete('page');
    setSp(n);
  };
  const toggleBrand = (b: string) => {
    const next = selectedBrands.includes(b) ? selectedBrands.filter(x => x !== b) : [...selectedBrands, b];
    if (brandParam) { nav(`/shop${qs({ brand: next.join(','), category: slug })}`); return; }
    set('brand', next.join(',') || null);
  };
  const roots = cats.filter(c => !c.parentId);

  return (
    <div className="space-y-7">
      <section>
        <h3 className="mb-3 text-sm font-bold text-espresso-900">دسته‌بندی</h3>
        <ul className="space-y-0.5 text-sm">
          <li><Link to={`/shop${qs({ q: sp.get('q') })}`} onClick={onDone} className={cx('block rounded-lg px-2.5 py-2', !slug ? 'bg-crema-100 font-semibold text-espresso-900' : 'text-espresso-700 hover:bg-crema-50')}>همه محصولات</Link></li>
          {roots.map(r => (
            <li key={r.id}>
              <Link to={`/category/${r.slug}`} onClick={onDone} className={cx('flex justify-between rounded-lg px-2.5 py-2', slug === r.slug ? 'bg-crema-100 font-semibold text-espresso-900' : 'text-espresso-700 hover:bg-crema-50')}>
                {r.name}<span className="text-xs text-muted">{faNum(r.count)}</span>
              </Link>
              {cats.some(c => c.parentId === r.id) && (slug === r.slug || cats.find(c => c.slug === slug)?.parentId === r.id) && (
                <ul className="my-1 ms-3 space-y-0.5 border-s border-line ps-2">
                  {cats.filter(c => c.parentId === r.id).map(c => (
                    <li key={c.id}><Link to={`/category/${c.slug}`} onClick={onDone} className={cx('flex justify-between rounded-lg px-2.5 py-1.5', slug === c.slug ? 'font-semibold text-crema-600' : 'text-espresso-700 hover:bg-crema-50')}>{c.name}<span className="text-xs text-muted">{faNum(c.count)}</span></Link></li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h3 className="mb-3 text-sm font-bold text-espresso-900">وضعیت</h3>
        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-line bg-white px-3 py-2.5 text-sm">
          فقط کالاهای موجود
          <input type="checkbox" className="size-4 accent-espresso-900" checked={sp.get('inStock') === '1'} onChange={e => set('inStock', e.target.checked ? '1' : null)} />
        </label>
      </section>

      <section>
        <h3 className="mb-3 text-sm font-bold text-espresso-900">مناسب برای</h3>
        <div className="flex flex-wrap gap-2">
          {[['', 'همه'], ['home', 'خانه'], ['cafe', 'کافه و کسب‌وکار']].map(([v, l]) => (
            <button key={v} onClick={() => set('usage', v || null)} className={cx('chip', (sp.get('usage') || '') === v && 'chip-active')}>{l}</button>
          ))}
        </div>
      </section>

      <section>
        <h3 className="mb-3 text-sm font-bold text-espresso-900">برند</h3>
        <div className="space-y-1">
          {brands.map(b => (
            <label key={b.name} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-1 py-1.5 text-sm text-espresso-800 hover:bg-crema-50">
              <input type="checkbox" className="size-4 accent-espresso-900" checked={selectedBrands.includes(b.name)} onChange={() => toggleBrand(b.name)} />
              <span className="flex-1">{b.name}</span><span className="text-xs text-muted">{faNum(b.count)}</span>
            </label>
          ))}
        </div>
      </section>

      <section>
        <h3 className="mb-3 text-sm font-bold text-espresso-900">محدوده قیمت (تومان)</h3>
        <form className="flex items-center gap-2" onSubmit={e => {
          e.preventDefault();
          const n = new URLSearchParams(sp);
          const a = toEnDigits(min).replace(/\D/g, ''); const b = toEnDigits(max).replace(/\D/g, '');
          a ? n.set('min', a) : n.delete('min'); b ? n.set('max', b) : n.delete('max'); n.delete('page');
          setSp(n); onDone?.();
        }}>
          <input className="input h-10 text-center" inputMode="numeric" placeholder="از" value={min ? faNum(Number(toEnDigits(min).replace(/\D/g, '')) || 0) : ''} onChange={e => setMin(e.target.value)} aria-label="حداقل قیمت" />
          <span className="text-muted">–</span>
          <input className="input h-10 text-center" inputMode="numeric" placeholder="تا" value={max ? faNum(Number(toEnDigits(max).replace(/\D/g, '')) || 0) : ''} onChange={e => setMax(e.target.value)} aria-label="حداکثر قیمت" />
          <button className="btn-primary btn-sm h-10">اعمال</button>
        </form>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {[[0, 1000000, 'زیر ۱ میلیون'], [1000000, 7000000, '۱ تا ۷ میلیون'], [7000000, 30000000, '۷ تا ۳۰ میلیون'], [30000000, 0, 'بالای ۳۰ میلیون']].map(([a, b, l]) => (
            <button key={l as string} className="chip h-7 text-xs" onClick={() => { const n = new URLSearchParams(sp); a ? n.set('min', String(a)) : n.delete('min'); b ? n.set('max', String(b)) : n.delete('max'); n.delete('page'); setSp(n); onDone?.(); }}>{l}</button>
          ))}
        </div>
      </section>
    </div>
  );
}

export default function Shop() {
  const { slug, brand: brandParam } = useParams();
  const [sp, setSp] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const { data: cats = [] } = useCategories();
  const cat = cats.find(c => c.slug === slug);
  const parent = cat?.parentId ? cats.find(c => c.id === cat.parentId) : null;
  const page = Number(sp.get('page')) || 1;
  const brand = sp.get('brand') || (brandParam ? decodeURIComponent(brandParam) : '');

  const params = useMemo(() => ({
    category: slug || sp.get('category'), brand, q: sp.get('q'), usage: sp.get('usage'), inStock: sp.get('inStock'),
    min: sp.get('min'), max: sp.get('max'), sort: sp.get('sort'), page, limit: 16,
  }), [slug, brand, sp, page]);

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['products', 'shop', params], placeholderData: keepPreviousData,
    queryFn: () => api<Paged<Product>>(`/products${qs(params)}`),
  });

  const title = sp.get('q') ? `نتایج جستجو برای «${sp.get('q')}»` : cat?.name || (brand ? `محصولات ${brand}` : 'فروشگاه لوا کافی');
  useSeo(cat ? `خرید ${cat.name}` : title, cat?.description);

  const active: { label: string; clear: () => void }[] = [];
  const drop = (k: string) => () => { const n = new URLSearchParams(sp); n.delete(k); n.delete('page'); setSp(n); };
  if (sp.get('q')) active.push({ label: `جستجو: ${sp.get('q')}`, clear: drop('q') });
  if (sp.get('inStock')) active.push({ label: 'فقط موجود', clear: drop('inStock') });
  if (sp.get('usage')) active.push({ label: sp.get('usage') === 'cafe' ? 'مناسب کافه' : 'مناسب خانه', clear: drop('usage') });
  if (sp.get('brand')) active.push({ label: `برند: ${sp.get('brand')}`, clear: drop('brand') });
  if (sp.get('min') || sp.get('max')) active.push({ label: `قیمت ${sp.get('min') ? 'از ' + faNum(Number(sp.get('min'))) : ''} ${sp.get('max') ? 'تا ' + faNum(Number(sp.get('max'))) : ''}`, clear: () => { const n = new URLSearchParams(sp); n.delete('min'); n.delete('max'); setSp(n); } });

  return (
    <div className="container-x pt-6">
      <nav className="mb-4 flex items-center gap-1.5 text-xs text-muted" aria-label="مسیر">
        <Link to="/" className="hover:text-espresso-900">خانه</Link><ChevronLeft className="size-3.5" />
        <Link to="/shop" className="hover:text-espresso-900">فروشگاه</Link>
        {parent && <><ChevronLeft className="size-3.5" /><Link to={`/category/${parent.slug}`} className="hover:text-espresso-900">{parent.name}</Link></>}
        {cat && <><ChevronLeft className="size-3.5" /><span className="text-espresso-900">{cat.name}</span></>}
      </nav>

      <header className="mb-6 rounded-[2rem] bg-crema-50 px-6 py-7 sm:px-8">
        <h1 className="text-2xl font-black text-espresso-900 sm:text-3xl">{title}</h1>
        {cat?.description && <p className="mt-2 max-w-3xl text-sm leading-7 text-espresso-700">{cat.description}</p>}
        {cat && cats.some(c => c.parentId === cat.id) && (
          <div className="mt-4 flex flex-wrap gap-2">
            {cats.filter(c => c.parentId === cat.id).map(c => <Link key={c.id} to={`/category/${c.slug}`} className="chip">{c.name} <span className="text-xs text-muted">{faNum(c.count)}</span></Link>)}
          </div>
        )}
      </header>

      <div className="grid gap-8 lg:grid-cols-[16rem_1fr]">
        <aside className="hidden lg:block"><div className="sticky top-36"><Filters /></div></aside>
        <div>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <button className="btn-outline btn-sm lg:hidden" onClick={() => setFiltersOpen(true)}><SlidersHorizontal className="size-4" /> فیلترها {active.length > 0 && `(${faNum(active.length)})`}</button>
            <p className="text-sm text-muted">{data ? <>{faNum(data.total)} محصول</> : '…'}</p>
            <div className="ms-auto flex items-center gap-2">
              <span className="hidden text-sm text-muted sm:inline">مرتب‌سازی:</span>
              <select className="input h-9 w-auto py-0 pe-8 text-[13px]" value={sp.get('sort') || ''} onChange={e => { const n = new URLSearchParams(sp); e.target.value ? n.set('sort', e.target.value) : n.delete('sort'); n.delete('page'); setSp(n); }} aria-label="مرتب‌سازی">
                {SORTS.map(s => <option key={s.v} value={s.v}>{s.label}</option>)}
              </select>
            </div>
          </div>
          {active.length > 0 && (
            <div className="mb-4 flex flex-wrap gap-2">
              {active.map(a => <button key={a.label} onClick={a.clear} className="chip h-7 bg-crema-50 text-xs">{a.label} <X className="size-3.5" /></button>)}
              <button className="text-xs font-semibold text-crema-600" onClick={() => setSp(new URLSearchParams())}>حذف همه</button>
            </div>
          )}
          <div className={cx('grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4', isFetching && !isLoading && 'opacity-60 transition')}>
            {isLoading ? Array.from({ length: 8 }).map((_, i) => <ProductCardSkeleton key={i} />) : data?.items.map(p => <ProductCard key={p.id} p={p} />)}
          </div>
          {data && data.items.length === 0 && (
            <Empty icon={<PackageSearch className="size-7" />} title="محصولی با این فیلترها پیدا نشد" text="فیلترها را کمتر کنید یا با کارشناسان ما تماس بگیرید تا کالای موردنظر را برایتان پیدا کنیم."
              action={<button className="btn-outline" onClick={() => setSp(new URLSearchParams())}>حذف فیلترها</button>} />
          )}
          <div className="mt-10">
            <Pagination page={page} pages={data?.pages || 1} onChange={p => { const n = new URLSearchParams(sp); n.set('page', String(p)); setSp(n); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
          </div>
        </div>
      </div>

      <Drawer open={filtersOpen} onClose={() => setFiltersOpen(false)} side="right" title="فیلترها">
        <div className="p-5"><Filters onDone={() => setFiltersOpen(false)} /></div>
      </Drawer>
    </div>
  );
}

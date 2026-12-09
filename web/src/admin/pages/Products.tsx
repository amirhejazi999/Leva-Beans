import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, Package, Plus, Search, Star, Trash2, Pencil } from 'lucide-react';
import { api, qs } from '../../lib/api';
import type { Category, Paged, Product } from '../../lib/types';
import { cx, discountPercent, faNum, toman } from '../../lib/format';
import { Empty, Pagination, useDebounced, useSeo, useToast } from '../../components/ui';
import { PageHeader, TableSkeleton, Td, Th, Toggle, useConfirm } from '../components/kit';

export const useAdminCategories = () =>
  useQuery({ queryKey: ['admin', 'categories'], queryFn: () => api<Category[]>('/admin/categories') });

export function CategoryOptions({ cats }: { cats: Category[] }) {
  const roots = cats.filter(c => !c.parentId);
  return (
    <>
      {roots.map(r => (
        <optgroup key={r.id} label={r.name}>
          <option value={r.id}>{r.name} (همه)</option>
          {cats.filter(c => c.parentId === r.id).map(c => <option key={c.id} value={c.id}>— {c.name}</option>)}
        </optgroup>
      ))}
    </>
  );
}

export default function Products() {
  useSeo('محصولات');
  const [sp, setSp] = useSearchParams();
  const nav = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const qc = useQueryClient();
  const [q, setQ] = useState(sp.get('q') || '');
  const dq = useDebounced(q);
  const page = Number(sp.get('page') || 1);
  const category = sp.get('category') || '';
  const stock = sp.get('stock') || '';
  const status = sp.get('status') || '';

  const set = (k: string, v: string) => {
    const n = new URLSearchParams(sp);
    if (v) n.set(k, v); else n.delete(k);
    if (k !== 'page') n.delete('page');
    setSp(n, { replace: true });
  };

  const { data: cats = [] } = useAdminCategories();
  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'products', dq, page, category, stock, status],
    queryFn: () => api<Paged<Product>>(`/admin/products${qs({ q: dq, page, category, stock, status, limit: 20 })}`),
    placeholderData: keepPreviousData,
  });

  const patch = useMutation({
    mutationFn: ({ id, body }: { id: number; body: Partial<Pick<Product, 'inStock' | 'featured' | 'status'>> }) =>
      api<Product>(`/admin/products/${id}`, { method: 'PATCH', body }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin'] }); toast('ذخیره شد.'); },
    onError: e => toast((e as Error).message, 'error'),
  });
  const del = useMutation({
    mutationFn: (id: number) => api(`/admin/products/${id}`, { method: 'DELETE' }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin'] }); toast('محصول حذف شد.'); },
    onError: e => toast((e as Error).message, 'error'),
  });

  const remove = async (p: Product) => {
    if (await confirm({ title: 'حذف محصول', text: `«${p.name}» برای همیشه حذف می‌شود. نظرات این محصول هم پاک می‌شوند. سفارش‌های قبلی تغییری نمی‌کنند.` })) del.mutate(p.id);
  };

  return (
    <div>
      <PageHeader title="محصولات" subtitle={data ? `${faNum(data.total)} محصول` : undefined}
        actions={<Link to="/admin/products/new" className="btn-primary"><Plus className="size-4" /> محصول جدید</Link>} />

      <div className="card mb-4 flex flex-wrap items-center gap-3 p-3">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input className="input pr-9" placeholder="جستجوی نام، برند یا نامک…" value={q}
            onChange={e => { setQ(e.target.value); if (page !== 1) set('page', ''); }} aria-label="جستجوی محصول" />
        </div>
        <select className="input w-auto min-w-44" value={category} onChange={e => set('category', e.target.value)} aria-label="دسته‌بندی">
          <option value="">همه دسته‌ها</option>
          <CategoryOptions cats={cats} />
        </select>
        <select className="input w-auto" value={stock} onChange={e => set('stock', e.target.value)} aria-label="موجودی">
          <option value="">همه موجودی‌ها</option>
          <option value="in">موجود</option>
          <option value="out">ناموجود / بدون قیمت</option>
        </select>
        <select className="input w-auto" value={status} onChange={e => set('status', e.target.value)} aria-label="وضعیت انتشار">
          <option value="">همه وضعیت‌ها</option>
          <option value="published">منتشرشده</option>
          <option value="draft">پیش‌نویس</option>
        </select>
      </div>

      <div className="card overflow-hidden">
        {isLoading ? <TableSkeleton /> : !data?.items.length ? (
          <Empty icon={<Package className="size-7" />} title="محصولی پیدا نشد" text="فیلترها را تغییر دهید یا یک محصول جدید بسازید."
            action={<Link to="/admin/products/new" className="btn-primary btn-sm"><Plus className="size-4" /> محصول جدید</Link>} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead className="border-b border-line bg-crema-50/60">
                <tr><Th>محصول</Th><Th>دسته</Th><Th>قیمت</Th><Th>موجود</Th><Th>ویژه</Th><Th>وضعیت</Th><Th className="w-28" /></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.items.map(p => {
                  const off = discountPercent(p.price, p.salePrice);
                  const noPrice = p.price == null && !p.variants.some(v => v.price);
                  return (
                    <tr key={p.id} className="transition hover:bg-crema-50/50">
                      <Td>
                        <button onClick={() => nav(`/admin/products/${p.id}`)} className="flex items-center gap-3 text-start">
                          <img src={p.images[0]} alt="" className="size-12 shrink-0 rounded-xl border border-line bg-crema-50 object-contain" loading="lazy" />
                          <span className="min-w-0">
                            <span className="line-clamp-1 font-semibold text-espresso-900">{p.name}</span>
                            <span className="mt-0.5 flex items-center gap-2 text-xs text-muted">
                              {p.brand && <span>{p.brand}</span>}
                              {p.variants.length > 0 && <span className="badge bg-crema-100 text-crema-600">{faNum(p.variants.length)} گزینه</span>}
                            </span>
                          </span>
                        </button>
                      </Td>
                      <Td className="whitespace-nowrap text-muted">{p.categoryName || '—'}</Td>
                      <Td className="whitespace-nowrap">
                        {noPrice ? <span className="badge bg-amber-50 text-amber-700">بدون قیمت</span> : (
                          <div>
                            <div className="font-semibold text-espresso-900">{toman(p.finalPrice ?? p.variants.find(v => v.price)?.price ?? null)}</div>
                            {off > 0 && <div className="text-xs text-muted"><s>{toman(p.price)}</s> <span className="text-red-600">{faNum(off)}٪</span></div>}
                          </div>
                        )}
                      </Td>
                      <Td><Toggle checked={p.inStock} onChange={v => patch.mutate({ id: p.id, body: { inStock: v } })} /></Td>
                      <Td>
                        <button onClick={() => patch.mutate({ id: p.id, body: { featured: !p.featured } })}
                          className={cx('grid size-9 place-items-center rounded-lg transition hover:bg-crema-100', p.featured ? 'text-crema-500' : 'text-crema-200')}
                          aria-label={p.featured ? 'حذف از ویژه‌ها' : 'افزودن به ویژه‌ها'} aria-pressed={p.featured}>
                          <Star className={cx('size-5', p.featured && 'fill-crema-500')} />
                        </button>
                      </Td>
                      <Td>
                        <button onClick={() => patch.mutate({ id: p.id, body: { status: p.status === 'published' ? 'draft' : 'published' } })}
                          className={cx('badge transition', p.status === 'published' ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100' : 'bg-stone-100 text-stone-600 hover:bg-stone-200')}
                          title="تغییر وضعیت انتشار">
                          {p.status === 'published' ? 'منتشرشده' : 'پیش‌نویس'}
                        </button>
                      </Td>
                      <Td>
                        <div className="flex justify-end gap-0.5">
                          <a href={`/product/${p.slug}`} target="_blank" rel="noreferrer" className="btn-icon size-9" aria-label="مشاهده در سایت"><ExternalLink className="size-4" /></a>
                          <Link to={`/admin/products/${p.id}`} className="btn-icon size-9" aria-label="ویرایش"><Pencil className="size-4" /></Link>
                          <button onClick={() => remove(p)} className="btn-icon size-9 text-red-600 hover:bg-red-50" aria-label="حذف"><Trash2 className="size-4" /></button>
                        </div>
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {data && <div className="mt-5"><Pagination page={data.page} pages={data.pages} onChange={p => set('page', String(p))} /></div>}
    </div>
  );
}

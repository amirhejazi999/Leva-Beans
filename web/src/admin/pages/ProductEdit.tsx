import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowRight, ArrowUp, ExternalLink, Plus, Save, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';
import type { Product, Spec, Usage } from '../../lib/types';
import { cx, discountPercent, faNum, toEnDigits } from '../../lib/format';
import { Field, Html, Spinner, useSeo, useToast } from '../../components/ui';
import { CharCount, ImagesField, PageHeader, Section, TagInput, Toggle, fromLocalInput, numOrEmpty, toLocalInput, useConfirm } from '../components/kit';
import { CategoryOptions, useAdminCategories } from './Products';

interface VariantRow { label: string; sku: string; price: string; inStock: boolean }
interface Form {
  name: string; slug: string; brand: string; categoryId: string; usage: Usage;
  price: string; salePrice: string; saleEndsAt: string; inStock: boolean; stockQty: string;
  images: string[]; specs: Spec[]; colors: string[]; variants: VariantRow[];
  excerpt: string; description: string; warranty: string; seoTitle: string; seoDescription: string;
  featured: boolean; status: 'published' | 'draft';
}

const EMPTY: Form = {
  name: '', slug: '', brand: '', categoryId: '', usage: 'both', price: '', salePrice: '', saleEndsAt: '', inStock: true, stockQty: '',
  images: [], specs: [], colors: [], variants: [], excerpt: '', description: '', warranty: '', seoTitle: '', seoDescription: '',
  featured: false, status: 'published',
};

const fromProduct = (p: Product): Form => ({
  name: p.name, slug: p.slug, brand: p.brand, categoryId: p.categoryId ? String(p.categoryId) : '', usage: p.usage,
  price: numOrEmpty(p.price), salePrice: numOrEmpty(p.salePrice), saleEndsAt: toLocalInput(p.saleEndsAt), inStock: p.inStock,
  stockQty: numOrEmpty(p.stockQty), images: p.images, specs: p.specs, colors: p.colors,
  variants: p.variants.map(v => ({ label: v.label, sku: v.sku, price: numOrEmpty(v.price), inStock: v.inStock })),
  excerpt: p.excerpt || '', description: p.description || '', warranty: p.warranty || '', seoTitle: p.seoTitle || '',
  seoDescription: p.seoDescription || '', featured: p.featured, status: p.status,
});

const cleanNum = (s: string) => { const v = toEnDigits(s).replace(/[^\d]/g, ''); return v === '' ? null : Number(v); };

function PriceInput({ value, onChange, ...rest }: { value: string; onChange: (v: string) => void; placeholder?: string; 'aria-label'?: string }) {
  return (
    <div className="relative">
      <input className="input pl-14 tabular-nums" inputMode="numeric" dir="ltr" value={value ? Number(value).toLocaleString('en-US') : ''}
        onChange={e => onChange(toEnDigits(e.target.value).replace(/[^\d]/g, ''))} {...rest} />
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted">تومان</span>
    </div>
  );
}

const MoveBtns = ({ i, len, move }: { i: number; len: number; move: (i: number, d: -1 | 1) => void }) => (
  <div className="flex flex-col">
    <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="text-muted hover:text-espresso-900 disabled:opacity-30" aria-label="بالا"><ArrowUp className="size-4" /></button>
    <button type="button" onClick={() => move(i, 1)} disabled={i === len - 1} className="text-muted hover:text-espresso-900 disabled:opacity-30" aria-label="پایین"><ArrowDown className="size-4" /></button>
  </div>
);

export default function ProductEdit() {
  const { id } = useParams();
  const isNew = !id;
  const nav = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const qc = useQueryClient();
  const { data: cats = [] } = useAdminCategories();
  const { data: product, isLoading, error } = useQuery({
    queryKey: ['admin', 'product', id], queryFn: () => api<Product>(`/admin/products/${id}`), enabled: !isNew,
  });
  const [f, setF] = useState<Form>(EMPTY);
  const [descTab, setDescTab] = useState<'edit' | 'preview'>('edit');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useSeo(isNew ? 'محصول جدید' : product ? `ویرایش ${product.name}` : 'ویرایش محصول');

  useEffect(() => { if (product) setF(fromProduct(product)); }, [product]);
  useEffect(() => { if (isNew) setF(EMPTY); }, [isNew]);

  const up = <K extends keyof Form>(k: K, v: Form[K]) => setF(s => ({ ...s, [k]: v }));
  const moveIn = <T,>(arr: T[], i: number, d: -1 | 1) => { const j = i + d; if (j < 0 || j >= arr.length) return arr; const n = [...arr]; [n[i], n[j]] = [n[j], n[i]]; return n; };

  const off = discountPercent(cleanNum(f.price), cleanNum(f.salePrice));

  const save = async (e?: FormEvent) => {
    e?.preventDefault();
    setErr(null);
    if (!f.name.trim()) { setErr('نام محصول را وارد کنید.'); return; }
    const body = {
      ...f,
      categoryId: f.categoryId ? Number(f.categoryId) : null,
      price: cleanNum(f.price), salePrice: cleanNum(f.salePrice), saleEndsAt: fromLocalInput(f.saleEndsAt),
      stockQty: cleanNum(f.stockQty),
      variants: f.variants.map(v => ({ ...v, price: cleanNum(v.price) })),
    };
    setSaving(true);
    try {
      const saved = await api<Product>(isNew ? '/admin/products' : `/admin/products/${id}`, { method: isNew ? 'POST' : 'PUT', body });
      qc.invalidateQueries({ queryKey: ['admin'] });
      toast(isNew ? 'محصول ساخته شد.' : 'تغییرات ذخیره شد.');
      if (isNew) nav(`/admin/products/${saved.id}`, { replace: true }); else setF(fromProduct(saved));
    } catch (ex) {
      setErr((ex as Error).message); toast((ex as Error).message, 'error');
    } finally { setSaving(false); }
  };

  const remove = async () => {
    if (!product || !(await confirm({ title: 'حذف محصول', text: `«${product.name}» برای همیشه حذف می‌شود.` }))) return;
    try { await api(`/admin/products/${product.id}`, { method: 'DELETE' }); qc.invalidateQueries({ queryKey: ['admin'] }); toast('محصول حذف شد.'); nav('/admin/products'); }
    catch (ex) { toast((ex as Error).message, 'error'); }
  };

  if (!isNew && isLoading) return <div className="space-y-4"><div className="skeleton h-8 w-64" /><div className="skeleton h-96 rounded-[var(--radius-card)]" /></div>;
  if (!isNew && error) return <div className="card p-8 text-center text-sm text-muted">{(error as Error).message} <Link to="/admin/products" className="text-crema-600">بازگشت</Link></div>;

  const SaveBtn = ({ children }: { children?: ReactNode }) => (
    <button type="submit" form="product-form" className="btn-primary" disabled={saving}>{saving ? <Spinner className="size-4" /> : <Save className="size-4" />}{children || 'ذخیره'}</button>
  );

  return (
    <div>
      <PageHeader
        back={<Link to="/admin/products" className="mb-1 inline-flex items-center gap-1 text-xs text-muted hover:text-crema-600"><ArrowRight className="size-3.5" /> محصولات</Link>}
        title={isNew ? 'محصول جدید' : f.name || 'ویرایش محصول'}
        actions={<>
          {!isNew && product && <a href={`/product/${product.slug}`} target="_blank" rel="noreferrer" className="btn-outline"><ExternalLink className="size-4" /> مشاهده</a>}
          {!isNew && <button type="button" className="btn-ghost text-red-600 hover:bg-red-50" onClick={remove}><Trash2 className="size-4" /> حذف</button>}
          <SaveBtn />
        </>} />

      {err && <div className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{err}</div>}

      <form id="product-form" onSubmit={save} className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-5">
          <Section title="اطلاعات اصلی">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="نام محصول *" className="sm:col-span-2">
                <input className="input" value={f.name} onChange={e => up('name', e.target.value)} required />
              </Field>
              <Field label="نامک (آدرس)" hint={`/product/${f.slug || '…'} — خالی بگذارید تا از نام ساخته شود. حروف لاتین کوچک و خط تیره.`}>
                <input className="input" dir="ltr" value={f.slug} onChange={e => up('slug', e.target.value.toLowerCase().replace(/\s+/g, '-'))} placeholder="rupel-cm8040" />
              </Field>
              <Field label="برند">
                <input className="input" value={f.brand} onChange={e => up('brand', e.target.value)} placeholder="مثلاً روپل" list="brand-list" />
                <datalist id="brand-list">{['روپل', 'لوا', 'لاوازا', 'کورسینی', 'ساکوئلا', 'لوکافه', 'تونینو لامبورگینی', 'آمیکو', 'سالوادور'].map(b => <option key={b} value={b} />)}</datalist>
              </Field>
              <Field label="دسته‌بندی">
                <select className="input" value={f.categoryId} onChange={e => up('categoryId', e.target.value)}>
                  <option value="">بدون دسته</option>
                  <CategoryOptions cats={cats} />
                </select>
              </Field>
              <Field label="کاربرد" hint="در فیلتر «خانگی / کافه» و راهنمای انتخاب استفاده می‌شود.">
                <select className="input" value={f.usage} onChange={e => up('usage', e.target.value as Usage)}>
                  <option value="both">خانه و کافه</option>
                  <option value="home">خانگی</option>
                  <option value="cafe">کافه و کسب‌وکار</option>
                </select>
              </Field>
              <Field label="خلاصه کوتاه" className="sm:col-span-2" hint="در کارت محصول و بالای صفحه محصول نمایش داده می‌شود.">
                <textarea className="input" rows={3} value={f.excerpt} onChange={e => up('excerpt', e.target.value)} />
              </Field>
            </div>
          </Section>

          <Section title="تصاویر"><ImagesField value={f.images} onChange={v => up('images', v)} /></Section>

          <Section title="گزینه‌ها (Variation)" description="برای محصولاتی مثل تمپر و پاک‌اسکرین که در سایز ۵۱ و ۵۸ عرضه می‌شوند، به‌جای ساخت محصول جداگانه گزینه اضافه کنید. قیمت و موجودی هر گزینه جداگانه است."
            actions={<button type="button" className="btn-outline btn-sm" onClick={() => up('variants', [...f.variants, { label: '', sku: '', price: '', inStock: true }])}><Plus className="size-4" /> گزینه</button>}>
            {f.variants.length === 0 ? <p className="text-sm text-muted">این محصول گزینه ندارد و از قیمت و موجودی اصلی استفاده می‌کند.</p> : (
              <div className="space-y-2">
                {f.variants.map((v, i) => (
                  <div key={i} className="grid grid-cols-[auto_1fr_1fr_auto_auto] items-center gap-2 rounded-xl border border-line p-2 sm:grid-cols-[auto_1fr_1fr_1fr_auto_auto]">
                    <MoveBtns i={i} len={f.variants.length} move={(i, d) => up('variants', moveIn(f.variants, i, d))} />
                    <input className="input" placeholder="عنوان، مثلاً سایز ۵۸" value={v.label} aria-label="عنوان گزینه"
                      onChange={e => up('variants', f.variants.map((x, k) => k === i ? { ...x, label: e.target.value } : x))} />
                    <PriceInput value={v.price} aria-label="قیمت گزینه" placeholder="قیمت"
                      onChange={val => up('variants', f.variants.map((x, k) => k === i ? { ...x, price: val } : x))} />
                    <input className="input hidden sm:block" dir="ltr" placeholder="SKU" value={v.sku} aria-label="کد انبار"
                      onChange={e => up('variants', f.variants.map((x, k) => k === i ? { ...x, sku: e.target.value } : x))} />
                    <Toggle checked={v.inStock} onChange={val => up('variants', f.variants.map((x, k) => k === i ? { ...x, inStock: val } : x))} label={<span className="hidden text-xs sm:inline">موجود</span>} />
                    <button type="button" className="btn-icon size-9 text-red-600 hover:bg-red-50" onClick={() => up('variants', f.variants.filter((_, k) => k !== i))} aria-label="حذف گزینه"><Trash2 className="size-4" /></button>
                  </div>
                ))}
              </div>
            )}
          </Section>

          <Section title="مشخصات فنی" description="این جدول در صفحه محصول و ابزار مقایسه نمایش داده می‌شود. برای مقایسه‌پذیر بودن، نام ویژگی‌ها را در محصولات مشابه یکسان بنویسید."
            actions={<button type="button" className="btn-outline btn-sm" onClick={() => up('specs', [...f.specs, { key: '', value: '' }])}><Plus className="size-4" /> ویژگی</button>}>
            {f.specs.length === 0 ? <p className="text-sm text-muted">هنوز مشخصاتی ثبت نشده است.</p> : (
              <div className="space-y-2">
                {f.specs.map((s, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <MoveBtns i={i} len={f.specs.length} move={(i, d) => up('specs', moveIn(f.specs, i, d))} />
                    <input className="input w-2/5" placeholder="ویژگی (مثلاً فشار پمپ)" value={s.key} aria-label="نام ویژگی"
                      onChange={e => up('specs', f.specs.map((x, k) => k === i ? { ...x, key: e.target.value } : x))} />
                    <input className="input flex-1" placeholder="مقدار (مثلاً ۲۰ بار)" value={s.value} aria-label="مقدار ویژگی"
                      onChange={e => up('specs', f.specs.map((x, k) => k === i ? { ...x, value: e.target.value } : x))} />
                    <button type="button" className="btn-icon size-9 shrink-0 text-red-600 hover:bg-red-50" onClick={() => up('specs', f.specs.filter((_, k) => k !== i))} aria-label="حذف ویژگی"><Trash2 className="size-4" /></button>
                  </div>
                ))}
              </div>
            )}
          </Section>

          <Section title="توضیحات کامل" actions={
            <div className="flex rounded-lg bg-crema-100 p-0.5 text-xs">
              {(['edit', 'preview'] as const).map(t => (
                <button key={t} type="button" onClick={() => setDescTab(t)} className={cx('rounded-md px-3 py-1.5 font-semibold transition', descTab === t ? 'bg-white text-espresso-900 shadow-sm' : 'text-muted')}>
                  {t === 'edit' ? 'ویرایش HTML' : 'پیش‌نمایش'}
                </button>
              ))}
            </div>}>
            {descTab === 'edit'
              ? <textarea className="input min-h-80 font-mono text-[13px] leading-6" dir="auto" value={f.description} onChange={e => up('description', e.target.value)} placeholder="<h2>معرفی</h2><p>…</p>" aria-label="توضیحات HTML" />
              : <div className="min-h-40 rounded-xl border border-line p-5">{f.description ? <Html html={f.description} /> : <p className="text-sm text-muted">توضیحی وارد نشده است.</p>}</div>}
            <p className="mt-2 text-xs text-muted">از تگ‌های h2، h3، p، ul، li، strong، a و table استفاده کنید. اسکریپت‌ها هنگام نمایش حذف می‌شوند.</p>
          </Section>
        </div>

        <div className="space-y-5">
          <Section title="انتشار">
            <div className="space-y-4">
              <div className="flex rounded-xl bg-crema-100 p-1 text-sm">
                {(['published', 'draft'] as const).map(s => (
                  <button key={s} type="button" onClick={() => up('status', s)} className={cx('flex-1 rounded-lg py-2 font-semibold transition', f.status === s ? 'bg-white text-espresso-900 shadow-sm' : 'text-muted')}>
                    {s === 'published' ? 'منتشرشده' : 'پیش‌نویس'}
                  </button>
                ))}
              </div>
              <Toggle checked={f.featured} onChange={v => up('featured', v)} label="نمایش در «محصولات ویژه» صفحه اصلی" />
              <SaveBtn>{isNew ? 'ساخت محصول' : 'ذخیره تغییرات'}</SaveBtn>
            </div>
          </Section>

          <Section title="قیمت">
            <div className="space-y-4">
              <Field label="قیمت اصلی" hint={f.variants.length ? 'برای محصولات گزینه‌دار، قیمت هر گزینه ملاک است.' : 'خالی = «استعلام قیمت» و غیرقابل خرید.'}>
                <PriceInput value={f.price} onChange={v => up('price', v)} />
              </Field>
              <Field label={<span className="flex items-center justify-between">قیمت حراج {off > 0 && <span className="badge bg-red-50 text-red-600">{faNum(off)}٪ تخفیف</span>}</span>}>
                <PriceInput value={f.salePrice} onChange={v => up('salePrice', v)} />
              </Field>
              <Field label="پایان حراج" hint="خالی = بدون محدودیت زمانی. پس از این زمان قیمت اصلی اعمال می‌شود.">
                <input type="datetime-local" className="input" dir="ltr" value={f.saleEndsAt} onChange={e => up('saleEndsAt', e.target.value)} />
              </Field>
            </div>
          </Section>

          <Section title="موجودی">
            <div className="space-y-4">
              <Toggle checked={f.inStock} onChange={v => up('inStock', v)} label={f.inStock ? 'موجود و قابل خرید' : 'ناموجود'} />
              <Field label="تعداد در انبار" hint="اختیاری. با هر پرداخت کم می‌شود و در صفر، محصول ناموجود می‌شود.">
                <input className="input tabular-nums" dir="ltr" inputMode="numeric" value={f.stockQty} onChange={e => up('stockQty', toEnDigits(e.target.value).replace(/[^\d]/g, ''))} placeholder="نامحدود" />
              </Field>
              <Field label="رنگ‌ها" hint="Enter یا ویرگول برای افزودن.">
                <TagInput value={f.colors} onChange={v => up('colors', v)} placeholder="استیل، مشکی…" />
              </Field>
              <Field label="گارانتی">
                <input className="input" value={f.warranty} onChange={e => up('warranty', e.target.value)} placeholder="۲۴ ماه گارانتی روپل سرویس" />
              </Field>
            </div>
          </Section>

          <Section title="سئو" description="خالی بگذارید تا از نام و خلاصه محصول استفاده شود.">
            <div className="space-y-4">
              <Field label={<span className="flex justify-between">عنوان سئو <CharCount value={f.seoTitle} max={60} /></span>}>
                <input className="input" value={f.seoTitle} onChange={e => up('seoTitle', e.target.value)} />
              </Field>
              <Field label={<span className="flex justify-between">توضیحات متا <CharCount value={f.seoDescription} max={160} /></span>}>
                <textarea className="input" rows={3} value={f.seoDescription} onChange={e => up('seoDescription', e.target.value)} />
              </Field>
              <div className="rounded-xl border border-line bg-crema-50/50 p-3">
                <div className="truncate text-sm font-semibold text-[#1a0dab]">{f.seoTitle || f.name || 'عنوان محصول'} | لوا کافی</div>
                <div className="truncate text-xs text-emerald-700" dir="ltr">levabeans.ir/product/{f.slug || '…'}</div>
                <div className="mt-1 line-clamp-2 text-xs leading-5 text-muted">{f.seoDescription || f.excerpt || 'توضیحات متا…'}</div>
              </div>
            </div>
          </Section>
        </div>
      </form>
    </div>
  );
}

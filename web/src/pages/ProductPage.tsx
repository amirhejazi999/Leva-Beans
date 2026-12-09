import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  ChevronLeft, Heart, GitCompareArrows, ShieldCheck, Truck, RotateCcw, BadgeCheck, MessageCircle, Phone, Share2, Star, CheckCircle2, Store,
} from 'lucide-react';
import { api } from '../lib/api';
import type { Product } from '../lib/types';
import { USAGE_LABEL } from '../lib/types';
import { useAuth, useCart, useLists, useSettings } from '../lib/store';
import { cx, discountPercent, faDate, faNum, telHref, toman, waHref } from '../lib/format';
import ProductCard, { Countdown } from '../components/ProductCard';
import { QtyStepper } from '../components/CartDrawer';
import { Empty, Field, Html, Spinner, StarInput, Stars, useSeo, useToast } from '../components/ui';
import NotFound from './NotFound';

function Gallery({ images, name }: { images: string[]; name: string }) {
  const [i, setI] = useState(0);
  useEffect(() => setI(0), [images]);
  const unique = [...new Set(images)];
  const list = unique.length ? unique : [''];
  return (
    <div className="min-w-0 lg:sticky lg:top-36">
      <div className="relative aspect-square overflow-hidden rounded-[2rem] border border-line bg-gradient-to-b from-crema-50 to-white">
        {list[i] && <img src={list[i]} alt={name} className="size-full object-contain p-6" />}
      </div>
      {list.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto scrollbar-none">
          {list.map((src, k) => (
            <button key={k} onClick={() => setI(k)} aria-label={`تصویر ${faNum(k + 1)}`}
              className={cx('size-20 shrink-0 overflow-hidden rounded-2xl border-2 bg-crema-50 transition', k === i ? 'border-crema-500' : 'border-transparent opacity-70 hover:opacity-100')}>
              <img src={src} alt="" loading="lazy" className="size-full object-contain p-1" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Reviews({ p }: { p: Product }) {
  const { user, openLogin } = useAuth();
  const toast = useToast();
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState('');
  const [name, setName] = useState('');
  const [sent, setSent] = useState(false);
  const m = useMutation({
    mutationFn: () => api<{ message: string }>(`/products/${p.id}/reviews`, { body: { rating, body, name } }),
    onSuccess: r => { setSent(true); toast(r.message); setBody(''); setRating(0); },
    onError: (e: Error) => toast(e.message, 'error'),
  });
  const reviews = p.reviews ?? [];
  const dist = [5, 4, 3, 2, 1].map(n => reviews.filter(r => r.rating === n).length);

  return (
    <div className="grid gap-8 lg:grid-cols-[18rem_1fr]">
      <div className="space-y-5">
        <div className="card p-5 text-center">
          {p.rating ? (
            <>
              <b className="text-4xl font-black text-espresso-900">{faNum(p.rating)}</b><span className="text-muted"> از ۵</span>
              <div className="mt-2"><Stars value={p.rating} size="md" /></div>
              <p className="mt-1 text-xs text-muted">بر اساس {faNum(p.reviewCount)} نظر تأییدشده</p>
              <div className="mt-4 space-y-1.5">
                {dist.map((c, k) => (
                  <div key={k} className="flex items-center gap-2 text-xs"><span className="w-3">{faNum(5 - k)}</span>
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-crema-100"><div className="h-full bg-crema-500" style={{ width: `${reviews.length ? (c / reviews.length) * 100 : 0}%` }} /></div>
                    <span className="w-5 text-muted">{faNum(c)}</span></div>
                ))}
              </div>
            </>
          ) : <p className="py-4 text-sm leading-7 text-muted">هنوز نظری برای این محصول ثبت نشده. اولین نفری باشید که تجربه‌اش را می‌نویسد.</p>}
        </div>
        {sent ? (
          <div className="card flex items-start gap-3 p-5 text-sm leading-7 text-espresso-800"><CheckCircle2 className="size-5 shrink-0 text-emerald-600" /> نظر شما ثبت شد و پس از بررسی نمایش داده می‌شود. ممنون از همراهی‌تان!</div>
        ) : (
          <form className="card space-y-3 p-5" onSubmit={e => { e.preventDefault(); if (!rating) return toast('امتیاز را انتخاب کنید.', 'error'); m.mutate(); }}>
            <h3 className="font-bold text-espresso-900">نظر خود را بنویسید</h3>
            <StarInput value={rating} onChange={setRating} />
            {!user && <Field label="نام نمایشی"><input className="input" value={name} onChange={e => setName(e.target.value)} placeholder="مثلاً: سارا از یزد" /></Field>}
            <Field label="تجربه شما"><textarea className="input" rows={4} value={body} onChange={e => setBody(e.target.value)} placeholder="کیفیت، طعم، کارکرد دستگاه…" minLength={10} required /></Field>
            <button className="btn-primary w-full" disabled={m.isPending}>{m.isPending ? <Spinner /> : 'ثبت نظر'}</button>
            {!user && <p className="text-xs leading-6 text-muted">برای نمایش نشان «خریدار» <button type="button" onClick={() => openLogin()} className="font-semibold text-crema-600">وارد شوید</button>.</p>}
          </form>
        )}
      </div>
      <div>
        {reviews.length === 0 ? <Empty icon={<Star className="size-7" />} title="نظری ثبت نشده" text="نظرات فقط پس از تأیید مدیر و از طرف خریداران واقعی نمایش داده می‌شوند." /> : (
          <ul className="space-y-4">
            {reviews.map(r => (
              <li key={r.id} className="card p-5">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-full bg-crema-100 font-bold text-crema-600">{r.name.slice(0, 1)}</span>
                  <div><b className="text-sm text-espresso-900">{r.name}</b>{r.verifiedBuyer && <span className="badge ms-2 bg-emerald-50 text-emerald-700"><BadgeCheck className="size-3.5" /> خریدار</span>}
                    <div className="flex items-center gap-2 text-xs text-muted"><Stars value={r.rating} /> {faDate(r.createdAt)}</div></div>
                </div>
                <p className="mt-3 text-sm leading-7 text-espresso-800">{r.body}</p>
                {r.reply && <div className="mt-3 rounded-xl bg-crema-50 p-3 text-sm leading-7"><b className="text-crema-600">پاسخ لوا کافی: </b>{r.reply}</div>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default function ProductPage() {
  const { slug } = useParams();
  const { data: p, isLoading, error } = useQuery({ queryKey: ['product', slug], queryFn: () => api<Product>(`/products/${slug}`) });
  const { data: s } = useSettings();
  const { add } = useCart();
  const { toggleWishlist, wishlist, toggleCompare, compare } = useLists();
  const toast = useToast();
  const [variant, setVariant] = useState('');
  const [color, setColor] = useState('');
  const [qty, setQty] = useState(1);
  const [tab, setTab] = useState<'desc' | 'specs' | 'reviews'>('desc');

  useEffect(() => {
    if (!p) return;
    setVariant(p.variants.find(v => v.inStock)?.label || p.variants[0]?.label || '');
    setColor(p.colors[0] || ''); setQty(1); setTab('desc');
  }, [p]);
  useSeo(p?.seoTitle || (p ? `خرید ${p.name}` : undefined), p?.seoDescription || p?.excerpt);

  // Product structured data (only real data: no fake ratings)
  useEffect(() => {
    if (!p) return;
    const el = document.createElement('script');
    el.type = 'application/ld+json';
    el.text = JSON.stringify({
      '@context': 'https://schema.org', '@type': 'Product', name: p.name, image: p.images, description: p.excerpt,
      brand: p.brand ? { '@type': 'Brand', name: p.brand } : undefined, sku: p.slug,
      offers: p.finalPrice ? { '@type': 'Offer', priceCurrency: 'IRR', price: p.finalPrice * 10, availability: p.inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock', url: location.href } : undefined,
      aggregateRating: p.reviewCount ? { '@type': 'AggregateRating', ratingValue: p.rating, reviewCount: p.reviewCount } : undefined,
    });
    document.head.appendChild(el);
    return () => el.remove();
  }, [p]);

  const v = useMemo(() => p?.variants.find(x => x.label === variant), [p, variant]);
  if (error) return <NotFound />;
  if (isLoading || !p) return (
    <div className="container-x grid gap-10 pt-8 lg:grid-cols-2"><div className="skeleton aspect-square rounded-[2rem]" /><div className="space-y-4"><div className="skeleton h-8 w-3/4" /><div className="skeleton h-5 w-1/2" /><div className="skeleton h-40 w-full" /></div></div>
  );

  const price = v ? v.price : p.finalPrice;
  const inStock = v ? v.inStock && !!v.price : p.inStock && !!p.finalPrice;
  const off = !v ? discountPercent(p.price, p.finalPrice) : 0;
  const liked = wishlist.includes(p.id);
  const keySpecs = p.specs.filter(x => !['ابعاد', 'برند', 'تاریخ انقضا'].includes(x.key)).slice(0, 6);
  const waText = `سلام، درباره «${p.name}» ${inStock ? 'سؤال داشتم' : 'می‌خواستم بدانم کی موجود می‌شود'}. ${location.href}`;

  return (
    <div className="container-x pt-6">
      <nav className="mb-5 flex flex-wrap items-center gap-1.5 text-xs text-muted" aria-label="مسیر">
        <Link to="/" className="hover:text-espresso-900">خانه</Link>
        {p.breadcrumb?.map(b => <span key={b.slug} className="flex items-center gap-1.5"><ChevronLeft className="size-3.5" /><Link to={`/category/${b.slug}`} className="hover:text-espresso-900">{b.name}</Link></span>)}
        <ChevronLeft className="size-3.5" /><span className="line-clamp-1 text-espresso-900">{p.name}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[1fr_1.05fr] lg:gap-12">
        <Gallery images={p.images} name={p.name} />

        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {p.brand && <Link to={`/brand/${encodeURIComponent(p.brand)}`} className="badge bg-crema-100 text-crema-600">{p.brand}</Link>}
            <span className="badge bg-espresso-900/5 text-espresso-700">{USAGE_LABEL[p.usage]}</span>
            {p.rating ? <button onClick={() => { setTab('reviews'); document.getElementById('tabs')?.scrollIntoView({ behavior: 'smooth' }); }} className="flex items-center gap-1 text-muted"><Stars value={p.rating} /> {faNum(p.reviewCount)} نظر</button> : null}
          </div>
          <h1 className="mt-3 text-2xl leading-[1.6] font-black text-espresso-900 sm:text-[1.9rem]">{p.name}</h1>
          {p.excerpt && <p className="mt-3 line-clamp-3 text-sm leading-7 text-espresso-700">{p.excerpt}</p>}

          {keySpecs.length > 0 && (
            <dl className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {keySpecs.map(x => (
                <div key={x.key} className="rounded-2xl bg-crema-50 px-3 py-2.5"><dt className="text-[11px] text-muted">{x.key}</dt><dd className="mt-0.5 line-clamp-2 text-[13px] font-semibold text-espresso-900">{x.value}</dd></div>
              ))}
            </dl>
          )}

          <div className="card mt-6 space-y-5 p-5 sm:p-6">
            {p.variants.length > 0 && (
              <div>
                <p className="label">انتخاب سایز</p>
                <div className="flex flex-wrap gap-2">
                  {p.variants.map(x => (
                    <button key={x.label} onClick={() => setVariant(x.label)} disabled={!x.inStock || !x.price}
                      className={cx('rounded-xl border-2 px-4 py-2.5 text-sm transition disabled:cursor-not-allowed disabled:border-dashed disabled:text-muted',
                        variant === x.label ? 'border-espresso-900 bg-espresso-900 text-crema-50' : 'border-line hover:border-espresso-600')}>
                      <b>{x.label}</b><span className="block text-xs opacity-80">{x.price && x.inStock ? toman(x.price) : 'ناموجود'}</span>
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs text-muted">سایز را مطابق قطر پرتافیلتر دستگاهتان انتخاب کنید (روپل CM8040: ۵۸ میلی‌متر).</p>
              </div>
            )}
            {p.colors.length > 0 && (
              <div>
                <p className="label">رنگ: <span className="font-normal text-muted">{color}</span></p>
                <div className="flex flex-wrap gap-2">{p.colors.map(c => <button key={c} onClick={() => setColor(c)} className={cx('chip', color === c && 'chip-active')}>{c}</button>)}</div>
              </div>
            )}

            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                {inStock ? (
                  <>
                    {off > 0 && <div className="flex items-center gap-2"><s className="text-sm text-muted">{faNum(p.price!)}</s><span className="badge bg-red-600 text-white">٪{faNum(off)}</span></div>}
                    <b className="text-3xl font-black text-espresso-900">{faNum(price!)}</b> <span className="text-sm text-muted">تومان</span>
                  </>
                ) : <b className="text-lg text-muted">{price ? 'در حال حاضر ناموجود' : 'برای قیمت تماس بگیرید'}</b>}
              </div>
              {off > 0 && p.saleEndsAt && <div className="rounded-2xl bg-espresso-900 p-2 text-crema-50"><Countdown to={p.saleEndsAt} className="scale-90" /></div>}
            </div>

            {inStock ? (
              <div className="flex gap-3">
                <QtyStepper value={qty} onChange={setQty} />
                <button className="btn-primary h-11 flex-1 text-[15px]" onClick={() => add(p, { variant, color, qty })}>افزودن به سبد خرید</button>
              </div>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {s?.contact.whatsapp && <a href={waHref(s.contact.whatsapp, waText)} target="_blank" rel="noreferrer" className="btn h-11 bg-[#25D366] text-white hover:brightness-95"><MessageCircle className="size-4" /> استعلام در واتساپ</a>}
                {s && <a href={telHref(s.contact.salesPhone)} className="btn-outline h-11"><Phone className="size-4" /> تماس با فروش</a>}
              </div>
            )}

            <div className="flex items-center gap-1 border-t border-line pt-4 text-sm">
              <button onClick={() => { const on = toggleWishlist(p.id); toast(on ? 'به علاقه‌مندی‌ها اضافه شد.' : 'حذف شد.'); }} className={cx('btn-ghost btn-sm', liked && 'text-red-600')}><Heart className={cx('size-4', liked && 'fill-current')} /> علاقه‌مندی</button>
              <button onClick={() => { const r = toggleCompare(p.id); toast(r === 'full' ? 'حداکثر ۴ محصول.' : r === 'added' ? 'به مقایسه اضافه شد.' : 'از مقایسه حذف شد.', r === 'full' ? 'error' : 'success'); }} className={cx('btn-ghost btn-sm', compare.includes(p.id) && 'text-crema-600')}><GitCompareArrows className="size-4" /> مقایسه</button>
              <button onClick={async () => { try { if (navigator.share) await navigator.share({ title: p.name, url: location.href }); else { await navigator.clipboard.writeText(location.href); toast('لینک کپی شد.'); } } catch { /* cancelled */ } }} className="btn-ghost btn-sm ms-auto"><Share2 className="size-4" /> اشتراک</button>
            </div>
          </div>

          <ul className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
            <li className="flex gap-3 rounded-2xl border border-line bg-white p-3.5"><Truck className="size-5 shrink-0 text-crema-600" /><span><b className="block text-espresso-900">ارسال همان‌روز در یزد</b><span className="text-xs text-muted">سفارش تا ساعت {faNum(s?.shipping.yazdCutoffHour ?? 14)} · سایر شهرها {s?.shipping.otherDays}</span></span></li>
            <li className="flex gap-3 rounded-2xl border border-line bg-white p-3.5"><RotateCcw className="size-5 shrink-0 text-crema-600" /><span><b className="block text-espresso-900">۷ روز ضمانت بازگشت</b><Link to="/policies/returns" className="text-xs text-muted underline">شرایط بازگشت کالا</Link></span></li>
            {p.warranty && <li className="flex gap-3 rounded-2xl border border-line bg-white p-3.5"><ShieldCheck className="size-5 shrink-0 text-emerald-600" /><span><b className="block text-espresso-900">{p.warranty}</b><Link to="/policies/warranty" className="text-xs text-muted underline">جزئیات گارانتی</Link></span></li>}
            <li className="flex gap-3 rounded-2xl border border-line bg-white p-3.5"><BadgeCheck className="size-5 shrink-0 text-crema-600" /><span><b className="block text-espresso-900">ضمانت اصالت کالا</b><span className="text-xs text-muted">تأمین از نمایندگی رسمی</span></span></li>
          </ul>
          {p.usage !== 'home' && (
            <Link to="/wholesale" className="mt-3 flex items-center gap-3 rounded-2xl bg-espresso-900 p-4 text-sm text-crema-50">
              <Store className="size-5 shrink-0 text-crema-400" /><span className="flex-1">برای کافه یا خرید عمده، قیمت همکاری و پیش‌فاکتور بگیرید.</span><ChevronLeft className="size-4" />
            </Link>
          )}
        </div>
      </div>

      <section id="tabs" className="mt-16 scroll-mt-36">
        <div className="sticky top-[4.5rem] z-30 -mx-4 mb-6 flex gap-1 overflow-x-auto border-b border-line bg-paper/95 px-4 backdrop-blur scrollbar-none lg:top-[7.5rem]" role="tablist">
          {([['desc', 'معرفی محصول'], ['specs', `مشخصات فنی (${faNum(p.specs.length)})`], ['reviews', `نظرات (${faNum(p.reviewCount)})`]] as const).map(([k, l]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
              className={cx('relative shrink-0 px-4 py-3.5 text-sm font-semibold transition', tab === k ? 'text-espresso-900 after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full after:bg-crema-500' : 'text-muted hover:text-espresso-800')}>{l}</button>
          ))}
        </div>
        {tab === 'desc' && (p.description ? <Html html={p.description} className="max-w-3xl" /> : <p className="text-muted">توضیحاتی ثبت نشده است.</p>)}
        {tab === 'specs' && (
          <div className="max-w-3xl overflow-hidden rounded-2xl border border-line bg-white">
            <table className="w-full text-sm">
              <tbody>
                {p.specs.map((x, k) => (
                  <tr key={k} className="border-b border-line last:border-0 odd:bg-crema-50/50">
                    <th className="w-1/3 px-4 py-3 text-start align-top font-medium text-muted">{x.key}</th>
                    <td className="px-4 py-3 leading-7 text-espresso-900">{x.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="border-t border-line bg-white p-3 text-center"><button onClick={() => { const r = toggleCompare(p.id); if (r !== 'full') toast(r === 'added' ? 'به مقایسه اضافه شد.' : 'از مقایسه حذف شد.'); }} className="text-sm font-semibold text-crema-600">مقایسه با محصولات مشابه ←</button></div>
          </div>
        )}
        {tab === 'reviews' && <Reviews p={p} />}
      </section>

      {!!p.related?.length && (
        <section className="mt-20">
          <h2 className="section-title mb-6">محصولات مرتبط</h2>
          <div className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 scrollbar-none">
            {p.related.map(r => <ProductCard key={r.id} p={r} className="w-60 shrink-0 snap-start" />)}
          </div>
        </section>
      )}
    </div>
  );
}

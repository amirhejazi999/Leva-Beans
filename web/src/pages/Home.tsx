import { useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Coffee, Compass, ShieldCheck, Truck, Store, Sparkles, ChevronLeft, Clock } from 'lucide-react';
import { api } from '../lib/api';
import { useSettings } from '../lib/store';
import type { Paged, Post, Product } from '../lib/types';
import { cx, discountPercent, faDate, faNum, toman } from '../lib/format';
import ProductCard, { Countdown, ProductCardSkeleton } from '../components/ProductCard';
import { useCategories } from '../components/Layout';
import { useSeo } from '../components/ui';

// Category artwork lives in web/public/img so the old WordPress host can be retired.
// Slugs without an entry fall back to /img/cat-<slug>.png and then to the placeholder.
const CAT_IMG: Record<string, string> = {
  'coffee-beans': '/img/cat-beans.png',
  'coffee-makers': '/img/cat-makers.png',
  grinders: '/img/cat-grinders.png',
  'drink-powders': '/img/cat-drink.png',
  'barista-tools': '/img/cat-tools.png',
};

const CAT_FALLBACK =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' fill='%23faf5ef'/%3E%3Cpath d='M30 38h34v16a17 17 0 0 1-17 17 17 17 0 0 1-17-17z' fill='none' stroke='%23b98a5e' stroke-width='4' stroke-linejoin='round'/%3E%3Cpath d='M64 42h6a7 7 0 0 1 0 14h-6' fill='none' stroke='%23b98a5e' stroke-width='4'/%3E%3Cpath d='M26 80h42' stroke='%23b98a5e' stroke-width='4' stroke-linecap='round'/%3E%3C/svg%3E";

const catImg = (slug: string) => CAT_IMG[slug] ?? `/img/cat-${slug}.png`;

const useProducts = (key: string, query: string) =>
  useQuery({ queryKey: ['products', key], queryFn: () => api<Paged<Product>>(`/products?${query}`) });

function Row({ title, eyebrow, items, loading, link }: { title: string; eyebrow?: string; items?: Product[]; loading?: boolean; link?: string }) {
  return (
    <section className="container-x mt-20">
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>{eyebrow && <p className="eyebrow mb-1.5">{eyebrow}</p>}<h2 className="section-title">{title}</h2></div>
        {link && <Link to={link} className="btn-ghost btn-sm shrink-0">مشاهده همه <ArrowLeft className="size-4" /></Link>}
      </div>
      <div className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 scrollbar-none sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-4 xl:grid-cols-5">
        {loading ? Array.from({ length: 5 }).map((_, i) => <ProductCardSkeleton key={i} />)
          : items?.map(p => <ProductCard key={p.id} p={p} className="w-[70vw] max-w-64 shrink-0 snap-start sm:w-auto sm:max-w-none" />)}
      </div>
    </section>
  );
}

function Hero() {
  const { data: s } = useSettings();
  const { data: f } = useProducts('hero', 'slugs=rupel-cm8040');
  const star = f?.items[0];
  return (
    <section className="relative overflow-hidden bg-espresso-950 text-crema-50">
      <div className="pointer-events-none absolute -end-40 -top-40 size-[36rem] rounded-full bg-crema-500/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-48 -start-24 size-[28rem] rounded-full bg-espresso-600/40 blur-3xl" />
      <div className="container-x relative grid items-center gap-10 py-14 lg:grid-cols-[1.05fr_1fr] lg:py-20">
        <div className="animate-fade-up">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-crema-200">
            <Sparkles className="size-3.5 text-crema-400" /> فروشگاه تخصصی قهوه و تجهیزات اسپرسو در یزد
          </p>
          <h1 className="text-4xl leading-[1.25] font-black tracking-tight text-white sm:text-5xl lg:text-[3.4rem]">
            {s?.home.heroTitle || 'قهوه‌ای که هر روز منتظرش هستی'}
          </h1>
          <p className="mt-5 max-w-xl text-base leading-8 text-crema-200/90 sm:text-lg">{s?.home.heroSubtitle}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/category/coffee-makers" className="btn-accent h-12 px-6 text-[15px]">خرید اسپرسوساز <ArrowLeft className="size-4" /></Link>
            <Link to="/guide" className="btn h-12 border border-white/20 px-6 text-[15px] text-white hover:bg-white/10"><Compass className="size-4" /> کدام دستگاه برای من؟</Link>
          </div>
          <dl className="mt-10 grid max-w-lg grid-cols-3 gap-4 border-t border-white/10 pt-6 text-sm">
            <div><dt className="text-crema-300/80">گارانتی دستگاه</dt><dd className="mt-1 text-lg font-bold text-white">۲۴ ماه</dd></div>
            <div><dt className="text-crema-300/80">ارسال در یزد</dt><dd className="mt-1 text-lg font-bold text-white">همان روز</dd></div>
            <div><dt className="text-crema-300/80">بازگشت کالا</dt><dd className="mt-1 text-lg font-bold text-white">۷ روز</dd></div>
          </dl>
        </div>
        <div className="relative animate-fade-up [animation-delay:120ms]">
          <div className="aspect-[4/3] overflow-hidden rounded-[2rem] ring-1 ring-white/10">
            <img src={s?.home.heroImage || '/img/hero.jpg'} alt="اسپرسوساز روپل در حال دم‌آوری" className="size-full object-cover object-right" />
          </div>
          {star && (
            <Link to={`/product/${star.slug}`} className="absolute -bottom-6 start-4 flex w-72 items-center gap-3 rounded-2xl bg-white p-3 text-ink shadow-[var(--shadow-lift)] transition hover:-translate-y-1 sm:start-[-1.5rem]">
              <img src={star.images[0]} alt="" className="size-16 rounded-xl bg-crema-50 object-contain" />
              <span className="min-w-0">
                <span className="block text-[11px] text-crema-600">پرفروش این ماه</span>
                <b className="block truncate text-sm">{star.name}</b>
                <span className="text-sm font-bold">{toman(star.finalPrice)}</span>
              </span>
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}

function Categories() {
  const { data: cats } = useCategories();
  const roots = cats?.filter(c => !c.parentId) ?? [];
  return (
    <section className="container-x mt-16">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {(roots.length ? roots : Array.from({ length: 6 }).map((_, i) => ({ id: i, slug: '', name: '', count: 0 }))).map(c => (
          <Link key={c.id} to={c.slug ? `/category/${c.slug}` : '#'} className="group flex flex-col items-center rounded-3xl border border-line bg-white p-4 text-center transition hover:-translate-y-0.5 hover:border-crema-300 hover:shadow-[var(--shadow-card)]">
            <div className="mb-3 aspect-square w-full overflow-hidden rounded-full bg-crema-50 ring-1 ring-line/60">
              {c.slug && (
                <img
                  src={catImg(c.slug)}
                  alt=""
                  loading="lazy"
                  onError={e => { e.currentTarget.src = CAT_FALLBACK; }}
                  className="size-full rounded-full object-cover transition duration-500 group-hover:scale-105"
                />
              )}
            </div>
            <b className="text-sm text-espresso-900">{c.name || <span className="skeleton inline-block h-4 w-20" />}</b>
            {c.slug && <span className="mt-0.5 text-xs text-muted">{faNum(c.count)} محصول</span>}
          </Link>
        ))}
      </div>
    </section>
  );
}

function SpecialOffer() {
  const { data: s } = useSettings();
  const id = s?.home.specialOfferProductId;
  const { data } = useQuery({ queryKey: ['products', 'offer', id], enabled: !!id, queryFn: () => api<Paged<Product>>(`/products?ids=${id}&inStock=1`) });
  const p = data?.items[0];
  // Never promote an out-of-stock or unpriced product (brief §6.1 #6)
  if (!p || !p.inStock || !p.finalPrice) return null;
  const off = discountPercent(p.price, p.finalPrice);
  const ends = p.saleEndsAt || s?.home.specialOfferEndsAt;
  return (
    <section className="container-x mt-20">
      <div className="relative grid overflow-hidden rounded-[2rem] bg-gradient-to-l from-espresso-900 via-espresso-800 to-espresso-700 text-crema-50 md:grid-cols-[1fr_1.1fr]">
        <div className="pointer-events-none absolute -start-20 top-1/2 size-80 -translate-y-1/2 rounded-full bg-crema-500/25 blur-3xl" />
        <div className="relative flex items-center justify-center p-8">
          <img src={p.images[0]} alt={p.name} className="max-h-72 rounded-3xl object-contain drop-shadow-2xl" />
        </div>
        <div className="relative flex flex-col justify-center gap-4 p-8 md:p-10">
          <span className="badge w-fit bg-crema-500 text-espresso-950"><Clock className="size-3.5" /> پیشنهاد ویژه {off > 0 && `· ٪${faNum(off)} تخفیف`}</span>
          <h2 className="text-2xl leading-10 font-extrabold text-white sm:text-3xl">{p.name}</h2>
          <p className="line-clamp-2 text-sm leading-7 text-crema-200/90">{p.excerpt}</p>
          <div className="flex items-end gap-3">
            <b className="text-3xl font-black text-white">{faNum(p.finalPrice)}</b><span className="mb-1 text-sm text-crema-200">تومان</span>
            {off > 0 && <s className="mb-1 text-sm text-crema-300/70">{faNum(p.price!)}</s>}
          </div>
          {ends && <Countdown to={ends} />}
          <Link to={`/product/${p.slug}`} className="btn-accent mt-2 w-fit">مشاهده و خرید <ArrowLeft className="size-4" /></Link>
        </div>
      </div>
    </section>
  );
}

function Tabs() {
  const tabs = [
    { k: 'popular', label: 'پرفروش‌ها', q: 'sort=popular&limit=10&inStock=1', link: '/shop?sort=popular' },
    { k: 'makers', label: 'قهوه‌ساز', q: 'category=coffee-makers&limit=10', link: '/category/coffee-makers' },
    { k: 'beans', label: 'دان قهوه', q: 'category=coffee-beans&inStock=1&limit=10', link: '/category/coffee-beans' },
    { k: 'tools', label: 'ابزار باریستا', q: 'category=barista-tools&limit=10', link: '/category/barista-tools' },
  ];
  const [t, setT] = useState(tabs[0]);
  const { data, isLoading } = useProducts(t.k, t.q);
  return (
    <section className="container-x mt-20">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div><p className="eyebrow mb-1.5">انتخاب مشتریان</p><h2 className="section-title">محصولات محبوب لوا</h2></div>
        <div className="flex gap-2 overflow-x-auto scrollbar-none" role="tablist">
          {tabs.map(x => <button key={x.k} role="tab" aria-selected={t.k === x.k} onClick={() => setT(x)} className={cx('chip shrink-0', t.k === x.k && 'chip-active')}>{x.label}</button>)}
        </div>
      </div>
      <div className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 scrollbar-none sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-4 xl:grid-cols-5">
        {isLoading ? Array.from({ length: 5 }).map((_, i) => <ProductCardSkeleton key={i} />)
          : data?.items.slice(0, 10).map(p => <ProductCard key={p.id} p={p} className="w-[70vw] max-w-64 shrink-0 snap-start sm:w-auto sm:max-w-none" />)}
      </div>
      <div className="mt-6 text-center"><Link to={t.link} className="btn-outline">همه محصولات «{t.label}»</Link></div>
    </section>
  );
}

function Ctas() {
  return (
    <section className="container-x mt-20 grid gap-4 md:grid-cols-2">
      <Link to="/guide" className="group relative overflow-hidden rounded-[2rem] bg-crema-100 p-8 transition hover:shadow-[var(--shadow-lift)]">
        <Compass className="size-10 text-crema-600" />
        <h3 className="mt-5 text-2xl font-extrabold text-espresso-900">کدام اسپرسوساز مناسب شماست؟</h3>
        <p className="mt-2 max-w-sm text-sm leading-7 text-espresso-700">با پاسخ به ۳ سؤال ساده درباره میزان مصرف، نوع نوشیدنی و بودجه، دستگاه مناسب را پیشنهاد می‌دهیم.</p>
        <span className="btn-primary mt-6">شروع راهنمای انتخاب <ArrowLeft className="size-4 transition group-hover:-translate-x-1" /></span>
        <img src={catImg('coffee-makers')} alt="" className="pointer-events-none absolute -bottom-6 -end-6 hidden w-52 rounded-3xl opacity-90 mix-blend-multiply lg:block" />
      </Link>
      <Link to="/wholesale" className="group relative overflow-hidden rounded-[2rem] bg-espresso-900 p-8 text-crema-50 transition hover:shadow-[var(--shadow-lift)]">
        <Store className="size-10 text-crema-400" />
        <h3 className="mt-5 text-2xl font-extrabold text-white">خرید عمده برای کافه‌ها</h3>
        <p className="mt-2 max-w-sm text-sm leading-7 text-crema-200/90">پکیج راه‌اندازی کافه (دستگاه + آسیاب + قهوه)، تأمین ماهانه دان قهوه و قیمت ویژه همکاری. پیش‌فاکتور اختصاصی بگیرید.</p>
        <span className="btn-accent mt-6">درخواست پیش‌فاکتور <ArrowLeft className="size-4 transition group-hover:-translate-x-1" /></span>
      </Link>
    </section>
  );
}

function Brands() {
  const { data } = useQuery({ queryKey: ['brands'], queryFn: () => api<{ name: string; count: number }[]>('/brands') });
  if (!data?.length) return null;
  return (
    <section className="container-x mt-20">
      <div className="rounded-[2rem] border border-line bg-white p-6 sm:p-8">
        <div className="mb-5 flex items-center justify-between"><h2 className="text-lg font-extrabold text-espresso-900">برندهای لوا کافی</h2><Link to="/shop" className="text-sm text-crema-600">همه محصولات</Link></div>
        <div className="flex flex-wrap gap-2.5">
          {data.map(b => (
            <Link key={b.name} to={`/brand/${encodeURIComponent(b.name)}`} className="flex items-center gap-2 rounded-2xl border border-line px-4 py-3 text-sm font-semibold text-espresso-800 transition hover:border-crema-400 hover:bg-crema-50">
              <Coffee className="size-4 text-crema-500" /> {b.name} <span className="text-xs font-normal text-muted">{faNum(b.count)}</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

function LatestPosts() {
  const { data } = useQuery({ queryKey: ['posts', 'home'], queryFn: () => api<Post[]>('/posts?limit=3') });
  if (!data?.length) return null;
  return (
    <section className="container-x mt-20">
      <div className="mb-6 flex items-end justify-between">
        <div><p className="eyebrow mb-1.5">مجله قهوه</p><h2 className="section-title">یاد بگیر، بهتر دم کن</h2></div>
        <Link to="/blog" className="btn-ghost btn-sm">همه مقالات <ArrowLeft className="size-4" /></Link>
      </div>
      <div className="grid gap-5 md:grid-cols-3">
        {data.map(p => (
          <Link key={p.id} to={`/blog/${p.slug}`} className="group overflow-hidden rounded-[var(--radius-card)] border border-line bg-white transition hover:shadow-[var(--shadow-lift)]">
            <div className="aspect-[16/10] overflow-hidden bg-crema-100">{p.cover && <img src={p.cover} alt="" loading="lazy" className="size-full object-cover transition duration-500 group-hover:scale-105" />}</div>
            <div className="p-5">
              <div className="mb-2 flex flex-wrap gap-1.5">{p.tags.slice(0, 2).map(t => <span key={t} className="badge bg-crema-100 text-crema-600">{t}</span>)}</div>
              <h3 className="font-bold leading-7 text-espresso-900 group-hover:text-crema-600">{p.title}</h3>
              <p className="mt-2 line-clamp-2 text-sm leading-7 text-muted">{p.excerpt}</p>
              <p className="mt-3 text-xs text-muted">{faDate(p.publishedAt)}</p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

function SeoBlock() {
  const [open, setOpen] = useState(false);
  return (
    <section className="container-x mt-20">
      <div className="rounded-[2rem] bg-crema-50 p-6 sm:p-10">
        <div className="grid gap-8 lg:grid-cols-3">
          {[
            { icon: Truck, t: 'اسپرسوساز صنعتی و خانگی در یزد', d: 'اسپرسوسازهای روپل از مدل‌های خانگی تا نیمه‌صنعتی دو بویلر، با تحویل همان‌روز در یزد و ارسال به سراسر ایران.' },
            { icon: Coffee, t: 'خرید دان قهوه اسپرسو', d: 'ترکیب‌های تازه‌برشت روپل و برندهای ایتالیایی مثل لاوازا، کورسینی و لوکافه در بسته‌های ۱ کیلویی.' },
            { icon: ShieldCheck, t: 'قهوه عمده در یزد', d: 'تأمین ماهانه دان قهوه و پودرهای نوشیدنی برای کافه‌ها، رستوران‌ها و دفاتر با قیمت همکاری.' },
          ].map(x => (
            <div key={x.t}><x.icon className="size-7 text-crema-600" /><h2 className="mt-3 font-bold text-espresso-900">{x.t}</h2><p className="mt-2 text-sm leading-7 text-espresso-700">{x.d}</p></div>
          ))}
        </div>
        <div className={cx('relative mt-8 overflow-hidden text-sm leading-8 text-espresso-700 transition-all', open ? 'max-h-[60rem]' : 'max-h-24')}>
          <p>لوا کافی فروشگاه تخصصی قهوه و تجهیزات اسپرسو در یزد است. اگر به دنبال <b>خرید اسپرسوساز</b> برای خانه یا کافه هستید، مدل‌های مختلف روپل را می‌توانید با جدول مشخصات فنی کنار هم مقایسه کنید و در صورت نیاز با کارشناسان ما مشورت کنید. برای کافه‌ها، دستگاه‌های نیمه‌صنعتی دو بویلر با اتصال به آب شهری و آسیاب‌های تیغه فلت ۶۴ میلی‌متری گزینه‌های مناسبی هستند.</p>
          <p className="mt-3">در بخش دان قهوه، ترکیب‌های ۱۰۰٪ عربیکا تا ترکیب‌های پرکافئین روبوستا را پیدا می‌کنید؛ هر محصول درجه برشته‌کاری، نت طعمی و میزان کافئین مشخص دارد. ابزار باریستا مثل تمپر، لولر، فانل و پاک‌اسکرین در دو سایز ۵۱ و ۵۸ میلی‌متر عرضه می‌شوند تا با پرتافیلتر دستگاه شما هماهنگ باشند. قهوه یزدی، پودر کاپوچینو، هات‌چاکلت و چای ماسالا هم برای پذیرایی و کافه‌ها موجود است.</p>
          {!open && <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-crema-50" />}
        </div>
        <button onClick={() => setOpen(o => !o)} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-crema-600">{open ? 'بستن' : 'بیشتر بخوانید'} <ChevronLeft className={cx('size-4 transition', open ? 'rotate-90' : '-rotate-90')} /></button>
      </div>
    </section>
  );
}

export default function Home() {
  const { data: s } = useSettings();
  useSeo(s?.seo.title, s?.seo.description);
  const italian = useProducts('italian', 'category=italian-coffee&inStock=1&limit=10&sort=popular');
  return (
    <>
      <Hero />
      <Categories />
      <SpecialOffer />
      <Tabs />
      <Ctas />
      <Row eyebrow="اصالت ایتالیایی" title="دان قهوه ایتالیایی" items={italian.data?.items} loading={italian.isLoading} link="/category/italian-coffee" />
      <Brands />
      <LatestPosts />
      <SeoBlock />
    </>
  );
}
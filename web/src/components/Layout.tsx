import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import {
  Search, ShoppingBag, User, Menu, Phone, ChevronDown, Heart, GitCompareArrows, Instagram, Send, MessageCircle,
  Truck, ShieldCheck, Headphones, BadgeCheck, MapPin, Clock, X,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth, useCart, useLists, useSettings } from '../lib/store';
import type { Category, Paged, Product } from '../lib/types';
import { cx, faNum, igHref, telHref, tgHref, toman, waHref } from '../lib/format';
import { Drawer, useClickOutside, useDebounced } from './ui';
import CartDrawer from './CartDrawer';
import LoginModal from './LoginModal';
import Logo from './Logo';

export const useCategories = () => useQuery({ queryKey: ['categories'], queryFn: () => api<Category[]>('/categories'), staleTime: 5 * 60_000 });

function SearchBox({ onDone, autoFocus }: { onDone?: () => void; autoFocus?: boolean }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const dq = useDebounced(q.trim(), 250);
  const nav = useNavigate();
  const ref = useClickOutside<HTMLFormElement>(() => setOpen(false));
  const { data, isFetching } = useQuery({
    queryKey: ['search', dq], enabled: dq.length >= 2,
    queryFn: () => api<Paged<Product>>(`/products?q=${encodeURIComponent(dq)}&limit=6`),
  });
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!q.trim()) return;
    setOpen(false); onDone?.();
    nav(`/shop?q=${encodeURIComponent(q.trim())}`);
  };
  return (
    <form ref={ref} onSubmit={submit} className="relative w-full" role="search">
      <Search className="pointer-events-none absolute start-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted" />
      <input value={q} onChange={e => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} autoFocus={autoFocus}
        placeholder="جستجوی قهوه، اسپرسوساز، تمپر…" aria-label="جستجو"
        className="input h-11 rounded-2xl border-transparent bg-crema-50 ps-10 focus:bg-white" />
      {open && dq.length >= 2 && (
        <div className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-line bg-white shadow-[var(--shadow-lift)]">
          {isFetching && !data ? <p className="p-4 text-sm text-muted">در حال جستجو…</p>
            : data?.items.length ? (
              <>
                {data.items.map(p => (
                  <Link key={p.id} to={`/product/${p.slug}`} onClick={() => { setOpen(false); setQ(''); onDone?.(); }}
                    className="flex items-center gap-3 px-3 py-2.5 hover:bg-crema-50">
                    <img src={p.images[0]} alt="" className="size-11 rounded-lg bg-crema-50 object-contain" loading="lazy" />
                    <span className="flex-1 text-sm leading-6 text-espresso-900 line-clamp-1">{p.name}</span>
                    <span className="text-xs font-semibold text-espresso-700">{p.inStock ? toman(p.finalPrice) : 'ناموجود'}</span>
                  </Link>
                ))}
                <button className="w-full border-t border-line px-4 py-3 text-start text-sm font-semibold text-crema-600 hover:bg-crema-50">
                  مشاهده همه {faNum(data.total)} نتیجه برای «{dq}»
                </button>
              </>
            ) : <p className="p-4 text-sm text-muted">نتیجه‌ای برای «{dq}» پیدا نشد.</p>}
        </div>
      )}
    </form>
  );
}

function MegaMenu({ cats }: { cats: Category[] }) {
  const roots = cats.filter(c => !c.parentId);
  return (
    <div className="group relative">
      <button className="flex h-12 items-center gap-1.5 text-sm font-semibold text-espresso-900">
        <Menu className="size-4" /> دسته‌بندی محصولات <ChevronDown className="size-4 transition group-hover:rotate-180" />
      </button>
      <div className="invisible absolute start-0 top-full z-40 w-[46rem] translate-y-2 opacity-0 transition-all group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
        <div className="card grid grid-cols-3 gap-x-6 gap-y-5 p-6">
          {roots.map(r => (
            <div key={r.id}>
              <Link to={`/category/${r.slug}`} className="text-sm font-bold text-espresso-900 hover:text-crema-600">{r.name}</Link>
              <ul className="mt-2 space-y-1.5">
                {cats.filter(c => c.parentId === r.id).map(c => (
                  <li key={c.id}><Link to={`/category/${c.slug}`} className="text-[13px] text-muted hover:text-espresso-900">{c.name}</Link></li>
                ))}
              </ul>
            </div>
          ))}
          <Link to="/guide" className="col-span-3 flex items-center justify-between rounded-2xl bg-espresso-900 px-5 py-4 text-crema-50">
            <span><b className="block text-sm">نمی‌دانید کدام دستگاه مناسب شماست؟</b><span className="text-xs text-crema-200">راهنمای انتخاب اسپرسوساز در ۳ سؤال</span></span>
            <span className="btn-accent btn-sm">شروع راهنما</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

function Header() {
  const { data: s } = useSettings();
  const { data: cats = [] } = useCategories();
  const { count, setOpen } = useCart();
  const { user, openLogin } = useAuth();
  const { compare, wishlist } = useLists();
  const [mobile, setMobile] = useState(false);
  const [mSearch, setMSearch] = useState(false);
  const loc = useLocation();
  useEffect(() => { setMobile(false); setMSearch(false); }, [loc.pathname]);
  const [annClosed, setAnnClosed] = useState(() => sessionStorage.getItem('leva.ann') === '1');

  const nav = [
    { to: '/shop', label: 'فروشگاه' },
    { to: '/guide', label: 'راهنمای انتخاب دستگاه' },
    { to: '/wholesale', label: 'خرید عمده کافه‌ها' },
    { to: '/blog', label: 'مجله قهوه' },
    { to: '/about', label: 'درباره ما' },
    { to: '/contact', label: 'تماس' },
  ];

  return (
    <>
      {s?.home.announcement && !annClosed && (
        <div className="relative bg-espresso-900 text-crema-100">
          <p className="container-x flex h-9 items-center justify-center gap-2 text-center text-xs sm:text-[13px]">
            <Truck className="size-4 text-crema-400" /> {s.home.announcement}
          </p>
          <button onClick={() => { sessionStorage.setItem('leva.ann', '1'); setAnnClosed(true); }} className="absolute end-2 top-1/2 -translate-y-1/2 p-1.5 text-crema-300 hover:text-white" aria-label="بستن اعلان"><X className="size-4" /></button>
        </div>
      )}
      <header className="sticky top-0 z-50 border-b border-line bg-white/90 backdrop-blur-md">
        <div className="container-x flex h-[4.5rem] items-center gap-3 lg:gap-6">
          <button className="btn-icon lg:hidden" onClick={() => setMobile(true)} aria-label="منو"><Menu className="size-6" /></button>
          <Logo />
          <div className="mx-auto hidden w-full max-w-xl md:block"><SearchBox /></div>
          <div className="ms-auto flex items-center gap-1 md:ms-0">
            <button className="btn-icon md:hidden" onClick={() => setMSearch(v => !v)} aria-label="جستجو"><Search className="size-5" /></button>
            {s && (
              <a href={telHref(s.contact.salesPhone)} className="hidden items-center gap-2 rounded-xl px-3 py-2 text-espresso-900 hover:bg-crema-50 xl:flex">
                <span className="grid size-9 place-items-center rounded-full bg-crema-100 text-crema-600"><Phone className="size-4" /></span>
                <span className="leading-tight"><span className="block text-[11px] text-muted">مشاوره و فروش</span><b className="text-sm tracking-wide" dir="ltr">{faNum(s.contact.salesPhone)}</b></span>
              </a>
            )}
            <Link to="/compare" className="btn-icon relative hidden sm:inline-flex" aria-label="مقایسه">
              <GitCompareArrows className="size-5" />{compare.length > 0 && <Dot n={compare.length} />}
            </Link>
            <Link to="/wishlist" className="btn-icon relative hidden sm:inline-flex" aria-label="علاقه‌مندی‌ها">
              <Heart className="size-5" />{wishlist.length > 0 && <Dot n={wishlist.length} />}
            </Link>
            {user ? (
              <Link to="/account" className="btn-icon" aria-label="حساب کاربری"><User className="size-5" /></Link>
            ) : (
              <button onClick={() => openLogin()} className="btn-ghost btn-sm hidden sm:inline-flex"><User className="size-4" /> ورود | ثبت‌نام</button>
            )}
            {!user && <button onClick={() => openLogin()} className="btn-icon sm:hidden" aria-label="ورود"><User className="size-5" /></button>}
            <button onClick={() => setOpen(true)} className="relative ms-1 inline-flex h-11 items-center gap-2 rounded-xl bg-espresso-900 px-3.5 text-crema-50 transition hover:bg-espresso-700" aria-label="سبد خرید">
              <ShoppingBag className="size-5" />
              <span className="hidden text-sm font-semibold sm:inline">سبد</span>
              {count > 0 && <span className="grid min-w-5 place-items-center rounded-full bg-crema-500 px-1 text-[11px] font-bold text-espresso-950">{faNum(count)}</span>}
            </button>
          </div>
        </div>
        {mSearch && <div className="container-x pb-3 md:hidden"><SearchBox autoFocus onDone={() => setMSearch(false)} /></div>}
        <nav className="hidden border-t border-line lg:block" aria-label="منوی اصلی">
          <div className="container-x flex items-center gap-7">
            <MegaMenu cats={cats} />
            <span className="h-5 w-px bg-line" />
            {nav.map(n => (
              <NavLink key={n.to} to={n.to} className={({ isActive }) => cx('relative flex h-12 items-center text-sm transition hover:text-espresso-900',
                isActive ? 'font-semibold text-espresso-900 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:bg-crema-500' : 'text-espresso-700')}>
                {n.label}
              </NavLink>
            ))}
            {s && (
              <div className="ms-auto flex items-center gap-1 text-muted">
                {s.contact.instagram && <a href={igHref(s.contact.instagram)} target="_blank" rel="noreferrer" className="btn-icon size-8" aria-label="اینستاگرام"><Instagram className="size-4" /></a>}
                {s.contact.whatsapp && <a href={waHref(s.contact.whatsapp)} target="_blank" rel="noreferrer" className="btn-icon size-8" aria-label="واتساپ"><MessageCircle className="size-4" /></a>}
                {s.contact.telegram && <a href={tgHref(s.contact.telegram)} target="_blank" rel="noreferrer" className="btn-icon size-8" aria-label="تلگرام"><Send className="size-4" /></a>}
              </div>
            )}
          </div>
        </nav>
      </header>

      <Drawer open={mobile} onClose={() => setMobile(false)} side="right" title={<Logo compact />}>
        <div className="p-4"><SearchBox onDone={() => setMobile(false)} /></div>
        <div className="px-2">
          {nav.map(n => <NavLink key={n.to} to={n.to} className="block rounded-xl px-3 py-3 text-[15px] font-medium text-espresso-900 hover:bg-crema-50">{n.label}</NavLink>)}
          <p className="mt-4 px-3 pb-2 text-xs font-bold text-muted">دسته‌بندی‌ها</p>
          {cats.filter(c => !c.parentId).map(r => (
            <details key={r.id} className="group rounded-xl">
              <summary className="flex cursor-pointer list-none items-center justify-between rounded-xl px-3 py-3 text-[15px] text-espresso-900 hover:bg-crema-50">
                {r.name}<ChevronDown className="size-4 text-muted transition group-open:rotate-180" />
              </summary>
              <div className="mb-2 ms-3 border-s border-line ps-3">
                <Link to={`/category/${r.slug}`} className="block py-2 text-sm text-crema-600">همه {r.name}</Link>
                {cats.filter(c => c.parentId === r.id).map(c => <Link key={c.id} to={`/category/${c.slug}`} className="block py-2 text-sm text-espresso-700">{c.name}</Link>)}
              </div>
            </details>
          ))}
          <div className="my-4 grid grid-cols-2 gap-2 px-2">
            <Link to="/compare" className="btn-outline btn-sm"><GitCompareArrows className="size-4" /> مقایسه ({faNum(compare.length)})</Link>
            <Link to="/wishlist" className="btn-outline btn-sm"><Heart className="size-4" /> علاقه‌مندی</Link>
          </div>
          {s && <a href={telHref(s.contact.salesPhone)} className="btn-primary mx-2 mb-6 flex"><Phone className="size-4" /> تماس: <span dir="ltr">{faNum(s.contact.salesPhone)}</span></a>}
        </div>
      </Drawer>
    </>
  );
}

const Dot = ({ n }: { n: number }) => (
  <span className="absolute -top-0.5 -end-0.5 grid size-[18px] place-items-center rounded-full bg-crema-500 text-[10px] font-bold text-espresso-950">{faNum(n)}</span>
);

function Footer() {
  const { data: s } = useSettings();
  const { data: cats = [] } = useCategories();
  // enamadCode is the seal IMAGE url; if it 404s we drop back to the plain licence link
  const [sealBroken, setSealBroken] = useState(false);
  const seal = s?.store.enamadCode && !sealBroken ? s.store.enamadCode : null;
  const perks = [
    { icon: Truck, t: 'ارسال همان‌روز در یزد', d: 'سایر شهرها ۲ تا ۶ روز کاری' },
    { icon: BadgeCheck, t: 'ضمانت اصالت کالا', d: 'تأمین از نمایندگی رسمی' },
    { icon: ShieldCheck, t: '۷ روز ضمانت بازگشت', d: 'طبق شرایط بازگشت کالا' },
    { icon: Headphones, t: 'مشاوره پیش از خرید', d: 'تلفن و واتساپ' },
  ];
  return (
    <footer className="mt-20 bg-espresso-950 text-crema-100">
      <div className="border-b border-white/10">
        <div className="container-x grid grid-cols-2 gap-6 py-8 lg:grid-cols-4">
          {perks.map(p => (
            <div key={p.t} className="flex items-center gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-white/5 text-crema-400"><p.icon className="size-5" /></span>
              <span><b className="block text-sm text-white">{p.t}</b><span className="text-xs text-crema-200/70">{p.d}</span></span>
            </div>
          ))}
        </div>
      </div>
      <div className="container-x grid gap-10 py-12 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
        <div>
          <Logo dark />
          <p className="mt-4 max-w-sm text-sm leading-7 text-crema-200/80">
            لوا کافی، فروشگاه تخصصی قهوه و تجهیزات اسپرسو از یزد؛ عرضه‌کننده اسپرسوسازها و دان قهوه روپل با گارانتی ۲۴ ماهه و قهوه‌های اصیل ایتالیایی.
          </p>
          {s && (
            <div className="mt-5 flex gap-2">
              {s.contact.instagram && <a href={igHref(s.contact.instagram)} target="_blank" rel="noreferrer" className="grid size-10 place-items-center rounded-xl bg-white/5 hover:bg-white/10" aria-label="اینستاگرام"><Instagram className="size-5" /></a>}
              {s.contact.whatsapp && <a href={waHref(s.contact.whatsapp)} target="_blank" rel="noreferrer" className="grid size-10 place-items-center rounded-xl bg-white/5 hover:bg-white/10" aria-label="واتساپ"><MessageCircle className="size-5" /></a>}
              {s.contact.telegram && <a href={tgHref(s.contact.telegram)} target="_blank" rel="noreferrer" className="grid size-10 place-items-center rounded-xl bg-white/5 hover:bg-white/10" aria-label="تلگرام"><Send className="size-5" /></a>}
            </div>
          )}
        </div>
        <div>
          <h3 className="mb-4 text-sm font-bold text-white">محصولات</h3>
          <ul className="space-y-2.5 text-sm text-crema-200/80">
            {cats.filter(c => !c.parentId).map(c => <li key={c.id}><Link to={`/category/${c.slug}`} className="hover:text-white">{c.name}</Link></li>)}
          </ul>
        </div>
        <div>
          <h3 className="mb-4 text-sm font-bold text-white">راهنمای خرید</h3>
          <ul className="space-y-2.5 text-sm text-crema-200/80">
            <li><Link to="/guide" className="hover:text-white">راهنمای انتخاب اسپرسوساز</Link></li>
            <li><Link to="/wholesale" className="hover:text-white">خرید عمده و همکاری با کافه‌ها</Link></li>
            <li><Link to="/policies/shipping" className="hover:text-white">شرایط ارسال</Link></li>
            <li><Link to="/policies/returns" className="hover:text-white">بازگشت کالا</Link></li>
            <li><Link to="/policies/warranty" className="hover:text-white">گارانتی و خدمات</Link></li>
            <li><Link to="/policies/privacy" className="hover:text-white">حریم خصوصی</Link></li>
            <li><Link to="/contact#faq" className="hover:text-white">سؤالات متداول</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="mb-4 text-sm font-bold text-white">ارتباط با ما</h3>
          {s && (
            <ul className="space-y-3 text-sm text-crema-200/80">
              <li className="flex gap-2.5"><Phone className="mt-0.5 size-4 shrink-0 text-crema-400" />
                <span><a href={telHref(s.contact.salesPhone)} className="font-semibold text-white" dir="ltr">{faNum(s.contact.salesPhone)}</a><span className="block text-xs">{s.contact.salesLabel}</span></span></li>
              {s.contact.supportPhone && <li className="flex gap-2.5"><Headphones className="mt-0.5 size-4 shrink-0 text-crema-400" />
                <span><a href={telHref(s.contact.supportPhone)} className="font-semibold text-white" dir="ltr">{faNum(s.contact.supportPhone)}</a><span className="block text-xs">{s.contact.supportLabel}</span></span></li>}
              <li className="flex gap-2.5"><MapPin className="mt-0.5 size-4 shrink-0 text-crema-400" /><span>{s.store.address || s.store.city}</span></li>
              {s.store.hours && <li className="flex gap-2.5"><Clock className="mt-0.5 size-4 shrink-0 text-crema-400" /><span>{s.store.hours}</span></li>}
            </ul>
          )}
          {/* Real e-Namad seal only: enamadCode holds the official image URL. Never fake the seal. */}
          {seal ? (
            <a href={s?.store.enamadUrl || undefined} target="_blank" rel="noreferrer" className="mt-5 inline-block rounded-2xl bg-white p-2">
              <img src={seal} alt="نماد اعتماد الکترونیکی" className="h-20 w-20 object-contain" onError={() => setSealBroken(true)} />
            </a>
          ) : s?.store.enamadUrl ? (
            <a href={s.store.enamadUrl} target="_blank" rel="noreferrer" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-white/5 px-3 py-2 text-xs hover:bg-white/10">
              <BadgeCheck className="size-4 text-crema-400" /> مجوزها و نماد اعتماد
            </a>
          ) : null}
        </div>
      </div>
      <div className="border-t border-white/10">
        <p className="container-x py-5 text-center text-xs text-crema-200/60">© {faNum(1405)} لوا کافی — همه حقوق محفوظ است.</p>
      </div>
    </footer>
  );
}

function FloatingWhatsApp() {
  const { data: s } = useSettings();
  if (!s?.contact.whatsapp) return null;
  return (
    <a href={waHref(s.contact.whatsapp, 'سلام، برای خرید از لوا کافی راهنمایی می‌خواستم.')} target="_blank" rel="noreferrer"
      className="fixed bottom-5 start-5 z-40 grid size-14 place-items-center rounded-full bg-[#25D366] text-white shadow-[var(--shadow-lift)] transition hover:scale-105"
      aria-label="مشاوره در واتساپ">
      <MessageCircle className="size-7" />
    </a>
  );
}

export default function Layout() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:start-2 focus:z-[100] focus:rounded-lg focus:bg-white focus:p-3">پرش به محتوا</a>
      <Header />
      <main id="main" className="flex-1"><Outlet /></main>
      <Footer />
      <CartDrawer />
      <LoginModal />
      <FloatingWhatsApp />
    </div>
  );
}
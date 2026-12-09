import { useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes } from 'react-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Package, UserRound, Heart, LogOut, ChevronDown, LogIn, Truck } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../lib/store';
import type { Order } from '../lib/types';
import { ORDER_STATUS_LABEL } from '../lib/types';
import { cx, faDate, faNum, toman } from '../lib/format';
import { Empty, Field, Spinner, useSeo, useToast } from '../components/ui';

export const statusTone = (s: Order['status']) =>
  ({ pending_payment: 'bg-amber-50 text-amber-700', failed: 'bg-red-50 text-red-700', paid: 'bg-sky-50 text-sky-700', processing: 'bg-indigo-50 text-indigo-700',
    shipped: 'bg-violet-50 text-violet-700', delivered: 'bg-emerald-50 text-emerald-700', cancelled: 'bg-zinc-100 text-zinc-600', refunded: 'bg-zinc-100 text-zinc-600' })[s];

const STEPS: Order['status'][] = ['paid', 'processing', 'shipped', 'delivered'];

function OrderCard({ o }: { o: Order }) {
  const [open, setOpen] = useState(false);
  const step = STEPS.indexOf(o.status);
  return (
    <div className="card overflow-hidden">
      <button onClick={() => setOpen(v => !v)} className="flex w-full flex-wrap items-center gap-x-6 gap-y-2 p-4 text-start sm:p-5" aria-expanded={open}>
        <span><span className="block text-xs text-muted">کد سفارش</span><b className="text-sm">{o.code}</b></span>
        <span><span className="block text-xs text-muted">تاریخ</span><span className="text-sm">{faDate(o.createdAt)}</span></span>
        <span><span className="block text-xs text-muted">مبلغ</span><span className="text-sm font-semibold">{toman(o.total)}</span></span>
        <span className={cx('badge ms-auto', statusTone(o.status))}>{ORDER_STATUS_LABEL[o.status]}</span>
        <ChevronDown className={cx('size-5 text-muted transition', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="border-t border-line p-4 sm:p-5">
          {step >= 0 && (
            <ol className="mb-5 grid grid-cols-4 gap-2 text-center text-[11px]">
              {STEPS.map((s, k) => (
                <li key={s}><div className={cx('mb-1.5 h-1.5 rounded-full', k <= step ? 'bg-crema-500' : 'bg-crema-100')} /><span className={k <= step ? 'font-semibold text-espresso-900' : 'text-muted'}>{ORDER_STATUS_LABEL[s]}</span></li>
              ))}
            </ol>
          )}
          {o.trackingCode && <p className="mb-4 flex items-center gap-2 rounded-xl bg-crema-50 p-3 text-sm"><Truck className="size-4 text-crema-600" /> کد رهگیری مرسوله: <b dir="ltr">{o.trackingCode}</b></p>}
          <ul className="space-y-3">
            {o.items.map((i, k) => (
              <li key={k} className="flex items-center gap-3 text-sm">
                <img src={i.image} alt="" className="size-12 rounded-lg bg-crema-50 object-contain" />
                <Link to={`/product/${i.slug}`} className="flex-1 hover:text-crema-600">{i.name} {i.variant && <span className="text-xs text-muted">({i.variant})</span>}</Link>
                <span className="text-xs text-muted">{faNum(i.qty)} × {faNum(i.price)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 grid gap-1 border-t border-line pt-3 text-xs text-muted sm:grid-cols-2">
            <p>گیرنده: {o.customer.name} — <span dir="ltr">{faNum(o.customer.phone)}</span></p>
            <p>نشانی: {o.address.province}، {o.address.city}، {o.address.line}</p>
          </div>
          {o.status === 'pending_payment' || o.status === 'failed' ? <Link to={`/payment/${o.code}`} className="btn-primary btn-sm mt-4">پرداخت سفارش</Link> : null}
        </div>
      )}
    </div>
  );
}

function Orders() {
  const { data, isLoading } = useQuery({ queryKey: ['me', 'orders'], queryFn: () => api<Order[]>('/me/orders') });
  if (isLoading) return <div className="space-y-3">{[1, 2].map(i => <div key={i} className="skeleton h-20" />)}</div>;
  if (!data?.length) return <Empty icon={<Package className="size-7" />} title="هنوز سفارشی ثبت نکرده‌اید" action={<Link to="/shop" className="btn-primary">شروع خرید</Link>} />;
  return <div className="space-y-3">{data.map(o => <OrderCard key={o.id} o={o} />)}</div>;
}

function Profile() {
  const { user, refresh } = useAuth();
  const toast = useToast();
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  useEffect(() => { setName(user?.name || ''); setEmail(user?.email || ''); }, [user]);
  const save = useMutation({
    mutationFn: () => api('/me', { method: 'PUT', body: { name, email } }),
    onSuccess: () => { toast('اطلاعات ذخیره شد.'); refresh(); },
    onError: (e: Error) => toast(e.message, 'error'),
  });
  const addr = user?.addresses?.[0];
  return (
    <div className="space-y-5">
      <form className="card grid gap-4 p-5 sm:grid-cols-2" onSubmit={e => { e.preventDefault(); save.mutate(); }}>
        <Field label="نام و نام خانوادگی"><input className="input" value={name} onChange={e => setName(e.target.value)} /></Field>
        <Field label="شماره موبایل" hint="شماره موبایل شناسه ورود شماست و قابل تغییر نیست."><input className="input text-left" dir="ltr" value={user?.phone || ''} disabled /></Field>
        <Field label="ایمیل (اختیاری)"><input className="input text-left" dir="ltr" type="email" value={email} onChange={e => setEmail(e.target.value)} /></Field>
        <div className="flex items-end"><button className="btn-primary" disabled={save.isPending}>{save.isPending ? <Spinner /> : 'ذخیره تغییرات'}</button></div>
      </form>
      <div className="card p-5">
        <h3 className="mb-2 font-bold text-espresso-900">نشانی ذخیره‌شده</h3>
        <p className="text-sm leading-7 text-muted">{addr ? `${addr.province}، ${addr.city}، ${addr.line}${addr.postalCode ? ` — کدپستی ${faNum(addr.postalCode)}` : ''}` : 'نشانی شما پس از اولین سفارش ذخیره می‌شود.'}</p>
      </div>
    </div>
  );
}

export default function Account() {
  const { user, ready, logout, openLogin } = useAuth();
  useSeo('حساب کاربری');
  if (!ready) return <div className="grid min-h-[40vh] place-items-center"><Spinner className="size-8 text-crema-500" /></div>;
  if (!user) return (
    <div className="container-x py-16"><div className="card mx-auto max-w-md p-8 text-center">
      <LogIn className="mx-auto size-10 text-crema-500" /><h1 className="mt-4 text-xl font-bold">ورود به حساب کاربری</h1>
      <button className="btn-primary mt-6 w-full" onClick={() => openLogin()}>ورود با شماره موبایل</button></div></div>
  );
  const links = [
    { to: '/account', end: true, icon: Package, label: 'سفارش‌های من' },
    { to: '/account/profile', icon: UserRound, label: 'اطلاعات حساب' },
    { to: '/wishlist', icon: Heart, label: 'علاقه‌مندی‌ها' },
  ];
  return (
    <div className="container-x pt-8">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[16rem_1fr]">
        <aside className="card h-fit min-w-0 p-3">
          <div className="mb-2 flex items-center gap-3 border-b border-line p-3">
            <span className="grid size-11 place-items-center rounded-full bg-crema-100 font-bold text-crema-600">{(user.name || 'ل').slice(0, 1)}</span>
            <span><b className="block text-sm">{user.name || 'کاربر لوا کافی'}</b><span className="text-xs text-muted" dir="ltr">{faNum(user.phone || '')}</span></span>
          </div>
          <nav className="flex gap-1 overflow-x-auto lg:flex-col">
            {links.map(l => (
              <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => cx('flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm', isActive ? 'bg-crema-100 font-semibold text-espresso-900' : 'text-espresso-700 hover:bg-crema-50')}>
                <l.icon className="size-4" />{l.label}
              </NavLink>
            ))}
            <button onClick={logout} className="flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-red-600 hover:bg-red-50"><LogOut className="size-4" /> خروج</button>
          </nav>
        </aside>
        <div className="min-w-0">
          <Routes>
            <Route index element={<><h1 className="mb-4 text-xl font-black">سفارش‌های من</h1><Orders /></>} />
            <Route path="orders" element={<><h1 className="mb-4 text-xl font-black">سفارش‌های من</h1><Orders /></>} />
            <Route path="profile" element={<><h1 className="mb-4 text-xl font-black">اطلاعات حساب</h1><Profile /></>} />
          </Routes>
        </div>
      </div>
    </div>
  );
}

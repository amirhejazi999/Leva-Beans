import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Truck, Zap, Tag, ShieldCheck, LogIn, AlertTriangle, Clock } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth, useCart, useSettings } from '../lib/store';
import type { CartQuote, Order } from '../lib/types';
import { cx, faNum, toEnDigits, toman } from '../lib/format';
import { Field, Spinner, useSeo, useToast } from '../components/ui';

const PROVINCES = ['یزد', 'تهران', 'اصفهان', 'فارس', 'خراسان رضوی', 'کرمان', 'آذربایجان شرقی', 'آذربایجان غربی', 'اردبیل', 'البرز', 'ایلام', 'بوشهر', 'چهارمحال و بختیاری', 'خراسان جنوبی', 'خراسان شمالی', 'خوزستان', 'زنجان', 'سمنان', 'سیستان و بلوچستان', 'قزوین', 'قم', 'کردستان', 'کرمانشاه', 'کهگیلویه و بویراحمد', 'گلستان', 'گیلان', 'لرستان', 'مازندران', 'مرکزی', 'هرمزگان', 'همدان'];

// Must match UNPAID_TIMEOUT_MIN in the server .env
const RESERVE_MINUTES = 30;

export default function Checkout() {
  useSeo('تکمیل سفارش');
  const { user, ready, openLogin } = useAuth();
  const { items, clear } = useCart();
  const { data: s } = useSettings();
  const nav = useNavigate();
  const toast = useToast();
  const saved = user?.addresses?.[0];

  const [form, setForm] = useState({ name: '', phone: '', province: 'یزد', city: 'یزد', line: '', postalCode: '', notes: '' });
  const [method, setMethod] = useState<'yazd_express' | 'post'>('yazd_express');
  const [couponInput, setCouponInput] = useState('');
  const [coupon, setCoupon] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!user) return;
    setForm(f => ({ ...f, name: f.name || user.name, phone: f.phone || user.phone || '', ...(saved && !f.line ? { province: saved.province, city: saved.city, line: saved.line, postalCode: saved.postalCode || '' } : {}) }));
  }, [user, saved]);

  const isYazd = /یزد/.test(form.city);
  useEffect(() => { if (!isYazd && method === 'yazd_express') setMethod('post'); }, [isYazd, method]);

  const quote = useQuery({
    queryKey: ['quote', items, coupon, method], enabled: items.length > 0,
    queryFn: () => api<CartQuote>('/cart/quote', { body: { items, coupon, shippingMethod: method } }),
  });
  const q = quote.data;

  const place = useMutation({
    mutationFn: async () => {
      const order = await api<Order>('/orders', {
        body: { items, coupon, shippingMethod: method, notes: form.notes, customer: { name: form.name, phone: form.phone },
          address: { province: form.province, city: form.city, line: form.line, postalCode: toEnDigits(form.postalCode) } },
      });
      // remember address for next time
      api('/me', { method: 'PUT', body: { name: form.name, addresses: [{ province: form.province, city: form.city, line: form.line, postalCode: toEnDigits(form.postalCode) }] } }).catch(() => {});
      return order;
    },
    onSuccess: o => { clear(); nav(`/payment/${o.code}`); },
    onError: (e: Error) => toast(e.message, 'error'),
  });

  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.name.trim()) e.name = 'نام را وارد کنید.';
    if (!/^09\d{9}$/.test(toEnDigits(form.phone).replace(/\D/g, ''))) e.phone = 'شماره موبایل معتبر نیست.';
    if (!form.city.trim()) e.city = 'شهر را وارد کنید.';
    if (form.line.trim().length < 10) e.line = 'نشانی کامل (خیابان، کوچه، پلاک، واحد) را وارد کنید.';
    if (!form.postalCode.trim()) e.postalCode = 'کد پستی را وارد کنید.';
    else if (!/^\d{10}$/.test(toEnDigits(form.postalCode))) e.postalCode = 'کد پستی ۱۰ رقمی است.';
    setErrors(e);
    return !Object.keys(e).length;
  };

  if (!items.length) return <div className="container-x py-16 text-center"><p className="text-muted">سبد خرید خالی است.</p><Link to="/shop" className="btn-primary mt-4">فروشگاه</Link></div>;
  if (ready && !user) return (
    <div className="container-x py-16">
      <div className="card mx-auto max-w-md p-8 text-center">
        <LogIn className="mx-auto size-10 text-crema-500" />
        <h1 className="mt-4 text-xl font-bold text-espresso-900">برای ثبت سفارش وارد شوید</h1>
        <p className="mt-2 text-sm leading-7 text-muted">فقط با شماره موبایل و کد پیامکی؛ سفارش و کد رهگیری در حساب شما ذخیره می‌شود.</p>
        <button className="btn-primary mt-6 w-full" onClick={() => openLogin()}>ورود با شماره موبایل</button>
      </div>
    </div>
  );

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm(f => ({ ...f, [k]: e.target.value }));

  return (
    <div className="container-x pt-8">
      <h1 className="mb-6 text-2xl font-black text-espresso-900">تکمیل سفارش</h1>
      <form className="grid gap-6 lg:grid-cols-[1fr_24rem]" onSubmit={e => { e.preventDefault(); if (validate()) place.mutate(); }}>
        <div className="space-y-6">
          <section className="card p-5 sm:p-6">
            <h2 className="mb-4 font-bold text-espresso-900">۱. اطلاعات گیرنده</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="نام و نام خانوادگی" error={errors.name}><input className="input" value={form.name} onChange={set('name')} autoComplete="name" /></Field>
              <Field label="موبایل گیرنده" error={errors.phone}><input className="input text-left" dir="ltr" inputMode="tel" value={form.phone} onChange={set('phone')} autoComplete="tel" /></Field>
              <Field label="استان"><select className="input" value={form.province} onChange={e => setForm(f => ({ ...f, province: e.target.value, city: e.target.value === 'یزد' ? 'یزد' : f.city === 'یزد' ? '' : f.city }))}>{PROVINCES.map(p => <option key={p}>{p}</option>)}</select></Field>
              <Field label="شهر" error={errors.city}><input className="input" value={form.city} onChange={set('city')} autoComplete="address-level2" /></Field>
              <Field label="نشانی کامل" error={errors.line} className="sm:col-span-2"><textarea className="input" rows={2} value={form.line} onChange={set('line')} autoComplete="street-address" placeholder="خیابان، کوچه، پلاک، واحد" /></Field>
              <Field label="کد پستی" error={errors.postalCode}><input className="input text-left" dir="ltr" inputMode="numeric" maxLength={10} value={form.postalCode} onChange={set('postalCode')} autoComplete="postal-code" /></Field>
              <Field label="توضیحات سفارش (اختیاری)"><input className="input" value={form.notes} onChange={set('notes')} placeholder="مثلاً: قهوه آسیاب‌شده برای موکاپات" /></Field>
            </div>
          </section>

          <section className="card p-5 sm:p-6">
            <h2 className="mb-4 font-bold text-espresso-900">۲. روش ارسال</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                { v: 'yazd_express' as const, icon: Zap, t: 'ارسال فوری با پیک (یزد)', d: `همان روز برای سفارش‌های تا ساعت ${faNum(s?.shipping.yazdCutoffHour ?? 14)}`, fee: s?.shipping.yazdExpressFee, disabled: !isYazd },
                { v: 'post' as const, icon: Truck, t: 'پست پیشتاز / تیپاکس', d: `تحویل ${s?.shipping.otherDays ?? ''}`, fee: s?.shipping.postFee, disabled: false },
              ].map(o => (
                <label key={o.v} className={cx('flex cursor-pointer gap-3 rounded-2xl border-2 p-4 transition', method === o.v ? 'border-espresso-900 bg-crema-50' : 'border-line', o.disabled && 'cursor-not-allowed opacity-50')}>
                  <input type="radio" name="method" className="mt-1 accent-espresso-900" checked={method === o.v} disabled={o.disabled} onChange={() => setMethod(o.v)} />
                  <span className="flex-1"><b className="flex items-center gap-1.5 text-sm text-espresso-900"><o.icon className="size-4 text-crema-600" />{o.t}</b>
                    <span className="mt-1 block text-xs text-muted">{o.disabled ? 'فقط برای شهر یزد' : o.d}</span>
                    <span className="mt-1.5 block text-xs font-semibold">{q?.freeShipping ? 'رایگان' : toman(o.fee)}</span></span>
                </label>
              ))}
            </div>
          </section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-36 lg:self-start">
          <div className="card p-5">
            <h2 className="mb-3 font-bold text-espresso-900">خلاصه سفارش</h2>
            <ul className="max-h-64 space-y-3 overflow-y-auto">
              {(q?.lines ?? []).map(l => (
                <li key={`${l.productId}${l.variant}${l.color}`} className="flex items-center gap-3 text-sm">
                  <img src={l.image} alt="" className="size-12 rounded-lg bg-crema-50 object-contain" />
                  <span className="flex-1 leading-6"><span className="line-clamp-1">{l.name}</span><span className="text-xs text-muted">{faNum(l.qty)} عدد {l.variant && `· ${l.variant}`}</span></span>
                  <span className="text-xs font-semibold">{faNum(l.lineTotal)}</span>
                </li>
              ))}
            </ul>
            {q?.problems.length ? (
              <div className="mt-3 flex gap-2 rounded-xl bg-red-50 p-3 text-xs leading-6 text-red-700"><AlertTriangle className="size-4 shrink-0" />{q.problems.join(' ')} <Link to="/cart" className="font-bold underline">ویرایش سبد</Link></div>
            ) : null}

            <div className="mt-4 flex gap-2">
              <div className="relative flex-1"><Tag className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                <input className="input h-10 ps-9 uppercase" dir="ltr" placeholder="کد تخفیف" value={couponInput} onChange={e => setCouponInput(e.target.value)} /></div>
              <button type="button" className="btn-outline btn-sm h-10" onClick={() => setCoupon(couponInput.trim())}>اعمال</button>
            </div>
            {coupon && q?.couponError && <p className="mt-1.5 text-xs text-red-600">{q.couponError}</p>}
            {q?.coupon && <p className="mt-1.5 text-xs text-emerald-700">کد «{q.coupon}» اعمال شد. <button type="button" className="underline" onClick={() => { setCoupon(''); setCouponInput(''); }}>حذف</button></p>}

            <dl className="mt-4 space-y-2.5 border-t border-line pt-4 text-sm">
              <div className="flex justify-between"><dt className="text-muted">جمع کالاها</dt><dd>{toman(q?.subtotal)}</dd></div>
              {!!q?.discount && <div className="flex justify-between text-emerald-700"><dt>تخفیف</dt><dd>−{toman(q.discount)}</dd></div>}
              <div className="flex justify-between"><dt className="text-muted">ارسال</dt><dd>{q ? (q.shipping ? toman(q.shipping) : 'رایگان') : '…'}</dd></div>
              <div className="flex justify-between border-t border-line pt-3 text-base"><dt className="font-bold">مبلغ قابل پرداخت</dt><dd className="font-black">{toman(q?.total)}</dd></div>
            </dl>
            <button className="btn-primary mt-5 h-12 w-full text-[15px]" disabled={place.isPending || !q || !!q.problems.length}>{place.isPending ? <Spinner /> : 'ثبت سفارش و پرداخت'}</button>
            <p className="mt-3 flex gap-2 rounded-xl bg-crema-50 p-3 text-[11px] leading-6 text-espresso-700">
              <Clock className="mt-0.5 size-4 shrink-0 text-crema-600" />
              <span>موجودی کالاها به مدت {faNum(RESERVE_MINUTES)} دقیقه برای شما رزرو می‌شود. اگر پرداخت را در این مدت کامل نکنید، سفارش خودکار لغو و موجودی آزاد می‌شود.</span>
            </p>
            <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted"><ShieldCheck className="size-4 text-emerald-600" /> پرداخت از طریق درگاه امن بانکی</p>
          </div>
        </aside>
      </form>
    </div>
  );
}
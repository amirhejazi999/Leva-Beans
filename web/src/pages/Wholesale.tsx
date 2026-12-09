import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Store, Coffee, Settings2, Truck, Percent, Wrench } from 'lucide-react';
import { api } from '../lib/api';
import { cx } from '../lib/format';
import { Field, Spinner, useSeo, useToast } from '../components/ui';
import { InquiryDone } from './Contact';

const NEEDS = [
  { v: 'machine', l: 'اسپرسوساز نیمه‌صنعتی' },
  { v: 'grinder', l: 'آسیاب حرفه‌ای' },
  { v: 'beans', l: 'دان قهوه ماهانه' },
  { v: 'powders', l: 'پودرهای نوشیدنی' },
  { v: 'tools', l: 'ابزار باریستا' },
  { v: 'training', l: 'آموزش باریستا' },
];

export default function Wholesale() {
  useSeo('خرید عمده قهوه و همکاری با کافه‌ها', 'پکیج راه‌اندازی کافه، تأمین ماهانه دان قهوه عمده در یزد و سراسر ایران با قیمت همکاری.');
  const toast = useToast();
  const [f, setF] = useState({ name: '', phone: '', business: '', city: '', message: '', monthlyKg: '' });
  const [needs, setNeeds] = useState<string[]>(['beans']);
  const send = useMutation({
    mutationFn: () => api('/inquiries', { body: { type: 'wholesale', name: f.name, phone: f.phone, business: f.business, city: f.city, message: f.message, meta: { needs, monthlyKg: f.monthlyKg } } }),
    onError: (e: Error) => toast(e.message, 'error'),
  });

  return (
    <div className="container-x pt-8">
      <header className="relative overflow-hidden rounded-[2rem] bg-espresso-950 px-6 py-12 text-crema-50 sm:px-12">
        <div className="pointer-events-none absolute -end-20 -top-20 size-80 rounded-full bg-crema-500/25 blur-3xl" />
        <Store className="relative size-10 text-crema-400" />
        <h1 className="relative mt-4 max-w-2xl text-3xl leading-[1.5] font-black text-white sm:text-4xl">خرید عمده و همکاری با کافه‌ها</h1>
        <p className="relative mt-3 max-w-2xl text-sm leading-8 text-crema-200">از راه‌اندازی کافه تا تأمین ماهانه قهوه؛ دستگاه، آسیاب، دان قهوه و پودرهای نوشیدنی را یکجا و با قیمت همکاری از لوا کافی تأمین کنید.</p>
      </header>

      <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { icon: Settings2, t: 'پکیج راه‌اندازی کافه', d: 'اسپرسوساز نیمه‌صنعتی + آسیاب + ابزار باریستا + قهوه ماه اول' },
          { icon: Coffee, t: 'تأمین ماهانه دان قهوه', d: 'ترکیب ثابت، برشت تازه و ارسال منظم' },
          { icon: Percent, t: 'قیمت پلکانی', d: 'تخفیف بر اساس حجم خرید ماهانه' },
          { icon: Wrench, t: 'نصب و آموزش', d: 'راه‌اندازی دستگاه و آموزش اولیه باریستا' },
        ].map(x => <div key={x.t} className="card p-5"><x.icon className="size-7 text-crema-600" /><b className="mt-3 block text-espresso-900">{x.t}</b><p className="mt-1 text-sm leading-7 text-muted">{x.d}</p></div>)}
      </section>

      <section className="mt-10 grid gap-6 lg:grid-cols-[1fr_1.3fr]">
        <div className="space-y-4 text-sm leading-8 text-espresso-700">
          <h2 className="section-title">پیش‌فاکتور اختصاصی بگیرید</h2>
          <p>فرم را پر کنید تا کارشناس فروش سازمانی ظرف یک روز کاری با شما تماس بگیرد و پیش‌فاکتور متناسب با نیاز کسب‌وکارتان را ارسال کند.</p>
          <p className="flex items-center gap-2"><Truck className="size-5 text-crema-600" /> ارسال به سراسر ایران؛ تحویل فوری در یزد.</p>
        </div>
        <div className="card p-5 sm:p-6">
          {send.isSuccess ? <InquiryDone text="درخواست شما ثبت شد. کارشناس فروش سازمانی به‌زودی با شما تماس می‌گیرد." /> : (
            <form className="grid gap-4 sm:grid-cols-2" onSubmit={e => { e.preventDefault(); send.mutate(); }}>
              <Field label="نام و نام خانوادگی"><input className="input" required value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></Field>
              <Field label="شماره موبایل"><input className="input text-left" dir="ltr" inputMode="tel" required value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} /></Field>
              <Field label="نام کافه یا کسب‌وکار"><input className="input" value={f.business} onChange={e => setF({ ...f, business: e.target.value })} /></Field>
              <Field label="شهر"><input className="input" value={f.city} onChange={e => setF({ ...f, city: e.target.value })} /></Field>
              <div className="sm:col-span-2">
                <span className="label">به چه چیزهایی نیاز دارید؟</span>
                <div className="flex flex-wrap gap-2">
                  {NEEDS.map(n => <button type="button" key={n.v} onClick={() => setNeeds(x => x.includes(n.v) ? x.filter(y => y !== n.v) : [...x, n.v])} className={cx('chip', needs.includes(n.v) && 'chip-active')} aria-pressed={needs.includes(n.v)}>{n.l}</button>)}
                </div>
              </div>
              <Field label="مصرف ماهانه قهوه (کیلوگرم، تقریبی)"><input className="input" inputMode="numeric" value={f.monthlyKg} onChange={e => setF({ ...f, monthlyKg: e.target.value })} placeholder="مثلاً ۱۰" /></Field>
              <Field label="توضیحات" className="sm:col-span-2"><textarea className="input" rows={3} value={f.message} onChange={e => setF({ ...f, message: e.target.value })} placeholder="مثلاً: کافه ۴۰ متری، شروع فعالیت از ماه آینده" /></Field>
              <button className="btn-primary sm:col-span-2" disabled={send.isPending}>{send.isPending ? <Spinner /> : 'ارسال درخواست پیش‌فاکتور'}</button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}

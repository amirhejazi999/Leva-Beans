import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Phone, Headphones, MapPin, Clock, MessageCircle, Instagram, Send, CheckCircle2, ChevronDown, Mail } from 'lucide-react';
import { api } from '../lib/api';
import { useSettings } from '../lib/store';
import { faNum, igHref, telHref, tgHref, waHref } from '../lib/format';
import { Field, Spinner, useSeo, useToast } from '../components/ui';

export function InquiryDone({ text }: { text: string }) {
  return <div className="flex flex-col items-center py-10 text-center"><CheckCircle2 className="size-12 text-emerald-600" /><p className="mt-3 max-w-sm text-sm leading-7 text-espresso-800">{text}</p></div>;
}

export default function Contact() {
  useSeo('تماس با لوا کافی', 'شماره تماس فروش و پشتیبانی، واتساپ، اینستاگرام و فرم ارسال پیام لوا کافی در یزد.');
  const { data: s } = useSettings();
  const toast = useToast();
  const [f, setF] = useState({ name: '', phone: '', message: '' });
  const send = useMutation({
    mutationFn: () => api('/inquiries', { body: { type: 'contact', ...f } }),
    onError: (e: Error) => toast(e.message, 'error'),
  });

  return (
    <div className="container-x pt-8">
      <h1 className="text-3xl font-black text-espresso-900">تماس با ما</h1>
      <p className="mt-2 text-sm text-muted">برای مشاوره خرید، پیگیری سفارش و خدمات پس از فروش در کنار شما هستیم.</p>
      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <div className="space-y-4">
          {s && (
            <>
              <a href={telHref(s.contact.salesPhone)} className="card flex items-center gap-4 p-5 transition hover:border-crema-400">
                <span className="grid size-12 place-items-center rounded-2xl bg-crema-100 text-crema-600"><Phone className="size-5" /></span>
                <span><span className="block text-xs text-muted">{s.contact.salesLabel}</span><b className="text-lg" dir="ltr">{faNum(s.contact.salesPhone)}</b></span>
              </a>
              {s.contact.supportPhone && (
                <a href={telHref(s.contact.supportPhone)} className="card flex items-center gap-4 p-5 transition hover:border-crema-400">
                  <span className="grid size-12 place-items-center rounded-2xl bg-crema-100 text-crema-600"><Headphones className="size-5" /></span>
                  <span><span className="block text-xs text-muted">{s.contact.supportLabel}</span><b className="text-lg" dir="ltr">{faNum(s.contact.supportPhone)}</b></span>
                </a>
              )}
              <div className="card space-y-3 p-5 text-sm">
                <p className="flex gap-3"><MapPin className="size-5 shrink-0 text-crema-600" />{s.store.address || `${s.store.city} — نشانی دقیق به‌زودی`}</p>
                {s.store.hours && <p className="flex gap-3"><Clock className="size-5 shrink-0 text-crema-600" />{s.store.hours}</p>}
                {s.contact.email && <p className="flex gap-3"><Mail className="size-5 shrink-0 text-crema-600" /><a href={`mailto:${s.contact.email}`} dir="ltr">{s.contact.email}</a></p>}
                {s.store.mapUrl && <a href={s.store.mapUrl} target="_blank" rel="noreferrer" className="btn-outline btn-sm">مسیریابی روی نقشه</a>}
                <div className="flex flex-wrap gap-2 border-t border-line pt-3">
                  {s.contact.whatsapp && <a href={waHref(s.contact.whatsapp)} target="_blank" rel="noreferrer" className="btn btn-sm bg-[#25D366] text-white"><MessageCircle className="size-4" /> واتساپ</a>}
                  {s.contact.instagram && <a href={igHref(s.contact.instagram)} target="_blank" rel="noreferrer" className="btn-outline btn-sm"><Instagram className="size-4" /> اینستاگرام</a>}
                  {s.contact.telegram && <a href={tgHref(s.contact.telegram)} target="_blank" rel="noreferrer" className="btn-outline btn-sm"><Send className="size-4" /> تلگرام</a>}
                </div>
              </div>
            </>
          )}
        </div>
        <div className="card p-5 sm:p-6">
          <h2 className="mb-4 font-bold text-espresso-900">ارسال پیام</h2>
          {send.isSuccess ? <InquiryDone text="پیام شما رسید. همکاران ما در ساعات کاری با شما تماس می‌گیرند." /> : (
            <form className="grid gap-4 sm:grid-cols-2" onSubmit={e => { e.preventDefault(); send.mutate(); }}>
              <Field label="نام"><input className="input" required value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></Field>
              <Field label="شماره موبایل"><input className="input text-left" dir="ltr" required inputMode="tel" value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} /></Field>
              <Field label="پیام" className="sm:col-span-2"><textarea className="input" rows={5} required value={f.message} onChange={e => setF({ ...f, message: e.target.value })} /></Field>
              <button className="btn-primary sm:col-span-2" disabled={send.isPending}>{send.isPending ? <Spinner /> : 'ارسال پیام'}</button>
            </form>
          )}
        </div>
      </div>

      {!!s?.faq.length && (
        <section id="faq" className="mt-14 scroll-mt-36">
          <h2 className="section-title mb-5">سؤالات متداول</h2>
          <div className="space-y-2">
            {s.faq.map(x => (
              <details key={x.q} className="group card overflow-hidden">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 font-semibold text-espresso-900">{x.q}<ChevronDown className="size-5 shrink-0 text-muted transition group-open:rotate-180" /></summary>
                <p className="px-5 pb-5 text-sm leading-7 text-espresso-700">{x.a}</p>
              </details>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

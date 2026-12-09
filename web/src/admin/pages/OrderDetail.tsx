import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, MapPin, MessageCircle, Phone, Printer, Save, Truck, User as UserIcon, CreditCard } from 'lucide-react';
import { api } from '../../lib/api';
import type { Order, OrderStatus } from '../../lib/types';
import { ORDER_STATUS_LABEL } from '../../lib/types';
import { faDate, faNum, telHref, toman, waHref } from '../../lib/format';
import { Field, Spinner, useSeo, useToast } from '../../components/ui';
import { PageHeader, Section, StatusBadge, phoneToIntl } from '../components/kit';

const FLOW: OrderStatus[] = ['pending_payment', 'paid', 'processing', 'shipped', 'delivered'];

export default function OrderDetail() {
  const { id } = useParams();
  const qc = useQueryClient();
  const toast = useToast();
  const { data: o, isLoading, error } = useQuery({ queryKey: ['admin', 'order', id], queryFn: () => api<Order>(`/admin/orders/${id}`) });
  useSeo(o ? `سفارش ${o.code}` : 'سفارش');
  const [status, setStatus] = useState<OrderStatus>('paid');
  const [tracking, setTracking] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (o) { setStatus(o.status); setTracking(o.trackingCode); setNote(o.adminNote); } }, [o]);

  if (isLoading) return <div className="space-y-4"><div className="skeleton h-8 w-56" /><div className="skeleton h-96 rounded-[var(--radius-card)]" /></div>;
  if (error || !o) return <div className="card p-8 text-center text-sm text-muted">{(error as Error)?.message || 'سفارش پیدا نشد.'}</div>;

  const save = async (patch?: Partial<{ status: OrderStatus }>) => {
    setBusy(true);
    try {
      await api(`/admin/orders/${o.id}`, { method: 'PATCH', body: { status: patch?.status ?? status, trackingCode: tracking, adminNote: note } });
      qc.invalidateQueries({ queryKey: ['admin'] });
      toast('سفارش به‌روزرسانی شد.');
    } catch (e) { toast((e as Error).message, 'error'); } finally { setBusy(false); }
  };

  const flowIdx = FLOW.indexOf(o.status);
  const next = flowIdx >= 1 && flowIdx < FLOW.length - 1 ? FLOW[flowIdx + 1] : null;

  return (
    <div>
      <PageHeader
        back={<Link to="/admin/orders" className="mb-1 inline-flex items-center gap-1 text-xs text-muted hover:text-crema-600"><ArrowRight className="size-3.5" /> سفارش‌ها</Link>}
        title={<span className="flex flex-wrap items-center gap-3"><span dir="ltr" className="font-mono">{o.code}</span><StatusBadge status={o.status} />{o.isDemo && <span className="badge bg-stone-100 text-stone-500">نمونه</span>}</span>}
        subtitle={`ثبت: ${faDate(o.createdAt, true)} · آخرین تغییر: ${faDate(o.updatedAt, true)}`}
        actions={<>
          {next && <button className="btn-accent" disabled={busy} onClick={() => { setStatus(next); save({ status: next }); }}>تغییر به «{ORDER_STATUS_LABEL[next]}»</button>}
          <button className="btn-outline" onClick={() => window.print()}><Printer className="size-4" /> چاپ فاکتور</button>
        </>} />

      {/* progress */}
      {flowIdx >= 0 && (
        <div className="card mb-5 p-5 print:hidden">
          <ol className="flex items-center">
            {FLOW.map((s, i) => (
              <li key={s} className="flex flex-1 items-center last:flex-none">
                <div className="flex flex-col items-center gap-1.5">
                  <span className={`grid size-8 place-items-center rounded-full text-xs font-bold ${i <= flowIdx ? 'bg-espresso-900 text-crema-50' : 'bg-crema-100 text-muted'}`}>{faNum(i + 1)}</span>
                  <span className={`max-w-16 text-center text-[11px] leading-4 sm:max-w-none sm:whitespace-nowrap ${i <= flowIdx ? 'font-semibold text-espresso-900' : 'text-muted'}`}>{ORDER_STATUS_LABEL[s]}</span>
                </div>
                {i < FLOW.length - 1 && <div className={`mx-2 mb-5 h-0.5 flex-1 ${i < flowIdx ? 'bg-espresso-900' : 'bg-crema-100'}`} />}
              </li>
            ))}
          </ol>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_22rem] print:block">
        <div className="space-y-5">
          {/* invoice (also the print view) */}
          <section className="card overflow-hidden print:border-0 print:shadow-none">
            <div className="hidden items-start justify-between border-b border-line p-6 print:flex">
              <div>
                <div className="text-xl font-extrabold">لوا کافی</div>
                <div className="text-xs text-muted">levabeans.ir</div>
              </div>
              <div className="text-left text-sm">
                <div>فاکتور فروش</div>
                <div className="font-mono" dir="ltr">{o.code}</div>
                <div className="text-xs text-muted">{faDate(o.createdAt)}</div>
              </div>
            </div>
            <div className="hidden gap-6 border-b border-line p-6 text-sm print:grid print:grid-cols-2">
              <div><b>خریدار:</b> {o.customer.name} — <span dir="ltr">{o.customer.phone}</span></div>
              <div><b>نشانی:</b> {o.address.province}، {o.address.city}، {o.address.line} {o.address.postalCode && `— کدپستی ${o.address.postalCode}`}</div>
            </div>
            <div className="border-b border-line px-5 py-4 print:hidden"><h2 className="font-bold text-espresso-900">اقلام سفارش</h2></div>
            <div className="divide-y divide-line">
              {o.items.map((it, i) => (
                <div key={i} className="flex items-center gap-4 px-5 py-3">
                  <img src={it.image} alt="" className="size-14 shrink-0 rounded-xl border border-line bg-crema-50 object-contain print:hidden" />
                  <div className="min-w-0 flex-1">
                    <a href={`/product/${it.slug}`} target="_blank" rel="noreferrer" className="line-clamp-1 text-sm font-semibold text-espresso-900 hover:text-crema-600">{it.name}</a>
                    <div className="mt-0.5 text-xs text-muted">{[it.variant, it.color].filter(Boolean).join(' · ') || '—'}</div>
                  </div>
                  <div className="text-left text-sm">
                    <div className="text-muted">{faNum(it.qty)} × {toman(it.price)}</div>
                    <div className="font-semibold text-espresso-900">{toman(it.price * it.qty)}</div>
                  </div>
                </div>
              ))}
            </div>
            <dl className="space-y-2 border-t border-line bg-crema-50/50 px-5 py-4 text-sm print:bg-white">
              <div className="flex justify-between"><dt className="text-muted">جمع اقلام</dt><dd>{toman(o.subtotal)}</dd></div>
              {o.discount > 0 && <div className="flex justify-between text-red-600"><dt>تخفیف {o.coupon && <span className="font-mono" dir="ltr">({o.coupon})</span>}</dt><dd>− {toman(o.discount)}</dd></div>}
              <div className="flex justify-between"><dt className="text-muted">هزینه ارسال ({o.shippingMethod === 'yazd_express' ? 'پیک یزد' : 'پست'})</dt><dd>{o.shipping ? toman(o.shipping) : 'رایگان'}</dd></div>
              <div className="flex justify-between border-t border-line pt-2 text-base font-extrabold text-espresso-900"><dt>مبلغ کل</dt><dd>{toman(o.total)}</dd></div>
            </dl>
          </section>

          {o.notes && (
            <Section title="یادداشت مشتری" className="print:hidden"><p className="whitespace-pre-line text-sm leading-7 text-espresso-800">{o.notes}</p></Section>
          )}
        </div>

        <div className="space-y-5 print:hidden">
          <Section title="مدیریت سفارش">
            <div className="space-y-4">
              <Field label="وضعیت">
                <select className="input" value={status} onChange={e => setStatus(e.target.value as OrderStatus)}>
                  {(Object.keys(ORDER_STATUS_LABEL) as OrderStatus[]).map(s => <option key={s} value={s}>{ORDER_STATUS_LABEL[s]}</option>)}
                </select>
              </Field>
              <Field label="کد رهگیری مرسوله" hint="در حساب کاربری مشتری نمایش داده می‌شود.">
                <input className="input" dir="ltr" value={tracking} onChange={e => setTracking(e.target.value)} />
              </Field>
              <Field label="یادداشت داخلی" hint="فقط برای مدیران قابل مشاهده است.">
                <textarea className="input" rows={3} value={note} onChange={e => setNote(e.target.value)} />
              </Field>
              <button className="btn-primary w-full" disabled={busy} onClick={() => save()}>{busy ? <Spinner className="size-4" /> : <Save className="size-4" />} ذخیره</button>
            </div>
          </Section>

          <Section title="مشتری">
            <ul className="space-y-3 text-sm">
              <li className="flex items-center gap-2.5"><UserIcon className="size-4 text-muted" /><span className="font-semibold text-espresso-900">{o.customer.name}</span></li>
              <li className="flex items-center gap-2.5"><Phone className="size-4 text-muted" /><a href={telHref(o.customer.phone)} dir="ltr" className="text-crema-600 hover:underline">{o.customer.phone}</a></li>
              {o.user && o.user.phone !== o.customer.phone && <li className="text-xs text-muted">حساب کاربری: <span dir="ltr">{o.user.phone}</span></li>}
            </ul>
            <div className="mt-4 flex gap-2">
              <a href={telHref(o.customer.phone)} className="btn-outline btn-sm flex-1"><Phone className="size-4" /> تماس</a>
              <a href={waHref(phoneToIntl(o.customer.phone), `سلام ${o.customer.name}، درباره سفارش ${o.code} از لوا کافی:`)} target="_blank" rel="noreferrer" className="btn-outline btn-sm flex-1"><MessageCircle className="size-4" /> واتساپ</a>
            </div>
          </Section>

          <Section title="ارسال و پرداخت">
            <ul className="space-y-3 text-sm leading-6">
              <li className="flex gap-2.5"><MapPin className="mt-1 size-4 shrink-0 text-muted" /><span>{o.address.province}، {o.address.city}، {o.address.line}{o.address.postalCode && <><br /><span className="text-muted">کد پستی: </span><span dir="ltr">{o.address.postalCode}</span></>}</span></li>
              <li className="flex gap-2.5"><Truck className="mt-1 size-4 shrink-0 text-muted" /><span>{o.shippingMethod === 'yazd_express' ? 'ارسال فوری با پیک (یزد)' : 'پست / تیپاکس'}</span></li>
              <li className="flex gap-2.5"><CreditCard className="mt-1 size-4 shrink-0 text-muted" /><span>{o.paymentRef ? <>کد پیگیری پرداخت: <span dir="ltr" className="font-mono">{o.paymentRef}</span></> : 'پرداختی ثبت نشده است.'}</span></li>
            </ul>
          </Section>
        </div>
      </div>
    </div>
  );
}

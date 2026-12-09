import { Link, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, XCircle, CreditCard, FlaskConical } from 'lucide-react';
import { api } from '../lib/api';
import type { Order } from '../lib/types';
import { ORDER_STATUS_LABEL } from '../lib/types';
import { faNum, toman } from '../lib/format';
import { Spinner, useSeo } from '../components/ui';

/**
 * Sandbox payment step. In production, POST /orders/:code/pay is replaced by a redirect to the PSP
 * (Zarinpal, IDPay, ...) and a server-side verify on callback.
 */
export default function Payment() {
  const { code } = useParams();
  const qc = useQueryClient();
  useSeo('پرداخت سفارش');
  const { data: o, isLoading } = useQuery({ queryKey: ['order', code], queryFn: () => api<Order>(`/orders/${code}`) });
  const pay = useMutation({
    mutationFn: (success: boolean) => api<Order>(`/orders/${code}/pay`, { body: { success } }),
    onSuccess: d => qc.setQueryData(['order', code], d),
  });
  const retry = useMutation({
    mutationFn: () => api<Order>(`/orders/${code}/retry`, { method: 'POST' }),
    onSuccess: d => qc.setQueryData(['order', code], d),
  });

  if (isLoading || !o) return <div className="grid min-h-[50vh] place-items-center"><Spinner className="size-8 text-crema-500" /></div>;

  if (o.status === 'pending_payment') return (
    <div className="container-x py-12">
      <div className="card mx-auto max-w-md overflow-hidden">
        <div className="flex items-center gap-2 bg-amber-50 px-5 py-3 text-xs text-amber-800"><FlaskConical className="size-4" /> درگاه آزمایشی — هیچ مبلغی کسر نمی‌شود.</div>
        <div className="p-6 text-center">
          <CreditCard className="mx-auto size-10 text-crema-500" />
          <h1 className="mt-3 text-lg font-bold">پرداخت سفارش {o.code}</h1>
          <p className="mt-1 text-3xl font-black text-espresso-900">{toman(o.total)}</p>
          <div className="mt-6 grid gap-2">
            <button className="btn-primary h-12" disabled={pay.isPending} onClick={() => pay.mutate(true)}>{pay.isPending ? <Spinner /> : 'پرداخت موفق (شبیه‌سازی)'}</button>
            <button className="btn-outline" disabled={pay.isPending} onClick={() => pay.mutate(false)}>انصراف از پرداخت</button>
          </div>
        </div>
      </div>
    </div>
  );

  const ok = ['paid', 'processing', 'shipped', 'delivered'].includes(o.status);
  return (
    <div className="container-x py-12">
      <div className="card mx-auto max-w-lg p-8 text-center">
        {ok ? <CheckCircle2 className="mx-auto size-14 text-emerald-600" /> : <XCircle className="mx-auto size-14 text-red-500" />}
        <h1 className="mt-4 text-2xl font-black text-espresso-900">{ok ? 'سفارش شما ثبت شد' : 'پرداخت انجام نشد'}</h1>
        <p className="mt-2 text-sm leading-7 text-muted">
          {ok ? <>کد سفارش <b className="text-espresso-900">{o.code}</b> — وضعیت و کد رهگیری ارسال را در حساب کاربری می‌بینید. {o.shippingMethod === 'yazd_express' && 'سفارش‌های یزد امروز با پیک ارسال می‌شوند.'}</>
            : 'اگر مبلغی از حساب شما کسر شده، حداکثر تا ۷۲ ساعت توسط بانک بازگردانده می‌شود.'}
        </p>
        <dl className="mt-6 space-y-2 rounded-2xl bg-crema-50 p-4 text-sm">
          <div className="flex justify-between"><dt className="text-muted">وضعیت</dt><dd className="font-semibold">{ORDER_STATUS_LABEL[o.status]}</dd></div>
          <div className="flex justify-between"><dt className="text-muted">تعداد اقلام</dt><dd>{faNum(o.items.reduce((s, i) => s + i.qty, 0))}</dd></div>
          <div className="flex justify-between"><dt className="text-muted">مبلغ</dt><dd className="font-bold">{toman(o.total)}</dd></div>
          {o.paymentRef && <div className="flex justify-between"><dt className="text-muted">کد پیگیری پرداخت</dt><dd dir="ltr">{o.paymentRef}</dd></div>}
        </dl>
        <div className="mt-6 flex justify-center gap-2">
          {ok ? <Link to="/account/orders" className="btn-primary">پیگیری سفارش</Link>
            : <button className="btn-primary" onClick={() => retry.mutate()} disabled={retry.isPending}>تلاش دوباره برای پرداخت</button>}
          <Link to="/shop" className="btn-outline">ادامه خرید</Link>
        </div>
      </div>
    </div>
  );
}

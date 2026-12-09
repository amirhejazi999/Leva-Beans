import { useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { MessageCircle, Phone, Search, Users } from 'lucide-react';
import { api, qs } from '../../lib/api';
import type { Order, User } from '../../lib/types';
import { faDate, faNum, telHref, toman, waHref } from '../../lib/format';
import { Drawer, Empty, Spinner, useDebounced, useSeo } from '../../components/ui';
import { PageHeader, StatusBadge, TableSkeleton, Td, Th, phoneToIntl } from '../components/kit';

type Customer = User & { orderCount: number; spent: number };

function CustomerDetail({ id }: { id: number }) {
  const { data, isLoading } = useQuery({ queryKey: ['admin', 'customer', id], queryFn: () => api<User & { orders: Order[] }>(`/admin/customers/${id}`) });
  if (isLoading || !data) return <div className="grid h-40 place-items-center"><Spinner className="text-crema-500" /></div>;
  const paid = data.orders.filter(o => ['paid', 'processing', 'shipped', 'delivered'].includes(o.status));
  return (
    <div className="p-5">
      <div className="flex items-center gap-3">
        <div className="grid size-12 place-items-center rounded-full bg-crema-100 text-lg font-bold text-crema-600">{(data.name || '؟').slice(0, 1)}</div>
        <div>
          <div className="font-bold text-espresso-900">{data.name || 'بدون نام'}</div>
          <div className="text-sm text-muted" dir="ltr">{data.phone}</div>
        </div>
      </div>
      {data.phone && (
        <div className="mt-4 flex gap-2">
          <a href={telHref(data.phone)} className="btn-outline btn-sm flex-1"><Phone className="size-4" /> تماس</a>
          <a href={waHref(phoneToIntl(data.phone))} target="_blank" rel="noreferrer" className="btn-outline btn-sm flex-1"><MessageCircle className="size-4" /> واتساپ</a>
        </div>
      )}
      <dl className="mt-5 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl bg-crema-50 p-3"><dt className="text-[11px] text-muted">سفارش‌ها</dt><dd className="mt-1 font-bold">{faNum(data.orders.length)}</dd></div>
        <div className="rounded-xl bg-crema-50 p-3"><dt className="text-[11px] text-muted">موفق</dt><dd className="mt-1 font-bold">{faNum(paid.length)}</dd></div>
        <div className="rounded-xl bg-crema-50 p-3"><dt className="text-[11px] text-muted">عضویت</dt><dd className="mt-1 text-xs font-bold">{faDate(data.createdAt)}</dd></div>
      </dl>
      {data.email && <p className="mt-4 text-sm"><span className="text-muted">ایمیل: </span><span dir="ltr">{data.email}</span></p>}
      {data.addresses.length > 0 && (
        <div className="mt-5">
          <h3 className="mb-2 text-sm font-bold text-espresso-900">نشانی‌ها</h3>
          <ul className="space-y-2 text-sm text-espresso-800">
            {data.addresses.map((a, i) => <li key={i} className="rounded-xl border border-line p-3 leading-6">{a.province}، {a.city}، {a.line}</li>)}
          </ul>
        </div>
      )}
      <h3 className="mb-2 mt-5 text-sm font-bold text-espresso-900">سفارش‌ها</h3>
      {data.orders.length === 0 ? <p className="text-sm text-muted">سفارشی ندارد.</p> : (
        <ul className="space-y-2">
          {data.orders.map(o => (
            <li key={o.id}>
              <Link to={`/admin/orders/${o.id}`} className="flex items-center justify-between gap-2 rounded-xl border border-line p-3 transition hover:border-crema-400">
                <div>
                  <div className="font-mono text-sm font-semibold" dir="ltr">{o.code}</div>
                  <div className="text-xs text-muted">{faDate(o.createdAt)}</div>
                </div>
                <div className="text-left">
                  <StatusBadge status={o.status} />
                  <div className="mt-1 text-xs font-semibold">{toman(o.total)}</div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function Customers() {
  useSeo('مشتریان');
  const [q, setQ] = useState('');
  const dq = useDebounced(q);
  const [sel, setSel] = useState<number | null>(null);
  const { data = [], isLoading } = useQuery({ queryKey: ['admin', 'customers', dq], queryFn: () => api<Customer[]>(`/admin/customers${qs({ q: dq })}`) });

  return (
    <div>
      <PageHeader title="مشتریان" subtitle={`${faNum(data.length)} مشتری ثبت‌نام‌شده (ورود با کد یکبارمصرف)`} />
      <div className="card mb-4 p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input className="input pr-9" placeholder="جستجوی نام یا شماره موبایل…" value={q} onChange={e => setQ(e.target.value)} aria-label="جستجوی مشتری" />
        </div>
      </div>
      <div className="card overflow-hidden">
        {isLoading ? <TableSkeleton cols={4} /> : !data.length ? (
          <Empty icon={<Users className="size-7" />} title="مشتری‌ای پیدا نشد" text="مشتریان پس از اولین ورود با شماره موبایل اینجا نمایش داده می‌شوند." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="border-b border-line bg-crema-50/60"><tr><Th>مشتری</Th><Th>موبایل</Th><Th>سفارش‌ها</Th><Th>مجموع خرید</Th><Th>عضویت</Th></tr></thead>
              <tbody className="divide-y divide-line">
                {data.map(c => (
                  <tr key={c.id} onClick={() => setSel(c.id)} className="cursor-pointer transition hover:bg-crema-50/60">
                    <Td className="font-semibold text-espresso-900">{c.name || <span className="font-normal text-muted">بدون نام</span>}</Td>
                    <Td><span dir="ltr">{c.phone}</span></Td>
                    <Td>{faNum(c.orderCount)}</Td>
                    <Td className="font-semibold">{c.spent ? toman(c.spent) : '—'}</Td>
                    <Td className="text-muted">{faDate(c.createdAt)}</Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <Drawer open={sel != null} onClose={() => setSel(null)} title="جزئیات مشتری">
        {sel != null && <CustomerDetail id={sel} />}
      </Drawer>
    </div>
  );
}

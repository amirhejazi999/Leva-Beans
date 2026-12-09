import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search, ShoppingBag, Trash2 } from 'lucide-react';
import { api, qs } from '../../lib/api';
import type { Order, OrderStatus, Paged } from '../../lib/types';
import { ORDER_STATUS_LABEL } from '../../lib/types';
import { faDate, faNum, toman } from '../../lib/format';
import { Empty, Pagination, useDebounced, useSeo, useToast } from '../../components/ui';
import { useStats } from '../AdminLayout';
import { PageHeader, StatusBadge, TableSkeleton, Tabs, Td, Th, useConfirm } from '../components/kit';

const TABS: ('' | OrderStatus)[] = ['', 'paid', 'processing', 'shipped', 'delivered', 'pending_payment', 'failed', 'cancelled', 'refunded'];

export default function Orders() {
  useSeo('سفارش‌ها');
  const [sp, setSp] = useSearchParams();
  const nav = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const status = (sp.get('status') || '') as '' | OrderStatus;
  const page = Number(sp.get('page') || 1);
  const [q, setQ] = useState('');
  const dq = useDebounced(q);
  const { data: stats } = useStats();

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'orders', status, page, dq],
    queryFn: () => api<Paged<Order>>(`/admin/orders${qs({ status, page, q: dq, limit: 20 })}`),
    placeholderData: keepPreviousData,
  });
  const { data: demo } = useQuery({
    queryKey: ['admin', 'orders', 'demo-check'],
    queryFn: () => api<Paged<Order>>(`/admin/orders${qs({ q: 'LV-DEMO', limit: 1 })}`),
  });

  const set = (k: string, v: string) => {
    const n = new URLSearchParams(sp);
    if (v) n.set(k, v); else n.delete(k);
    if (k !== 'page') n.delete('page');
    setSp(n, { replace: true });
  };

  const clearDemo = async () => {
    if (!(await confirm({ title: 'حذف سفارش‌های نمونه', text: 'سفارش‌های نمونه‌ای که هنگام راه‌اندازی برای پر بودن داشبورد ساخته شده‌اند (کد LV-DEMO…) و درخواست‌های نمونه حذف می‌شوند. سفارش‌های واقعی دست نمی‌خورند.', confirmLabel: 'حذف نمونه‌ها' }))) return;
    try {
      const r = await api<{ deleted: number }>('/admin/orders/demo', { method: 'DELETE' });
      qc.invalidateQueries({ queryKey: ['admin'] });
      toast(`${faNum(r.deleted)} سفارش نمونه حذف شد.`);
    } catch (e) { toast((e as Error).message, 'error'); }
  };

  const total = stats ? Object.values(stats.statusCounts).reduce((a, b) => a + b, 0) : undefined;

  return (
    <div>
      <PageHeader title="سفارش‌ها" subtitle={data ? `${faNum(data.total)} سفارش` : undefined}
        actions={demo && demo.total > 0 ? <button className="btn-outline text-red-600" onClick={clearDemo}><Trash2 className="size-4" /> حذف سفارش‌های نمونه</button> : undefined} />

      <Tabs value={status} onChange={v => set('status', v)}
        items={TABS.map(t => ({ value: t, label: t ? ORDER_STATUS_LABEL[t] : 'همه', count: t ? stats?.statusCounts[t] : total }))} />

      <div className="card mb-4 p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input className="input pr-9" placeholder="جستجوی کد سفارش، نام یا موبایل مشتری…" value={q} onChange={e => { setQ(e.target.value); set('page', ''); }} aria-label="جستجوی سفارش" />
        </div>
      </div>

      <div className="card overflow-hidden">
        {isLoading ? <TableSkeleton /> : !data?.items.length ? (
          <Empty icon={<ShoppingBag className="size-7" />} title="سفارشی پیدا نشد" text={status ? 'در این وضعیت سفارشی وجود ندارد.' : undefined} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead className="border-b border-line bg-crema-50/60">
                <tr><Th>کد</Th><Th>مشتری</Th><Th>تاریخ</Th><Th>اقلام</Th><Th>ارسال</Th><Th>مبلغ</Th><Th>وضعیت</Th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.items.map(o => (
                  <tr key={o.id} onClick={() => nav(`/admin/orders/${o.id}`)} className="cursor-pointer transition hover:bg-crema-50/60">
                    <Td>
                      <span className="font-mono font-semibold text-espresso-900" dir="ltr">{o.code}</span>
                      {o.isDemo && <span className="badge mr-1.5 bg-stone-100 text-stone-500">نمونه</span>}
                    </Td>
                    <Td>
                      <div className="font-medium text-espresso-900">{o.customer.name}</div>
                      <div className="text-xs text-muted" dir="ltr">{o.customer.phone}</div>
                    </Td>
                    <Td className="whitespace-nowrap text-muted">{faDate(o.createdAt, true)}</Td>
                    <Td className="text-muted">{faNum(o.items.reduce((s, i) => s + i.qty, 0))} قلم</Td>
                    <Td className="whitespace-nowrap text-muted">{o.shippingMethod === 'yazd_express' ? 'پیک یزد' : `پست · ${o.address.city}`}</Td>
                    <Td className="whitespace-nowrap font-semibold text-espresso-900">{toman(o.total)}</Td>
                    <Td><StatusBadge status={o.status} /></Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {data && <div className="mt-5"><Pagination page={data.page} pages={data.pages} onChange={p => set('page', String(p))} /></div>}
    </div>
  );
}

import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { AlertTriangle, ArrowDownRight, ArrowUpRight, Inbox, MessageSquareText, PackageX, ShoppingBag, TrendingUp, Users, Wallet, Receipt } from 'lucide-react';
import type { OrderStatus } from '../../lib/types';
import { ORDER_STATUS_LABEL } from '../../lib/types';
import { cx, faDate, faDateShort, faNum, toman } from '../../lib/format';
import { useSeo } from '../../components/ui';
import { useStats } from '../AdminLayout';
import { PageHeader, StatusBadge, STATUS_STYLE } from '../components/kit';

const compact = (n: number) =>
  n >= 1e9 ? `${faNum(Math.round(n / 1e8) / 10)} میلیارد` : n >= 1e6 ? `${faNum(Math.round(n / 1e5) / 10)} میلیون` : n >= 1e3 ? `${faNum(Math.round(n / 1e3))} هزار` : faNum(n);

function Change({ cur, prev }: { cur: number; prev: number }) {
  if (!prev) return <span className="text-xs text-muted">{cur ? 'دوره قبل داده‌ای نداشت' : '—'}</span>;
  const pct = Math.round(((cur - prev) / prev) * 100);
  const up = pct >= 0;
  return (
    <span className={cx('inline-flex items-center gap-0.5 text-xs font-semibold', up ? 'text-emerald-600' : 'text-red-600')}>
      {up ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
      {faNum(Math.abs(pct))}٪ نسبت به ۳۰ روز قبل
    </span>
  );
}

function Kpi({ icon: Icon, label, value, foot, tone }: { icon: typeof Wallet; label: string; value: string; foot?: ReactNode; tone: string }) {
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted">{label}</span>
        <span className={cx('grid size-10 place-items-center rounded-xl', tone)}><Icon className="size-5" /></span>
      </div>
      <div className="mt-3 text-2xl font-extrabold tracking-tight text-espresso-900">{value}</div>
      <div className="mt-1.5 min-h-4">{foot}</div>
    </div>
  );
}

function RevenueChart({ daily }: { daily: { day: string; orders: number; revenue: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const days = useMemo(() => {
    const map = new Map(daily.map(d => [d.day, d]));
    return Array.from({ length: 30 }, (_, i) => {
      const key = new Date(Date.now() - (29 - i) * 86400000).toISOString().slice(0, 10);
      return { day: key, revenue: map.get(key)?.revenue ?? 0, orders: map.get(key)?.orders ?? 0 };
    });
  }, [daily]);
  const max = Math.max(...days.map(d => d.revenue), 1);
  const active = hover != null ? days[hover] : null;
  return (
    <div>
      <div className="mb-3 h-10 text-sm">
        {active ? (
          <div>
            <div className="font-bold text-espresso-900">{toman(active.revenue)}</div>
            <div className="text-xs text-muted">{faDate(active.day)} · {faNum(active.orders)} سفارش</div>
          </div>
        ) : <div className="text-xs text-muted">برای دیدن جزئیات هر روز، نشانگر را روی ستون‌ها ببرید.</div>}
      </div>
      <div className="flex h-48 items-end gap-[3px]" onMouseLeave={() => setHover(null)} role="img" aria-label="نمودار فروش ۳۰ روز اخیر">
        {days.map((d, i) => (
          <div key={d.day} className="group flex h-full flex-1 items-end" onMouseEnter={() => setHover(i)}>
            <div className={cx('w-full rounded-t-md transition-all', d.revenue ? (hover === i ? 'bg-crema-500' : 'bg-espresso-700 group-hover:bg-crema-500') : 'bg-crema-100')}
              style={{ height: `${Math.max(d.revenue ? (d.revenue / max) * 100 : 0, 2)}%` }} />
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[11px] text-muted">
        <span>{faDateShort(days[0].day)}</span>
        <span>{faDateShort(days[14].day)}</span>
        <span>امروز</span>
      </div>
    </div>
  );
}

export default function Dashboard() {
  useSeo('داشبورد مدیریت');
  const { data: s, isLoading } = useStats();

  if (isLoading || !s) {
    return (
      <div>
        <div className="skeleton mb-6 h-8 w-48" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map(i => <div key={i} className="skeleton h-36 rounded-[var(--radius-card)]" />)}</div>
        <div className="skeleton mt-4 h-80 rounded-[var(--radius-card)]" />
      </div>
    );
  }

  const statusOrder: OrderStatus[] = ['pending_payment', 'paid', 'processing', 'shipped', 'delivered', 'cancelled', 'failed', 'refunded'];
  const totalOrders = Object.values(s.statusCounts).reduce((a, b) => a + b, 0) || 1;

  return (
    <div className="space-y-6">
      <PageHeader title="داشبورد" subtitle="خلاصه عملکرد فروشگاه در ۳۰ روز اخیر" />

      {(s.toFulfil > 0 || s.pendingReviews > 0 || s.newInquiries > 0) && (
        <div className="grid gap-3 sm:grid-cols-3">
          {s.toFulfil > 0 && (
            <Link to="/admin/orders?status=paid" className="card flex items-center gap-3 border-sky-200 bg-sky-50/60 p-4 transition hover:shadow-[var(--shadow-lift)]">
              <ShoppingBag className="size-5 text-sky-700" /><span className="text-sm text-sky-900"><b>{faNum(s.toFulfil)}</b> سفارش منتظر آماده‌سازی و ارسال</span>
            </Link>
          )}
          {s.pendingReviews > 0 && (
            <Link to="/admin/reviews" className="card flex items-center gap-3 border-amber-200 bg-amber-50/60 p-4 transition hover:shadow-[var(--shadow-lift)]">
              <MessageSquareText className="size-5 text-amber-700" /><span className="text-sm text-amber-900"><b>{faNum(s.pendingReviews)}</b> نظر در انتظار تأیید</span>
            </Link>
          )}
          {s.newInquiries > 0 && (
            <Link to="/admin/inquiries" className="card flex items-center gap-3 border-violet-200 bg-violet-50/60 p-4 transition hover:shadow-[var(--shadow-lift)]">
              <Inbox className="size-5 text-violet-700" /><span className="text-sm text-violet-900"><b>{faNum(s.newInquiries)}</b> درخواست جدید (عمده/تماس)</span>
            </Link>
          )}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={Wallet} label="فروش ۳۰ روز" value={`${compact(s.revenue30)} تومان`} foot={<Change cur={s.revenue30} prev={s.revenuePrev30} />} tone="bg-emerald-50 text-emerald-700" />
        <Kpi icon={Receipt} label="سفارش‌های پرداخت‌شده" value={faNum(s.orders30)} foot={<Change cur={s.orders30} prev={s.ordersPrev30} />} tone="bg-sky-50 text-sky-700" />
        <Kpi icon={TrendingUp} label="میانگین ارزش سفارش" value={`${compact(s.aov30)} تومان`} foot={<span className="text-xs text-muted">بر اساس سفارش‌های پرداخت‌شده</span>} tone="bg-crema-100 text-crema-600" />
        <Kpi icon={Users} label="مشتریان ثبت‌نام‌شده" value={faNum(s.customers)} foot={<span className="text-xs text-muted">{faNum(s.products)} محصول در کاتالوگ</span>} tone="bg-violet-50 text-violet-700" />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <section className="card p-5 xl:col-span-2">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-bold text-espresso-900">فروش روزانه</h2>
            <span className="text-xs text-muted">۳۰ روز اخیر</span>
          </div>
          <RevenueChart daily={s.daily} />
        </section>
        <section className="card p-5">
          <h2 className="mb-4 font-bold text-espresso-900">وضعیت سفارش‌ها</h2>
          <div className="mb-4 flex h-3 overflow-hidden rounded-full bg-crema-100">
            {statusOrder.filter(st => s.statusCounts[st]).map(st => (
              <div key={st} className={cx(STATUS_STYLE[st].split(' ')[0], 'h-full ring-0')} style={{ width: `${(s.statusCounts[st] / totalOrders) * 100}%` }} title={ORDER_STATUS_LABEL[st]} />
            ))}
          </div>
          <ul className="space-y-2">
            {statusOrder.map(st => (
              <li key={st}>
                <Link to={`/admin/orders?status=${st}`} className="flex items-center justify-between rounded-lg px-2 py-1.5 text-sm hover:bg-crema-50">
                  <StatusBadge status={st} />
                  <span className="font-semibold tabular-nums text-espresso-900">{faNum(s.statusCounts[st] || 0)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <section className="card overflow-hidden xl:col-span-2">
          <div className="flex items-center justify-between px-5 pt-5">
            <h2 className="font-bold text-espresso-900">آخرین سفارش‌ها</h2>
            <Link to="/admin/orders" className="text-xs font-semibold text-crema-600 hover:underline">همه سفارش‌ها</Link>
          </div>
          <div className="mt-3 divide-y divide-line">
            {s.recentOrders.map(o => (
              <Link key={o.id} to={`/admin/orders/${o.id}`} className="flex items-center gap-3 px-5 py-3 transition hover:bg-crema-50">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-semibold text-espresso-900" dir="ltr">{o.code}</span>
                    {o.isDemo && <span className="badge bg-stone-100 text-stone-500">نمونه</span>}
                  </div>
                  <div className="mt-0.5 truncate text-xs text-muted">{o.customer.name} · {faDate(o.createdAt, true)}</div>
                </div>
                <StatusBadge status={o.status} />
                <span className="hidden w-32 text-left text-sm font-semibold text-espresso-900 sm:block">{toman(o.total)}</span>
              </Link>
            ))}
            {!s.recentOrders.length && <p className="px-5 py-8 text-center text-sm text-muted">هنوز سفارشی ثبت نشده است.</p>}
          </div>
        </section>

        <div className="space-y-4">
          <section className="card p-5">
            <h2 className="mb-3 font-bold text-espresso-900">پرفروش‌ترین‌ها</h2>
            <ol className="space-y-2.5">
              {s.topProducts.map((p, i) => (
                <li key={p.id}>
                  <Link to={`/admin/products/${p.id}`} className="flex items-center gap-3 rounded-lg p-1 hover:bg-crema-50">
                    <span className="w-4 text-center text-xs font-bold text-muted">{faNum(i + 1)}</span>
                    <img src={p.images[0]} alt="" className="size-10 rounded-lg border border-line bg-crema-50 object-contain" />
                    <span className="line-clamp-1 flex-1 text-sm text-espresso-800">{p.name}</span>
                    <span className="text-xs font-semibold text-espresso-900">{faNum(p.sales_count)} عدد</span>
                  </Link>
                </li>
              ))}
            </ol>
          </section>
          <section className="card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-bold text-espresso-900"><PackageX className="size-4 text-red-600" /> ناموجود یا بدون قیمت</h2>
              <Link to="/admin/products?stock=out" className="text-xs font-semibold text-crema-600 hover:underline">{faNum(s.outOfStockCount)} مورد</Link>
            </div>
            {s.outOfStockCount > 0 && (
              <p className="mb-3 flex items-start gap-2 rounded-xl bg-amber-50 p-2.5 text-xs leading-6 text-amber-800">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />محصولات ناموجود را در پیشنهاد ویژه یا بنرها تبلیغ نکنید.
              </p>
            )}
            <ul className="space-y-2">
              {s.outOfStock.map(p => (
                <li key={p.id}>
                  <Link to={`/admin/products/${p.id}`} className="flex items-center gap-3 rounded-lg p-1 hover:bg-crema-50">
                    <img src={p.images[0]} alt="" className="size-9 rounded-lg border border-line bg-crema-50 object-contain" />
                    <span className="line-clamp-1 flex-1 text-sm text-espresso-800">{p.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}

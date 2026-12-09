import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import {
  LayoutDashboard, Package, FolderTree, ShoppingBag, Users, MessageSquareText, Newspaper, FileText, Inbox, TicketPercent,
  Settings, LogOut, ExternalLink, Menu, Coffee, X,
} from 'lucide-react';
import { api } from '../lib/api';
import type { User } from '../lib/types';
import { cx, faNum } from '../lib/format';

export interface AdminStats {
  revenue30: number; orders30: number; aov30: number; revenuePrev30: number; ordersPrev30: number;
  daily: { day: string; orders: number; revenue: number }[];
  statusCounts: Record<string, number>;
  toFulfil: number; newInquiries: number; pendingReviews: number; customers: number; products: number;
  outOfStock: { id: number; slug: string; name: string; images: string[] }[];
  outOfStockCount: number;
  topProducts: { id: number; slug: string; name: string; images: string[]; sales_count: number }[];
  recentOrders: import('../lib/types').Order[];
}

export const useStats = () => useQuery({ queryKey: ['admin', 'stats'], queryFn: () => api<AdminStats>('/admin/stats'), refetchInterval: 60_000 });

const NAV = [
  { to: '/admin', label: 'داشبورد', icon: LayoutDashboard, end: true },
  { to: '/admin/orders', label: 'سفارش‌ها', icon: ShoppingBag, badge: 'toFulfil' as const },
  { to: '/admin/products', label: 'محصولات', icon: Package },
  { to: '/admin/categories', label: 'دسته‌بندی‌ها', icon: FolderTree },
  { to: '/admin/customers', label: 'مشتریان', icon: Users },
  { to: '/admin/reviews', label: 'نظرات', icon: MessageSquareText, badge: 'pendingReviews' as const },
  { to: '/admin/inquiries', label: 'درخواست‌ها', icon: Inbox, badge: 'newInquiries' as const },
  { to: '/admin/coupons', label: 'کدهای تخفیف', icon: TicketPercent },
  { to: '/admin/posts', label: 'مقالات', icon: Newspaper },
  { to: '/admin/pages', label: 'صفحات', icon: FileText },
  { to: '/admin/settings', label: 'تنظیمات', icon: Settings },
];

function Sidebar({ user, onLogout, onNavigate }: { user: User; onLogout: () => void; onNavigate?: () => void }) {
  const { data: stats } = useStats();
  return (
    <div className="flex h-full flex-col bg-espresso-950 text-crema-100">
      <div className="flex items-center gap-3 px-5 py-5">
        <div className="grid size-10 place-items-center rounded-xl bg-crema-500 text-espresso-950"><Coffee className="size-5" /></div>
        <div>
          <div className="text-sm font-extrabold text-white">لوا کافی</div>
          <div className="text-[11px] text-crema-300/70">پنل مدیریت فروشگاه</div>
        </div>
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-4" aria-label="منوی مدیریت">
        {NAV.map(n => {
          const count = n.badge && stats ? stats[n.badge] : 0;
          return (
            <NavLink key={n.to} to={n.to} end={n.end} onClick={onNavigate}
              className={({ isActive }) => cx('flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition',
                isActive ? 'bg-white/10 font-semibold text-white' : 'text-crema-100/75 hover:bg-white/5 hover:text-white')}>
              <n.icon className="size-[18px] shrink-0" />
              <span className="flex-1">{n.label}</span>
              {count > 0 && <span className="rounded-full bg-crema-500 px-2 text-[11px] font-bold leading-5 text-espresso-950">{faNum(count)}</span>}
            </NavLink>
          );
        })}
      </nav>
      <div className="border-t border-white/10 p-3">
        <div className="flex items-center gap-3 rounded-xl px-2 py-2">
          <div className="grid size-9 place-items-center rounded-full bg-white/10 text-sm font-bold text-crema-200">{(user.name || user.username || 'م').slice(0, 1)}</div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold text-white">{user.name || 'مدیر'}</div>
            <div className="truncate text-[11px] text-crema-300/70" dir="ltr">{user.username}</div>
          </div>
          <button onClick={onLogout} className="grid size-9 place-items-center rounded-lg text-crema-200 transition hover:bg-white/10" aria-label="خروج" title="خروج">
            <LogOut className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AdminLayout({ user, onLogout }: { user: User; onLogout: () => void }) {
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [loc.pathname]);
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  return (
    <div className="min-h-screen bg-[#f6f3ef] print:bg-white">
      <aside className="fixed inset-y-0 right-0 z-40 hidden w-64 lg:block print:hidden">
        <Sidebar user={user} onLogout={onLogout} />
      </aside>

      {/* mobile drawer */}
      <div className={cx('fixed inset-0 z-50 lg:hidden print:hidden', !open && 'pointer-events-none')} aria-hidden={!open}>
        <div className={cx('absolute inset-0 bg-espresso-950/50 transition-opacity', open ? 'opacity-100' : 'opacity-0')} onClick={() => setOpen(false)} />
        <div className={cx('absolute inset-y-0 right-0 w-72 transition-transform duration-300', open ? 'translate-x-0' : 'translate-x-full')}>
          <button onClick={() => setOpen(false)} className={cx('absolute -left-12 top-4 grid size-10 place-items-center rounded-xl bg-white text-espresso-900 transition-opacity', open ? 'opacity-100' : 'invisible opacity-0')} aria-label="بستن منو"><X className="size-5" /></button>
          <Sidebar user={user} onLogout={onLogout} onNavigate={() => setOpen(false)} />
        </div>
      </div>

      <div className="lg:pr-64 print:pr-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-line bg-white/85 px-4 backdrop-blur sm:px-6 print:hidden">
          <div className="flex items-center gap-2">
            <button className="btn-icon lg:hidden" onClick={() => setOpen(true)} aria-label="باز کردن منو"><Menu className="size-5" /></button>
            <span className="text-sm font-bold text-espresso-900 lg:hidden">پنل لوا کافی</span>
          </div>
          <div className="flex items-center gap-2">
            <a href="/" target="_blank" rel="noreferrer" className="btn-outline btn-sm"><ExternalLink className="size-4" /> مشاهده سایت</a>
            <button onClick={onLogout} className="btn-ghost btn-sm hidden sm:inline-flex"><LogOut className="size-4" /> خروج</button>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8 print:p-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

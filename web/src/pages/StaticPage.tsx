import { Link, NavLink, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Truck, ShieldCheck, Coffee, MapPin } from 'lucide-react';
import { api } from '../lib/api';
import type { PageDoc } from '../lib/types';
import { useSettings } from '../lib/store';
import { cx, faDate } from '../lib/format';
import { Html, useSeo } from '../components/ui';
import NotFound from './NotFound';

const POLICIES = [['shipping', 'شرایط ارسال'], ['returns', 'بازگشت کالا'], ['warranty', 'گارانتی'], ['privacy', 'حریم خصوصی']];

export default function StaticPage({ slug: fixed }: { slug?: string }) {
  const params = useParams();
  const slug = fixed || params.slug!;
  const { data: s } = useSettings();
  const { data: p, isLoading, error } = useQuery({ queryKey: ['page', slug], queryFn: () => api<PageDoc>(`/pages/${slug}`) });
  useSeo(p?.title);
  if (error) return <NotFound />;
  const isPolicy = POLICIES.some(([k]) => k === slug);

  return (
    <div className="container-x pt-8">
      {slug === 'about' ? (
        <header className="relative overflow-hidden rounded-[2rem] bg-espresso-950 px-6 py-14 text-center text-crema-50 sm:px-12">
          <div className="pointer-events-none absolute -top-24 start-1/2 size-96 -translate-x-1/2 rounded-full bg-crema-500/20 blur-3xl" />
          <p className="eyebrow relative text-crema-400">Leva · زیستن</p>
          <h1 className="relative mt-3 text-3xl font-black text-white sm:text-4xl">{p?.title || 'درباره لوا کافی'}</h1>
          <p className="relative mx-auto mt-4 max-w-2xl text-sm leading-8 text-crema-200">فروشگاه تخصصی قهوه و تجهیزات اسپرسو از یزد؛ با این باور که یک فنجان قهوه خوب، بخشی از یک زندگی خوب است.</p>
        </header>
      ) : (
        <h1 className="mb-6 text-3xl font-black text-espresso-900">{p?.title}</h1>
      )}

      <div className={cx('mt-8 grid gap-8', isPolicy && 'lg:grid-cols-[14rem_1fr]')}>
        {isPolicy && (
          <nav className="card h-fit p-2" aria-label="قوانین">
            {POLICIES.map(([k, l]) => <NavLink key={k} to={`/policies/${k}`} className={({ isActive }) => cx('block rounded-xl px-3 py-2.5 text-sm', isActive ? 'bg-crema-100 font-semibold' : 'hover:bg-crema-50')}>{l}</NavLink>)}
            <Link to="/contact#faq" className="block rounded-xl px-3 py-2.5 text-sm hover:bg-crema-50">سؤالات متداول</Link>
          </nav>
        )}
        <div className="max-w-3xl">
          {isLoading ? <div className="space-y-3"><div className="skeleton h-5" /><div className="skeleton h-5 w-5/6" /><div className="skeleton h-5 w-4/6" /></div>
            : p && <><Html html={p.content} /><p className="mt-8 text-xs text-muted">آخرین به‌روزرسانی: {faDate(p.updatedAt)}</p></>}
        </div>
      </div>

      {slug === 'about' && (
        <section className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Coffee, t: 'قهوه تازه و اصیل', d: 'برشته‌کاری روپل و برندهای ایتالیایی' },
            { icon: ShieldCheck, t: 'گارانتی ۲۴ ماهه', d: 'روی اسپرسوسازها و آسیاب‌های روپل' },
            { icon: Truck, t: 'ارسال همان‌روز', d: 'در یزد؛ سایر شهرها با پست و تیپاکس' },
            { icon: MapPin, t: s?.store.address ? 'فروشگاه حضوری' : `مستقر در ${s?.store.city ?? 'یزد'}`, d: s?.store.address || s?.store.hours || '' },
          ].map(x => (
            <div key={x.t} className="card p-5"><x.icon className="size-7 text-crema-600" /><b className="mt-3 block text-espresso-900">{x.t}</b><p className="mt-1 text-sm text-muted">{x.d}</p></div>
          ))}
        </section>
      )}
    </div>
  );
}

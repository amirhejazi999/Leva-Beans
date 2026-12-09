import { Link, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, Compass } from 'lucide-react';
import { api } from '../lib/api';
import type { Post } from '../lib/types';
import { faDate } from '../lib/format';
import { Html, useSeo } from '../components/ui';
import NotFound from './NotFound';

export default function PostPage() {
  const { slug } = useParams();
  const { data: p, isLoading, error } = useQuery({ queryKey: ['post', slug], queryFn: () => api<Post>(`/posts/${slug}`) });
  useSeo(p?.title, p?.excerpt);
  if (error) return <NotFound />;
  if (isLoading || !p) return <div className="container-x max-w-3xl space-y-4 pt-10"><div className="skeleton h-10 w-3/4" /><div className="skeleton aspect-video" /><div className="skeleton h-60" /></div>;
  return (
    <article className="container-x pt-6">
      <nav className="mx-auto mb-5 flex max-w-3xl items-center gap-1.5 text-xs text-muted"><Link to="/">خانه</Link><ChevronLeft className="size-3.5" /><Link to="/blog">مجله قهوه</Link></nav>
      <header className="mx-auto max-w-3xl">
        <div className="mb-3 flex gap-1.5">{p.tags.map(t => <span key={t} className="badge bg-crema-100 text-crema-600">{t}</span>)}</div>
        <h1 className="text-3xl leading-[1.5] font-black text-espresso-900 sm:text-4xl">{p.title}</h1>
        <p className="mt-3 text-sm text-muted">{faDate(p.publishedAt)}{p.updatedAt && p.updatedAt.slice(0, 10) !== p.publishedAt.slice(0, 10) && ` · به‌روزرسانی: ${faDate(p.updatedAt)}`}</p>
      </header>
      {p.cover && <img src={p.cover} alt="" className="mx-auto mt-8 aspect-[16/8] w-full max-w-4xl rounded-[2rem] object-cover" />}
      <div className="mx-auto mt-10 max-w-3xl"><Html html={p.content || ''} /></div>
      <aside className="mx-auto mt-12 flex max-w-3xl flex-wrap items-center gap-4 rounded-[2rem] bg-espresso-900 p-6 text-crema-50">
        <Compass className="size-8 text-crema-400" />
        <p className="flex-1 text-sm leading-7">هنوز برای انتخاب دستگاه یا قهوه مطمئن نیستید؟ راهنمای سه‌سؤالی ما را امتحان کنید.</p>
        <Link to="/guide" className="btn-accent">راهنمای انتخاب</Link>
      </aside>
      {!!p.related?.length && (
        <section className="mx-auto mt-14 max-w-5xl">
          <h2 className="mb-5 text-xl font-extrabold text-espresso-900">مقالات بیشتر</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {p.related.map(r => (
              <Link key={r.id} to={`/blog/${r.slug}`} className="group overflow-hidden rounded-2xl border border-line bg-white">
                <div className="aspect-video overflow-hidden bg-crema-100">{r.cover && <img src={r.cover} alt="" loading="lazy" className="size-full object-cover" />}</div>
                <h3 className="p-4 text-sm font-bold leading-7 group-hover:text-crema-600">{r.title}</h3>
              </Link>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}

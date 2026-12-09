import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import type { Post } from '../lib/types';
import { faDate } from '../lib/format';
import { useSeo } from '../components/ui';

export default function Blog() {
  useSeo('مجله قهوه لوا', 'راهنمای خرید اسپرسوساز، آموزش دم‌آوری، نگهداری دانه قهوه و نکات سلامت.');
  const { data, isLoading } = useQuery({ queryKey: ['posts'], queryFn: () => api<Post[]>('/posts?limit=50') });
  const [first, ...rest] = data ?? [];
  return (
    <div className="container-x pt-8">
      <header className="mb-8"><p className="eyebrow">مجله قهوه</p><h1 className="mt-1 text-3xl font-black text-espresso-900">یاد بگیر، بهتر دم کن</h1></header>
      {isLoading && <div className="grid gap-5 md:grid-cols-3">{[1, 2, 3].map(i => <div key={i} className="skeleton h-72" />)}</div>}
      {first && (
        <Link to={`/blog/${first.slug}`} className="group mb-8 grid overflow-hidden rounded-[2rem] border border-line bg-white md:grid-cols-2">
          <div className="aspect-[16/10] overflow-hidden bg-crema-100 md:aspect-auto">{first.cover && <img src={first.cover} alt="" className="size-full object-cover transition duration-500 group-hover:scale-105" />}</div>
          <div className="flex flex-col justify-center p-6 sm:p-10">
            <div className="mb-3 flex gap-1.5">{first.tags.map(t => <span key={t} className="badge bg-crema-100 text-crema-600">{t}</span>)}</div>
            <h2 className="text-2xl leading-10 font-extrabold text-espresso-900 group-hover:text-crema-600">{first.title}</h2>
            <p className="mt-3 text-sm leading-7 text-muted">{first.excerpt}</p>
            <p className="mt-4 text-xs text-muted">{faDate(first.publishedAt)}</p>
          </div>
        </Link>
      )}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {rest.map(p => (
          <Link key={p.id} to={`/blog/${p.slug}`} className="group overflow-hidden rounded-[var(--radius-card)] border border-line bg-white transition hover:shadow-[var(--shadow-lift)]">
            <div className="aspect-[16/10] overflow-hidden bg-crema-100">{p.cover && <img src={p.cover} alt="" loading="lazy" className="size-full object-cover transition duration-500 group-hover:scale-105" />}</div>
            <div className="p-5">
              <div className="mb-2 flex gap-1.5">{p.tags.slice(0, 2).map(t => <span key={t} className="badge bg-crema-100 text-crema-600">{t}</span>)}</div>
              <h3 className="font-bold leading-7 text-espresso-900 group-hover:text-crema-600">{p.title}</h3>
              <p className="mt-2 line-clamp-2 text-sm leading-7 text-muted">{p.excerpt}</p>
              <p className="mt-3 text-xs text-muted">{faDate(p.publishedAt)}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

import { Link, useNavigate } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, Newspaper, Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';
import type { Post } from '../../lib/types';
import { cx, faDate, faNum } from '../../lib/format';
import { Empty, useSeo, useToast } from '../../components/ui';
import { PageHeader, TableSkeleton, useConfirm } from '../components/kit';

export default function Posts() {
  useSeo('مقالات');
  const nav = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const { data = [], isLoading } = useQuery({ queryKey: ['admin', 'posts'], queryFn: () => api<Post[]>('/admin/posts') });

  const last = data.find(p => p.status === 'published');
  const daysSince = last ? Math.floor((Date.now() - new Date(last.publishedAt.replace(' ', 'T') + 'Z').getTime()) / 86400000) : null;

  const remove = async (p: Post) => {
    if (!(await confirm({ title: 'حذف مقاله', text: `«${p.title}» برای همیشه حذف می‌شود.` }))) return;
    try { await api(`/admin/posts/${p.id}`, { method: 'DELETE' }); qc.invalidateQueries({ queryKey: ['admin', 'posts'] }); toast('مقاله حذف شد.'); }
    catch (e) { toast((e as Error).message, 'error'); }
  };

  return (
    <div>
      <PageHeader title="مقالات وبلاگ" subtitle={`${faNum(data.length)} مقاله`} actions={<Link to="/admin/posts/new" className="btn-primary"><Plus className="size-4" /> مقاله جدید</Link>} />
      {daysSince != null && daysSince > 14 && (
        <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-7 text-amber-900">
          آخرین مقاله {faNum(daysSince)} روز پیش منتشر شده است. برای سئو، حداقل ماهی ۴ مقاله خریدمحور (مقایسه مدل‌ها، راهنمای انتخاب آسیاب، تفاوت عربیکا و روبوستا) پیشنهاد می‌شود.
        </div>
      )}
      <div className="card divide-y divide-line overflow-hidden">
        {isLoading ? <TableSkeleton cols={3} /> : !data.length ? (
          <Empty icon={<Newspaper className="size-7" />} title="مقاله‌ای وجود ندارد" action={<Link to="/admin/posts/new" className="btn-primary btn-sm">نوشتن اولین مقاله</Link>} />
        ) : data.map(p => (
          <div key={p.id} className="flex items-center gap-4 p-4 transition hover:bg-crema-50/50">
            <button onClick={() => nav(`/admin/posts/${p.id}`)} className="flex min-w-0 flex-1 items-center gap-4 text-start">
              {p.cover ? <img src={p.cover} alt="" className="h-16 w-24 shrink-0 rounded-xl object-cover" loading="lazy" /> : <div className="grid h-16 w-24 shrink-0 place-items-center rounded-xl bg-crema-100 text-crema-500"><Newspaper className="size-6" /></div>}
              <div className="min-w-0">
                <div className="line-clamp-1 font-semibold text-espresso-900">{p.title}</div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                  <span className={cx('badge', p.status === 'published' ? 'bg-emerald-50 text-emerald-700' : 'bg-stone-100 text-stone-600')}>{p.status === 'published' ? 'منتشرشده' : 'پیش‌نویس'}</span>
                  <span>{faDate(p.publishedAt)}</span>
                  {p.tags.slice(0, 3).map(t => <span key={t} className="rounded bg-crema-50 px-1.5">{t}</span>)}
                </div>
              </div>
            </button>
            <div className="flex shrink-0 gap-0.5">
              {p.status === 'published' && <a href={`/blog/${p.slug}`} target="_blank" rel="noreferrer" className="btn-icon size-9" aria-label="مشاهده"><ExternalLink className="size-4" /></a>}
              <Link to={`/admin/posts/${p.id}`} className="btn-icon size-9" aria-label="ویرایش"><Pencil className="size-4" /></Link>
              <button onClick={() => remove(p)} className="btn-icon size-9 text-red-600 hover:bg-red-50" aria-label="حذف"><Trash2 className="size-4" /></button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

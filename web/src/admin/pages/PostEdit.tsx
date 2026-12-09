import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, ExternalLink, Save, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';
import type { Post } from '../../lib/types';
import { cx } from '../../lib/format';
import { Field, Spinner, useSeo, useToast } from '../../components/ui';
import { CharCount, ImageField, PageHeader, Section, TagInput, toLocalInput, toSqlUtc, useConfirm } from '../components/kit';
import HtmlEditor from '../components/HtmlEditor';

type Form = { title: string; slug: string; excerpt: string; content: string; cover: string; tags: string[]; status: 'published' | 'draft'; publishedAt: string };
const now = () => toLocalInput(new Date().toISOString());
const blank = (): Form => ({ title: '', slug: '', excerpt: '', content: '', cover: '', tags: [], status: 'draft', publishedAt: now() });

export default function PostEdit() {
  const { id } = useParams();
  const isNew = !id;
  const nav = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const { data: post, isLoading } = useQuery({ queryKey: ['admin', 'post', id], queryFn: () => api<Post>(`/admin/posts/${id}`), enabled: !isNew });
  const [f, setF] = useState<Form>(blank);
  const [busy, setBusy] = useState(false);
  useSeo(isNew ? 'مقاله جدید' : 'ویرایش مقاله');

  useEffect(() => {
    if (post) setF({ title: post.title, slug: post.slug, excerpt: post.excerpt, content: post.content || '', cover: post.cover, tags: post.tags, status: post.status, publishedAt: toLocalInput(post.publishedAt) });
  }, [post]);
  useEffect(() => { if (isNew) setF(blank()); }, [isNew]);

  const save = async (e?: FormEvent) => {
    e?.preventDefault();
    setBusy(true);
    try {
      const saved = await api<Post>(isNew ? '/admin/posts' : `/admin/posts/${id}`, { method: isNew ? 'POST' : 'PUT', body: { ...f, publishedAt: toSqlUtc(f.publishedAt) } });
      qc.invalidateQueries({ queryKey: ['admin', 'posts'] });
      toast(isNew ? 'مقاله ساخته شد.' : 'مقاله ذخیره شد.');
      if (isNew) nav(`/admin/posts/${saved.id}`, { replace: true });
    } catch (ex) { toast((ex as Error).message, 'error'); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!post || !(await confirm({ title: 'حذف مقاله', text: `«${post.title}» حذف شود؟` }))) return;
    try { await api(`/admin/posts/${post.id}`, { method: 'DELETE' }); qc.invalidateQueries({ queryKey: ['admin', 'posts'] }); toast('مقاله حذف شد.'); nav('/admin/posts'); }
    catch (ex) { toast((ex as Error).message, 'error'); }
  };

  if (!isNew && isLoading) return <div className="skeleton h-96 rounded-[var(--radius-card)]" />;
  const up = <K extends keyof Form>(k: K, v: Form[K]) => setF(s => ({ ...s, [k]: v }));

  return (
    <div>
      <PageHeader
        back={<Link to="/admin/posts" className="mb-1 inline-flex items-center gap-1 text-xs text-muted hover:text-crema-600"><ArrowRight className="size-3.5" /> مقالات</Link>}
        title={isNew ? 'مقاله جدید' : f.title || 'ویرایش مقاله'}
        actions={<>
          {!isNew && post?.status === 'published' && <a href={`/blog/${post.slug}`} target="_blank" rel="noreferrer" className="btn-outline"><ExternalLink className="size-4" /> مشاهده</a>}
          {!isNew && <button type="button" className="btn-ghost text-red-600 hover:bg-red-50" onClick={remove}><Trash2 className="size-4" /> حذف</button>}
          <button type="submit" form="post-form" className="btn-primary" disabled={busy}>{busy ? <Spinner className="size-4" /> : <Save className="size-4" />} ذخیره</button>
        </>} />
      <form id="post-form" onSubmit={save} className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-5">
          <Section>
            <div className="space-y-4">
              <Field label={<span className="flex justify-between">عنوان * <CharCount value={f.title} max={65} /></span>}>
                <input className="input text-base font-semibold" value={f.title} onChange={e => up('title', e.target.value)} required />
              </Field>
              <Field label="نامک" hint={`/blog/${f.slug || '…'} — لاتین و کوتاه، مثلاً arabica-vs-robusta`}>
                <input className="input" dir="ltr" value={f.slug} onChange={e => up('slug', e.target.value.toLowerCase().replace(/\s+/g, '-'))} />
              </Field>
              <Field label={<span className="flex justify-between">خلاصه (توضیحات متا) <CharCount value={f.excerpt} max={160} /></span>}>
                <textarea className="input" rows={2} value={f.excerpt} onChange={e => up('excerpt', e.target.value)} />
              </Field>
            </div>
          </Section>
          <Section title="محتوا"><HtmlEditor value={f.content} onChange={v => up('content', v)} /></Section>
        </div>
        <div className="space-y-5">
          <Section title="انتشار">
            <div className="space-y-4">
              <div className="flex rounded-xl bg-crema-100 p-1 text-sm">
                {(['published', 'draft'] as const).map(s => (
                  <button key={s} type="button" onClick={() => up('status', s)} className={cx('flex-1 rounded-lg py-2 font-semibold transition', f.status === s ? 'bg-white text-espresso-900 shadow-sm' : 'text-muted')}>
                    {s === 'published' ? 'منتشرشده' : 'پیش‌نویس'}
                  </button>
                ))}
              </div>
              <Field label="تاریخ انتشار"><input type="datetime-local" className="input" dir="ltr" value={f.publishedAt} onChange={e => up('publishedAt', e.target.value)} /></Field>
            </div>
          </Section>
          <Section title="تصویر شاخص"><ImageField value={f.cover} onChange={v => up('cover', v)} label="کاور" /></Section>
          <Section title="برچسب‌ها"><TagInput value={f.tags} onChange={v => up('tags', v)} placeholder="قهوه و سلامتی، راهنمای خرید…" /></Section>
        </div>
      </form>
    </div>
  );
}

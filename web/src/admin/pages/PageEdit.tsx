import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, ExternalLink, Save } from 'lucide-react';
import { api } from '../../lib/api';
import type { PageDoc } from '../../lib/types';
import { Field, Spinner, useSeo, useToast } from '../../components/ui';
import { PageHeader, Section } from '../components/kit';
import HtmlEditor from '../components/HtmlEditor';
import { pageUrl } from './Pages';

export default function PageEdit() {
  const { id } = useParams();
  const qc = useQueryClient();
  const toast = useToast();
  const { data: pages = [], isLoading } = useQuery({ queryKey: ['admin', 'pages'], queryFn: () => api<PageDoc[]>('/admin/pages') });
  const page = pages.find(p => String(p.id) === id);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [busy, setBusy] = useState(false);
  useSeo(page ? `ویرایش ${page.title}` : 'ویرایش صفحه');

  useEffect(() => { if (page) { setTitle(page.title); setContent(page.content); } }, [page]);

  const save = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true);
    try { await api(`/admin/pages/${id}`, { method: 'PUT', body: { title, content } }); qc.invalidateQueries({ queryKey: ['admin', 'pages'] }); toast('صفحه ذخیره شد.'); }
    catch (ex) { toast((ex as Error).message, 'error'); } finally { setBusy(false); }
  };

  if (isLoading) return <div className="skeleton h-96 rounded-[var(--radius-card)]" />;
  if (!page) return <div className="card p-8 text-center text-sm text-muted">صفحه پیدا نشد. <Link to="/admin/pages" className="text-crema-600">بازگشت</Link></div>;

  return (
    <form onSubmit={save}>
      <PageHeader
        back={<Link to="/admin/pages" className="mb-1 inline-flex items-center gap-1 text-xs text-muted hover:text-crema-600"><ArrowRight className="size-3.5" /> صفحات</Link>}
        title={title || page.title}
        subtitle={<span dir="ltr">{pageUrl(page.slug)}</span>}
        actions={<>
          <a href={pageUrl(page.slug)} target="_blank" rel="noreferrer" className="btn-outline"><ExternalLink className="size-4" /> مشاهده</a>
          <button className="btn-primary" disabled={busy}>{busy ? <Spinner className="size-4" /> : <Save className="size-4" />} ذخیره</button>
        </>} />
      <div className="space-y-5">
        <Section><Field label="عنوان *"><input className="input text-base font-semibold" value={title} onChange={e => setTitle(e.target.value)} required /></Field></Section>
        <Section title="محتوا" description={page.slug === 'about' ? 'برای اعتمادسازی، معرفی مالک/تیم، نشانی فروشگاه و تصویر واقعی فروشگاه یا انبار را اضافه کنید. یادداشت‌های داخلی را اینجا ننویسید؛ هر متنی در این بخش عمومی است.' : 'این متن عمومی است و برای مشتریان نمایش داده می‌شود.'}>
          <HtmlEditor value={content} onChange={setContent} />
        </Section>
      </div>
    </form>
  );
}

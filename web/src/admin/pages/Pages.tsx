import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, FileText, Lock, Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';
import type { PageDoc } from '../../lib/types';
import { faDate } from '../../lib/format';
import { Empty, Field, Modal, Spinner, useSeo, useToast } from '../../components/ui';
import { PageHeader, TableSkeleton, useConfirm } from '../components/kit';

export const CORE_PAGES = ['about', 'shipping', 'returns', 'warranty', 'privacy'];
export const pageUrl = (slug: string) => (slug === 'about' ? '/about' : `/policies/${slug}`);

export default function Pages() {
  useSeo('صفحات');
  const nav = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const { data = [], isLoading } = useQuery({ queryKey: ['admin', 'pages'], queryFn: () => api<PageDoc[]>('/admin/pages') });
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [busy, setBusy] = useState(false);

  const create = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true);
    try {
      const r = await api<{ id: number }>('/admin/pages', { body: { title, slug, content: '' } });
      qc.invalidateQueries({ queryKey: ['admin', 'pages'] });
      setCreating(false); setTitle(''); setSlug('');
      nav(`/admin/pages/${r.id}`);
    } catch (ex) { toast((ex as Error).message, 'error'); } finally { setBusy(false); }
  };
  const remove = async (p: PageDoc) => {
    if (!(await confirm({ title: 'حذف صفحه', text: `«${p.title}» حذف شود؟` }))) return;
    try { await api(`/admin/pages/${p.id}`, { method: 'DELETE' }); qc.invalidateQueries({ queryKey: ['admin', 'pages'] }); toast('صفحه حذف شد.'); }
    catch (ex) { toast((ex as Error).message, 'error'); }
  };

  return (
    <div>
      <PageHeader title="صفحات ثابت" subtitle="درباره ما و صفحات قوانین (ارسال، بازگشت کالا، گارانتی، حریم خصوصی). لینک این صفحات در فوتر سایت قرار دارد."
        actions={<button className="btn-primary" onClick={() => setCreating(true)}><Plus className="size-4" /> صفحه جدید</button>} />
      <div className="card divide-y divide-line overflow-hidden">
        {isLoading ? <TableSkeleton cols={3} /> : !data.length ? <Empty icon={<FileText className="size-7" />} title="صفحه‌ای وجود ندارد" /> : data.map(p => {
          const core = CORE_PAGES.includes(p.slug);
          return (
            <div key={p.id} className="flex items-center gap-4 p-4 transition hover:bg-crema-50/50">
              <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-crema-100 text-crema-600"><FileText className="size-5" /></div>
              <Link to={`/admin/pages/${p.id}`} className="min-w-0 flex-1">
                <div className="flex items-center gap-2 font-semibold text-espresso-900">{p.title}{core && <Lock className="size-3.5 text-muted" aria-label="صفحه اصلی" />}</div>
                <div className="text-xs text-muted"><span dir="ltr">{pageUrl(p.slug)}</span> · ویرایش: {faDate(p.updatedAt)}</div>
              </Link>
              <div className="flex gap-0.5">
                {core && <a href={pageUrl(p.slug)} target="_blank" rel="noreferrer" className="btn-icon size-9" aria-label="مشاهده"><ExternalLink className="size-4" /></a>}
                <Link to={`/admin/pages/${p.id}`} className="btn-icon size-9" aria-label="ویرایش"><Pencil className="size-4" /></Link>
                {!core && <button onClick={() => remove(p)} className="btn-icon size-9 text-red-600 hover:bg-red-50" aria-label="حذف"><Trash2 className="size-4" /></button>}
              </div>
            </div>
          );
        })}
      </div>
      <Modal open={creating} onClose={() => setCreating(false)} title="صفحه جدید">
        <form onSubmit={create} className="space-y-4">
          <Field label="عنوان *"><input className="input" value={title} onChange={e => setTitle(e.target.value)} required autoFocus /></Field>
          <Field label="نامک *" hint={`آدرس: /policies/${slug || '…'}`}><input className="input" dir="ltr" value={slug} onChange={e => setSlug(e.target.value.toLowerCase().replace(/\s+/g, '-'))} required /></Field>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-outline" onClick={() => setCreating(false)}>انصراف</button>
            <button className="btn-primary" disabled={busy}>{busy && <Spinner className="size-4" />} ساخت و ویرایش</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CornerDownLeft, ExternalLink, FolderTree, Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';
import type { Category } from '../../lib/types';
import { faNum } from '../../lib/format';
import { Empty, Field, Modal, Spinner, useSeo, useToast } from '../../components/ui';
import { ImageField, PageHeader, TableSkeleton, useConfirm } from '../components/kit';
import { useAdminCategories } from './Products';

type Form = { id?: number; name: string; slug: string; parentId: string; description: string; image: string; sort: string };
const blank: Form = { name: '', slug: '', parentId: '', description: '', image: '', sort: '0' };

export default function Categories() {
  useSeo('دسته‌بندی‌ها');
  const { data: cats = [], isLoading } = useAdminCategories();
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const [form, setForm] = useState<Form | null>(null);
  const [busy, setBusy] = useState(false);

  const roots = cats.filter(c => !c.parentId);
  const children = (id: number) => cats.filter(c => c.parentId === id);
  const total = (c: Category) => c.count + children(c.id).reduce((s, x) => s + x.count, 0);

  const edit = (c: Category) => setForm({ id: c.id, name: c.name, slug: c.slug, parentId: c.parentId ? String(c.parentId) : '', description: c.description, image: c.image, sort: String(c.sort ?? 0) });

  const save = async (e: FormEvent) => {
    e.preventDefault(); if (!form) return;
    setBusy(true);
    try {
      const body = { ...form, parentId: form.parentId ? Number(form.parentId) : null, sort: Number(form.sort) || 0 };
      await api(form.id ? `/admin/categories/${form.id}` : '/admin/categories', { method: form.id ? 'PUT' : 'POST', body });
      qc.invalidateQueries({ queryKey: ['admin', 'categories'] });
      toast(form.id ? 'دسته ذخیره شد.' : 'دسته ساخته شد.');
      setForm(null);
    } catch (ex) { toast((ex as Error).message, 'error'); } finally { setBusy(false); }
  };

  const remove = async (c: Category) => {
    if (!(await confirm({ title: 'حذف دسته', text: `«${c.name}» حذف شود؟ زیردسته‌ها به سطح اول منتقل می‌شوند. دسته‌ای که محصول دارد حذف نمی‌شود.` }))) return;
    try { await api(`/admin/categories/${c.id}`, { method: 'DELETE' }); qc.invalidateQueries({ queryKey: ['admin', 'categories'] }); toast('دسته حذف شد.'); }
    catch (ex) { toast((ex as Error).message, 'error'); }
  };

  const Row = ({ c, child }: { c: Category; child?: boolean }) => (
    <div className={`flex items-center gap-3 px-4 py-3 transition hover:bg-crema-50/60 ${child ? 'pr-10' : ''}`}>
      {child && <CornerDownLeft className="size-4 shrink-0 -scale-x-100 text-crema-300" />}
      {c.image ? <img src={c.image} alt="" className="size-10 shrink-0 rounded-lg border border-line object-cover" /> : <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-crema-100 text-crema-600"><FolderTree className="size-4" /></div>}
      <div className="min-w-0 flex-1">
        <div className={child ? 'text-sm text-espresso-800' : 'text-sm font-bold text-espresso-900'}>{c.name}</div>
        <div className="truncate text-xs text-muted" dir="ltr">/category/{c.slug}</div>
      </div>
      <span className="badge bg-crema-100 text-crema-600">{faNum(child ? c.count : total(c))} محصول</span>
      <div className="flex gap-0.5">
        <a href={`/category/${c.slug}`} target="_blank" rel="noreferrer" className="btn-icon size-9" aria-label="مشاهده در سایت"><ExternalLink className="size-4" /></a>
        <button className="btn-icon size-9" onClick={() => edit(c)} aria-label="ویرایش"><Pencil className="size-4" /></button>
        <button className="btn-icon size-9 text-red-600 hover:bg-red-50" onClick={() => remove(c)} aria-label="حذف"><Trash2 className="size-4" /></button>
      </div>
    </div>
  );

  return (
    <div>
      <PageHeader title="دسته‌بندی‌ها" subtitle="حداکثر دو سطح؛ هر محصول فقط در یک دسته قرار می‌گیرد تا دسته تکراری ایجاد نشود."
        actions={<button className="btn-primary" onClick={() => setForm(blank)}><Plus className="size-4" /> دسته جدید</button>} />
      <div className="card divide-y divide-line overflow-hidden">
        {isLoading ? <TableSkeleton cols={3} /> : !roots.length ? (
          <Empty icon={<FolderTree className="size-7" />} title="دسته‌ای وجود ندارد" action={<button className="btn-primary btn-sm" onClick={() => setForm(blank)}>ساخت دسته</button>} />
        ) : roots.map(r => (
          <div key={r.id} className="divide-y divide-line/70">
            <Row c={r} />
            {children(r.id).map(c => <Row key={c.id} c={c} child />)}
          </div>
        ))}
      </div>

      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? 'ویرایش دسته' : 'دسته جدید'}>
        {form && (
          <form onSubmit={save} className="space-y-4">
            <Field label="نام *"><input className="input" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required autoFocus /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="نامک" hint="لاتین، مثلاً grinders"><input className="input" dir="ltr" value={form.slug} onChange={e => setForm({ ...form, slug: e.target.value })} /></Field>
              <Field label="دسته والد">
                <select className="input" value={form.parentId} onChange={e => setForm({ ...form, parentId: e.target.value })}>
                  <option value="">— سطح اول —</option>
                  {roots.filter(r => r.id !== form.id).map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
              </Field>
            </div>
            <Field label="توضیح" hint="بالای صفحه دسته نمایش داده می‌شود و برای سئو مهم است.">
              <textarea className="input" rows={3} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
            </Field>
            <ImageField value={form.image} onChange={v => setForm({ ...form, image: v })} label="تصویر دسته" />
            <Field label="ترتیب نمایش" hint="عدد کوچک‌تر اول نمایش داده می‌شود.">
              <input className="input w-28" type="number" dir="ltr" value={form.sort} onChange={e => setForm({ ...form, sort: e.target.value })} />
            </Field>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className="btn-outline" onClick={() => setForm(null)}>انصراف</button>
              <button className="btn-primary" disabled={busy}>{busy && <Spinner className="size-4" />} ذخیره</button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

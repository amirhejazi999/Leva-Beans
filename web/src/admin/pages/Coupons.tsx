import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, TicketPercent, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';
import type { Coupon } from '../../lib/types';
import { faDate, faNum, toEnDigits, toman } from '../../lib/format';
import { Empty, Field, Modal, Spinner, useSeo, useToast } from '../../components/ui';
import { PageHeader, TableSkeleton, Td, Th, Toggle, fromLocalInput, toLocalInput, useConfirm } from '../components/kit';

type Form = { id?: number; code: string; type: 'percent' | 'fixed'; value: string; minTotal: string; maxUses: string; expiresAt: string; active: boolean };
const blank: Form = { code: '', type: 'percent', value: '', minTotal: '0', maxUses: '', expiresAt: '', active: true };
const digits = (s: string) => toEnDigits(s).replace(/[^\d]/g, '');

export default function Coupons() {
  useSeo('کدهای تخفیف');
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const { data = [], isLoading } = useQuery({ queryKey: ['admin', 'coupons'], queryFn: () => api<Coupon[]>('/admin/coupons') });
  const [form, setForm] = useState<Form | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async (e: FormEvent) => {
    e.preventDefault(); if (!form) return;
    setBusy(true);
    try {
      const body = { ...form, value: Number(form.value), minTotal: Number(form.minTotal) || 0, maxUses: form.maxUses ? Number(form.maxUses) : null, expiresAt: fromLocalInput(form.expiresAt) };
      await api(form.id ? `/admin/coupons/${form.id}` : '/admin/coupons', { method: form.id ? 'PUT' : 'POST', body });
      qc.invalidateQueries({ queryKey: ['admin', 'coupons'] }); toast('کد تخفیف ذخیره شد.'); setForm(null);
    } catch (ex) { toast((ex as Error).message, 'error'); } finally { setBusy(false); }
  };
  const toggle = async (c: Coupon) => {
    try {
      await api(`/admin/coupons/${c.id}`, { method: 'PUT', body: { ...c, active: !c.active } });
      qc.invalidateQueries({ queryKey: ['admin', 'coupons'] }); toast(c.active ? 'کد غیرفعال شد.' : 'کد فعال شد.');
    } catch (ex) { toast((ex as Error).message, 'error'); }
  };
  const remove = async (c: Coupon) => {
    if (!(await confirm({ title: 'حذف کد تخفیف', text: `کد ${c.code} حذف شود؟` }))) return;
    try { await api(`/admin/coupons/${c.id}`, { method: 'DELETE' }); qc.invalidateQueries({ queryKey: ['admin', 'coupons'] }); toast('حذف شد.'); }
    catch (ex) { toast((ex as Error).message, 'error'); }
  };
  const expired = (c: Coupon) => !!c.expiresAt && new Date(c.expiresAt) < new Date();

  return (
    <div>
      <PageHeader title="کدهای تخفیف" actions={<button className="btn-primary" onClick={() => setForm(blank)}><Plus className="size-4" /> کد جدید</button>} />
      <div className="card overflow-hidden">
        {isLoading ? <TableSkeleton /> : !data.length ? (
          <Empty icon={<TicketPercent className="size-7" />} title="کد تخفیفی ساخته نشده" action={<button className="btn-primary btn-sm" onClick={() => setForm(blank)}>ساخت کد</button>} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="border-b border-line bg-crema-50/60"><tr><Th>کد</Th><Th>تخفیف</Th><Th>حداقل خرید</Th><Th>استفاده</Th><Th>انقضا</Th><Th>فعال</Th><Th className="w-24" /></tr></thead>
              <tbody className="divide-y divide-line">
                {data.map(c => (
                  <tr key={c.id} className="hover:bg-crema-50/50">
                    <Td><span className="rounded-lg bg-crema-100 px-2 py-1 font-mono font-bold text-espresso-900" dir="ltr">{c.code}</span></Td>
                    <Td className="font-semibold">{c.type === 'percent' ? `${faNum(c.value)}٪` : toman(c.value)}</Td>
                    <Td className="text-muted">{c.minTotal ? toman(c.minTotal) : '—'}</Td>
                    <Td className="text-muted">{faNum(c.used)}{c.maxUses != null && ` از ${faNum(c.maxUses)}`}</Td>
                    <Td className={expired(c) ? 'text-red-600' : 'text-muted'}>{c.expiresAt ? `${faDate(c.expiresAt)}${expired(c) ? ' (منقضی)' : ''}` : 'بدون انقضا'}</Td>
                    <Td><Toggle checked={c.active} onChange={() => toggle(c)} /></Td>
                    <Td>
                      <div className="flex justify-end gap-0.5">
                        <button className="btn-icon size-9" aria-label="ویرایش" onClick={() => setForm({ id: c.id, code: c.code, type: c.type, value: String(c.value), minTotal: String(c.minTotal), maxUses: c.maxUses == null ? '' : String(c.maxUses), expiresAt: toLocalInput(c.expiresAt), active: c.active })}><Pencil className="size-4" /></button>
                        <button className="btn-icon size-9 text-red-600 hover:bg-red-50" aria-label="حذف" onClick={() => remove(c)}><Trash2 className="size-4" /></button>
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? 'ویرایش کد تخفیف' : 'کد تخفیف جدید'}>
        {form && (
          <form onSubmit={save} className="space-y-4">
            <Field label="کد *" hint="حروف لاتین بزرگ، عدد، خط تیره؛ مثلاً YALDA1405">
              <input className="input font-mono uppercase" dir="ltr" value={form.code} onChange={e => setForm({ ...form, code: e.target.value.toUpperCase().replace(/\s/g, '') })} required autoFocus />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="نوع">
                <select className="input" value={form.type} onChange={e => setForm({ ...form, type: e.target.value as Form['type'] })}>
                  <option value="percent">درصدی</option>
                  <option value="fixed">مبلغ ثابت (تومان)</option>
                </select>
              </Field>
              <Field label={form.type === 'percent' ? 'درصد *' : 'مبلغ (تومان) *'}>
                <input className="input tabular-nums" dir="ltr" inputMode="numeric" value={form.value} onChange={e => setForm({ ...form, value: digits(e.target.value) })} required />
              </Field>
              <Field label="حداقل مبلغ خرید (تومان)">
                <input className="input tabular-nums" dir="ltr" inputMode="numeric" value={form.minTotal} onChange={e => setForm({ ...form, minTotal: digits(e.target.value) })} />
              </Field>
              <Field label="حداکثر دفعات استفاده" hint="خالی = نامحدود">
                <input className="input tabular-nums" dir="ltr" inputMode="numeric" value={form.maxUses} onChange={e => setForm({ ...form, maxUses: digits(e.target.value) })} />
              </Field>
            </div>
            <Field label="تاریخ انقضا" hint="خالی = بدون انقضا">
              <input type="datetime-local" className="input" dir="ltr" value={form.expiresAt} onChange={e => setForm({ ...form, expiresAt: e.target.value })} />
            </Field>
            <Toggle checked={form.active} onChange={v => setForm({ ...form, active: v })} label="فعال" />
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

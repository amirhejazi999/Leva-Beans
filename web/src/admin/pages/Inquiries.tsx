import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Inbox, MapPin, MessageCircle, Phone, Trash2 } from 'lucide-react';
import { api, qs } from '../../lib/api';
import type { Inquiry } from '../../lib/types';
import { cx, faDate, faNum, telHref, waHref } from '../../lib/format';
import { Empty, useSeo, useToast } from '../../components/ui';
import { PageHeader, Tabs, phoneToIntl, useConfirm } from '../components/kit';

const STATUS: Record<Inquiry['status'], { label: string; cls: string }> = {
  new: { label: 'جدید', cls: 'bg-violet-50 text-violet-700 ring-1 ring-violet-200' },
  in_progress: { label: 'در حال پیگیری', cls: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200' },
  done: { label: 'انجام‌شده', cls: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200' },
};

const NEEDS: Record<string, string> = { machine: 'دستگاه اسپرسو', grinder: 'آسیاب', beans: 'دان قهوه', powders: 'پودر نوشیدنی', tools: 'ابزار باریستا', training: 'آموزش باریستا' };

function MetaView({ meta }: { meta: Record<string, unknown> }) {
  const entries = Object.entries(meta).filter(([, v]) => v != null && v !== '' && !(Array.isArray(v) && !v.length));
  if (!entries.length) return null;
  const label = (k: string) => ({ monthlyKg: 'مصرف ماهانه دان (کیلو)', needs: 'نیازها', budget: 'بودجه', businessType: 'نوع کسب‌وکار', subject: 'موضوع' } as Record<string, string>)[k] || k;
  return (
    <dl className="mt-3 flex flex-wrap gap-2">
      {entries.map(([k, v]) => (
        <div key={k} className="rounded-lg bg-crema-50 px-2.5 py-1.5 text-xs">
          <dt className="inline text-muted">{label(k)}: </dt>
          <dd className="inline font-semibold text-espresso-900">{Array.isArray(v) ? v.map(x => NEEDS[String(x)] || String(x)).join('، ') : String(v)}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function Inquiries() {
  useSeo('درخواست‌ها');
  const [type, setType] = useState<Inquiry['type']>('wholesale');
  const [status, setStatus] = useState<'' | Inquiry['status']>('');
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const { data: all = [] } = useQuery({ queryKey: ['admin', 'inquiries', 'all'], queryFn: () => api<Inquiry[]>('/admin/inquiries') });
  const { data = [], isLoading } = useQuery({ queryKey: ['admin', 'inquiries', type, status], queryFn: () => api<Inquiry[]>(`/admin/inquiries${qs({ type, status })}`) });
  const newCount = (t: Inquiry['type']) => all.filter(i => i.type === t && i.status === 'new').length;

  const setSt = async (i: Inquiry, s: Inquiry['status']) => {
    try { await api(`/admin/inquiries/${i.id}`, { method: 'PATCH', body: { status: s } }); qc.invalidateQueries({ queryKey: ['admin'] }); toast('وضعیت به‌روز شد.'); }
    catch (e) { toast((e as Error).message, 'error'); }
  };
  const remove = async (i: Inquiry) => {
    if (!(await confirm({ title: 'حذف درخواست', text: `درخواست «${i.name}» حذف شود؟` }))) return;
    try { await api(`/admin/inquiries/${i.id}`, { method: 'DELETE' }); qc.invalidateQueries({ queryKey: ['admin'] }); toast('حذف شد.'); }
    catch (e) { toast((e as Error).message, 'error'); }
  };

  return (
    <div>
      <PageHeader title="درخواست‌ها" subtitle="استعلام‌های خرید عمده کافه‌ها و پیام‌های فرم تماس" />
      <Tabs value={type} onChange={setType} items={[
        { value: 'wholesale', label: 'خرید عمده و همکاری', count: newCount('wholesale') },
        { value: 'contact', label: 'پیام‌های تماس', count: newCount('contact') },
      ]} />
      <div className="mb-4 flex flex-wrap gap-1.5">
        {([['', 'همه'], ['new', 'جدید'], ['in_progress', 'در حال پیگیری'], ['done', 'انجام‌شده']] as const).map(([v, l]) => (
          <button key={v} className={cx('chip h-7 text-xs', status === v && 'chip-active')} onClick={() => setStatus(v)}>{l}</button>
        ))}
      </div>
      {isLoading ? <div className="space-y-3">{[0, 1].map(i => <div key={i} className="skeleton h-36 rounded-[var(--radius-card)]" />)}</div> : !data.length ? (
        <div className="card"><Empty icon={<Inbox className="size-7" />} title="درخواستی وجود ندارد" text={type === 'wholesale' ? 'فرم «خرید عمده و همکاری با کافه‌ها» در سایت، درخواست‌ها را اینجا ثبت می‌کند.' : 'پیام‌های فرم تماس با ما اینجا نمایش داده می‌شوند.'} /></div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {data.map(i => (
            <article key={i.id} className={cx('card flex flex-col p-5', i.status === 'new' && 'ring-2 ring-violet-200')}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-bold text-espresso-900">{i.name}</div>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
                    {i.business && <span className="inline-flex items-center gap-1"><Building2 className="size-3.5" />{i.business}</span>}
                    {i.city && <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" />{i.city}</span>}
                    <span>{faDate(i.createdAt, true)}</span>
                  </div>
                </div>
                <span className={cx('badge shrink-0', STATUS[i.status].cls)}>{STATUS[i.status].label}</span>
              </div>
              {i.message && <p className="mt-3 whitespace-pre-line text-sm leading-7 text-espresso-800">{i.message}</p>}
              <MetaView meta={i.meta} />
              <div className="min-h-4 flex-1" />
              <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
                <a href={telHref(i.phone)} className="btn-outline btn-sm"><Phone className="size-4" /> <span dir="ltr">{i.phone}</span></a>
                <a href={waHref(phoneToIntl(i.phone), `سلام ${i.name}، از لوا کافی تماس می‌گیریم.`)} target="_blank" rel="noreferrer" className="btn-outline btn-sm"><MessageCircle className="size-4" /> واتساپ</a>
                <select className="input h-9 w-auto text-xs" value={i.status} onChange={e => setSt(i, e.target.value as Inquiry['status'])} aria-label="وضعیت درخواست">
                  {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </select>
                <button className="btn-icon size-9 mr-auto text-red-600 hover:bg-red-50" onClick={() => remove(i)} aria-label="حذف"><Trash2 className="size-4" /></button>
              </div>
            </article>
          ))}
        </div>
      )}
      {data.length > 0 && <p className="mt-4 text-center text-xs text-muted">{faNum(data.length)} مورد</p>}
    </div>
  );
}

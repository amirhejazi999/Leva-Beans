import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BadgeCheck, Check, ExternalLink, MessageSquareText, Reply, Trash2, X } from 'lucide-react';
import { api, qs } from '../../lib/api';
import type { Review } from '../../lib/types';
import { cx, faDate } from '../../lib/format';
import { Empty, Modal, Spinner, Stars, useSeo, useToast } from '../../components/ui';
import { PageHeader, Tabs, useConfirm } from '../components/kit';
import { useStats } from '../AdminLayout';

type St = Review['status'];

export default function Reviews() {
  useSeo('نظرات');
  const [status, setStatus] = useState<St>('pending');
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const { data: stats } = useStats();
  const { data = [], isLoading } = useQuery({ queryKey: ['admin', 'reviews', status], queryFn: () => api<Review[]>(`/admin/reviews${qs({ status })}`) });
  const [replying, setReplying] = useState<Review | null>(null);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);

  const patch = async (r: Review, body: Partial<Pick<Review, 'status' | 'reply'>>, msg: string) => {
    try { await api(`/admin/reviews/${r.id}`, { method: 'PATCH', body }); qc.invalidateQueries({ queryKey: ['admin'] }); toast(msg); }
    catch (e) { toast((e as Error).message, 'error'); }
  };
  const remove = async (r: Review) => {
    if (!(await confirm({ title: 'حذف نظر', text: 'این نظر برای همیشه حذف می‌شود. برای مخفی کردن، «رد» را انتخاب کنید.' }))) return;
    try { await api(`/admin/reviews/${r.id}`, { method: 'DELETE' }); qc.invalidateQueries({ queryKey: ['admin'] }); toast('نظر حذف شد.'); }
    catch (e) { toast((e as Error).message, 'error'); }
  };
  const sendReply = async () => {
    if (!replying) return;
    setBusy(true);
    await patch(replying, { reply: reply.trim(), ...(replying.status === 'pending' ? { status: 'approved' as const } : {}) }, 'پاسخ ثبت شد.');
    setBusy(false); setReplying(null);
  };

  return (
    <div>
      <PageHeader title="نظرات مشتریان" subtitle="فقط نظرات تأییدشده در سایت نمایش داده می‌شوند. امتیاز محصول از همین نظرات واقعی محاسبه می‌شود." />
      <Tabs value={status} onChange={setStatus} items={[
        { value: 'pending', label: 'در انتظار تأیید', count: stats?.pendingReviews },
        { value: 'approved', label: 'تأییدشده' },
        { value: 'rejected', label: 'ردشده' },
      ]} />
      {isLoading ? <div className="space-y-3">{[0, 1, 2].map(i => <div key={i} className="skeleton h-32 rounded-[var(--radius-card)]" />)}</div> : !data.length ? (
        <div className="card"><Empty icon={<MessageSquareText className="size-7" />} title={status === 'pending' ? 'نظری در انتظار تأیید نیست' : 'نظری وجود ندارد'} text="نظرات خریداران پس از ثبت در صفحه محصول اینجا نمایش داده می‌شوند." /></div>
      ) : (
        <div className="space-y-3">
          {data.map(r => (
            <article key={r.id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-espresso-900">{r.name}</span>
                    {r.verifiedBuyer && <span className="badge bg-emerald-50 text-emerald-700"><BadgeCheck className="size-3.5" /> خریدار تأییدشده</span>}
                    <Stars value={r.rating} />
                  </div>
                  <a href={`/product/${r.productSlug}`} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs text-crema-600 hover:underline">
                    {r.productName} <ExternalLink className="size-3" />
                  </a>
                </div>
                <span className="text-xs text-muted">{faDate(r.createdAt, true)}</span>
              </div>
              <p className="mt-3 whitespace-pre-line text-sm leading-7 text-espresso-800">{r.body}</p>
              {r.reply && (
                <div className="mt-3 rounded-xl border-s-4 border-crema-400 bg-crema-50 px-4 py-2.5 text-sm leading-7">
                  <span className="text-xs font-bold text-crema-600">پاسخ لوا کافی: </span>{r.reply}
                </div>
              )}
              <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3">
                {r.status !== 'approved' && <button className="btn-sm btn bg-emerald-600 text-white hover:bg-emerald-700" onClick={() => patch(r, { status: 'approved' }, 'نظر تأیید و منتشر شد.')}><Check className="size-4" /> تأیید</button>}
                {r.status !== 'rejected' && <button className="btn-outline btn-sm" onClick={() => patch(r, { status: 'rejected' }, 'نظر رد شد.')}><X className="size-4" /> رد</button>}
                <button className="btn-outline btn-sm" onClick={() => { setReplying(r); setReply(r.reply); }}><Reply className="size-4" /> {r.reply ? 'ویرایش پاسخ' : 'پاسخ'}</button>
                <button className={cx('btn-ghost btn-sm text-red-600 hover:bg-red-50 mr-auto')} onClick={() => remove(r)}><Trash2 className="size-4" /> حذف</button>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal open={!!replying} onClose={() => setReplying(null)} title="پاسخ به نظر">
        {replying && (
          <div>
            <p className="mb-3 rounded-xl bg-crema-50 p-3 text-sm leading-7 text-muted">{replying.body}</p>
            <textarea className="input" rows={4} value={reply} onChange={e => setReply(e.target.value)} placeholder="پاسخ شما زیر نظر مشتری نمایش داده می‌شود…" aria-label="متن پاسخ" autoFocus />
            {replying.status === 'pending' && <p className="mt-2 text-xs text-muted">با ثبت پاسخ، نظر هم تأیید و منتشر می‌شود.</p>}
            <div className="mt-4 flex justify-end gap-2">
              <button className="btn-outline" onClick={() => setReplying(null)}>انصراف</button>
              <button className="btn-primary" onClick={sendReply} disabled={busy}>{busy && <Spinner className="size-4" />} ثبت پاسخ</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

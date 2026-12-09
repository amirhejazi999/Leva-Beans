import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, ArrowLeft, ImagePlus, Link2, Trash2, Upload, X, Star } from 'lucide-react';
import { api } from '../../lib/api';
import { cx } from '../../lib/format';
import type { OrderStatus } from '../../lib/types';
import { ORDER_STATUS_LABEL } from '../../lib/types';
import { Modal, Spinner, useToast } from '../../components/ui';

/* ---------- page header ---------- */
export function PageHeader({ title, subtitle, actions, back }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; back?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 print:hidden">
      <div className="min-w-0">
        {back}
        <h1 className="text-xl font-extrabold text-espresso-900 sm:text-2xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Section({ title, description, children, actions, className }: { title?: ReactNode; description?: ReactNode; children: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <section className={cx('card p-5 sm:p-6', className)}>
      {(title || actions) && (
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            {title && <h2 className="text-base font-bold text-espresso-900">{title}</h2>}
            {description && <p className="mt-1 text-xs leading-6 text-muted">{description}</p>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

/* ---------- toggle switch ---------- */
export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label?: ReactNode; disabled?: boolean }) {
  return (
    <label className={cx('inline-flex cursor-pointer select-none items-center gap-2.5', disabled && 'pointer-events-none opacity-50')}>
      <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
        className={cx('relative h-6 w-11 shrink-0 rounded-full transition', checked ? 'bg-emerald-600' : 'bg-crema-200')}>
        <span className={cx('absolute top-0.5 size-5 rounded-full bg-white shadow transition-all', checked ? 'right-[1.375rem]' : 'right-0.5')} />
      </button>
      {label && <span className="text-sm text-espresso-800">{label}</span>}
    </label>
  );
}

/* ---------- tabs ---------- */
export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { value: T; label: ReactNode; count?: number }[] }) {
  return (
    <div className="scrollbar-none -mx-1 mb-4 flex gap-1.5 overflow-x-auto px-1 pb-1 print:hidden" role="tablist">
      {items.map(it => (
        <button key={it.value} role="tab" aria-selected={value === it.value} onClick={() => onChange(it.value)}
          className={cx('chip shrink-0', value === it.value && 'chip-active')}>
          {it.label}
          {it.count != null && it.count > 0 && (
            <span className={cx('rounded-full px-1.5 text-[11px] font-bold', value === it.value ? 'bg-crema-500 text-espresso-950' : 'bg-crema-100 text-crema-600')}>
              {new Intl.NumberFormat('fa-IR').format(it.count)}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

/* ---------- order status badge ---------- */
export const STATUS_STYLE: Record<OrderStatus, string> = {
  pending_payment: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
  failed: 'bg-red-50 text-red-700 ring-1 ring-red-200',
  paid: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200',
  processing: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200',
  shipped: 'bg-violet-50 text-violet-700 ring-1 ring-violet-200',
  delivered: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  cancelled: 'bg-stone-100 text-stone-600 ring-1 ring-stone-200',
  refunded: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200',
};
export const StatusBadge = ({ status }: { status: OrderStatus }) => (
  <span className={cx('badge', STATUS_STYLE[status])}>{ORDER_STATUS_LABEL[status]}</span>
);

/* ---------- confirm dialog ---------- */
type ConfirmOpts = { title: string; text?: ReactNode; confirmLabel?: string; danger?: boolean };
const ConfirmCtx = createContext<(o: ConfirmOpts) => Promise<boolean>>(async () => false);
export const useConfirm = () => useContext(ConfirmCtx);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<(ConfirmOpts & { resolve: (v: boolean) => void }) | null>(null);
  const confirm = useCallback((o: ConfirmOpts) => new Promise<boolean>(resolve => setState({ ...o, resolve })), []);
  const close = (v: boolean) => { state?.resolve(v); setState(null); };
  return (
    <ConfirmCtx.Provider value={confirm}>
      {children}
      <Modal open={!!state} onClose={() => close(false)} title={state?.title}>
        {state?.text && <p className="text-sm leading-7 text-muted">{state.text}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <button className="btn-outline" onClick={() => close(false)}>انصراف</button>
          <button className={state?.danger === false ? 'btn-primary' : 'btn-danger'} onClick={() => close(true)} autoFocus>
            {state?.confirmLabel || 'حذف'}
          </button>
        </div>
      </Modal>
    </ConfirmCtx.Provider>
  );
}

/* ---------- uploads ---------- */
export async function uploadFiles(files: FileList | File[]): Promise<string[]> {
  const fd = new FormData();
  Array.from(files).forEach(f => fd.append('files', f));
  const r = await api<{ urls: string[] }>('/admin/upload', { body: fd, admin: true });
  return r.urls;
}

export function ImagesField({ value, onChange, max = 12 }: { value: string[]; onChange: (v: string[]) => void; max?: number }) {
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState('');
  const [drag, setDrag] = useState(false);

  const add = async (files: FileList | File[] | null) => {
    if (!files || !files.length) return;
    setBusy(true);
    try {
      const urls = await uploadFiles(files);
      onChange([...value, ...urls].slice(0, max));
      toast(`${new Intl.NumberFormat('fa-IR').format(urls.length)} تصویر بارگذاری شد.`);
    } catch (e) { toast((e as Error).message, 'error'); } finally { setBusy(false); if (input.current) input.current.value = ''; }
  };
  const move = (i: number, d: -1 | 1) => {
    const j = i + d; if (j < 0 || j >= value.length) return;
    const n = [...value]; [n[i], n[j]] = [n[j], n[i]]; onChange(n);
  };
  const addUrl = () => {
    const u = url.trim();
    if (!/^(https?:\/\/|\/uploads\/)/.test(u)) { toast('آدرس تصویر باید با http یا /uploads شروع شود.', 'error'); return; }
    onChange([...value, u].slice(0, max)); setUrl('');
  };

  return (
    <div>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-5">
        {value.map((src, i) => (
          <div key={src + i} className="group relative aspect-square overflow-hidden rounded-xl border border-line bg-crema-50">
            <img src={src} alt="" className="size-full object-contain" loading="lazy" />
            {i === 0 && <span className="badge absolute right-1.5 top-1.5 bg-espresso-900 text-crema-50"><Star className="size-3" />کاور</span>}
            <div className="absolute inset-x-0 bottom-0 flex justify-between bg-gradient-to-t from-espresso-950/70 to-transparent p-1.5 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
              <div className="flex gap-1">
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="grid size-7 place-items-center rounded-lg bg-white/90 text-espresso-900 disabled:opacity-40" aria-label="جابه‌جایی به راست"><ArrowRight className="size-4" /></button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === value.length - 1} className="grid size-7 place-items-center rounded-lg bg-white/90 text-espresso-900 disabled:opacity-40" aria-label="جابه‌جایی به چپ"><ArrowLeft className="size-4" /></button>
              </div>
              <button type="button" onClick={() => onChange(value.filter((_, k) => k !== i))} className="grid size-7 place-items-center rounded-lg bg-red-600 text-white" aria-label="حذف تصویر"><Trash2 className="size-4" /></button>
            </div>
          </div>
        ))}
        {value.length < max && (
          <button type="button" onClick={() => input.current?.click()}
            onDragOver={e => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
            onDrop={e => { e.preventDefault(); setDrag(false); add(e.dataTransfer.files); }}
            className={cx('flex aspect-square flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed text-xs text-muted transition hover:border-crema-400 hover:text-crema-600',
              drag ? 'border-crema-500 bg-crema-50' : 'border-line')}>
            {busy ? <Spinner /> : <ImagePlus className="size-6" />}
            <span>{busy ? 'در حال بارگذاری…' : 'افزودن تصویر'}</span>
          </button>
        )}
      </div>
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={e => add(e.target.files)} />
      <div className="mt-3 flex gap-2">
        <div className="relative flex-1">
          <Link2 className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input className="input pr-9" dir="ltr" placeholder="https://… یا /uploads/…" value={url} onChange={e => setUrl(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addUrl(); } }} aria-label="آدرس تصویر" />
        </div>
        <button type="button" className="btn-outline" onClick={addUrl} disabled={!url.trim()}>افزودن آدرس</button>
      </div>
      <p className="mt-2 text-xs text-muted">اولین تصویر به‌عنوان کاور استفاده می‌شود. حداکثر حجم هر فایل ۵ مگابایت.</p>
    </div>
  );
}

export function ImageField({ value, onChange, label = 'تصویر' }: { value: string; onChange: (v: string) => void; label?: string }) {
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const pick = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try { const [u] = await uploadFiles([files[0]]); onChange(u); } catch (e) { toast((e as Error).message, 'error'); } finally { setBusy(false); }
  };
  return (
    <div>
      <span className="label">{label}</span>
      <div className="flex items-start gap-3">
        <div className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-xl border border-line bg-crema-50">
          {value ? <img src={value} alt="" className="size-full object-cover" /> : <ImagePlus className="size-6 text-muted" />}
        </div>
        <div className="flex-1 space-y-2">
          <input className="input" dir="ltr" value={value} onChange={e => onChange(e.target.value)} placeholder="https://…" aria-label={`آدرس ${label}`} />
          <div className="flex gap-2">
            <button type="button" className="btn-outline btn-sm" onClick={() => input.current?.click()} disabled={busy}>
              {busy ? <Spinner className="size-4" /> : <Upload className="size-4" />} بارگذاری
            </button>
            {value && <button type="button" className="btn-ghost btn-sm text-red-600" onClick={() => onChange('')}><X className="size-4" /> حذف</button>}
          </div>
        </div>
      </div>
      <input ref={input} type="file" accept="image/*" hidden onChange={e => pick(e.target.files)} />
    </div>
  );
}

/* ---------- tag input ---------- */
export function TagInput({ value, onChange, placeholder }: { value: string[]; onChange: (v: string[]) => void; placeholder?: string }) {
  const [text, setText] = useState('');
  const commit = () => {
    const parts = text.split(/[،,]/).map(s => s.trim()).filter(Boolean).filter(s => !value.includes(s));
    if (parts.length) onChange([...value, ...parts]);
    setText('');
  };
  return (
    <div className="flex min-h-11 flex-wrap items-center gap-1.5 rounded-xl border border-line bg-white px-2 py-1.5 focus-within:border-crema-500 focus-within:ring-4 focus-within:ring-crema-200/60">
      {value.map(t => (
        <span key={t} className="inline-flex items-center gap-1 rounded-lg bg-crema-100 px-2 py-1 text-xs text-espresso-800">
          {t}
          <button type="button" onClick={() => onChange(value.filter(x => x !== t))} aria-label={`حذف ${t}`}><X className="size-3.5" /></button>
        </span>
      ))}
      <input className="min-w-28 flex-1 bg-transparent px-1 text-sm outline-none" value={text} placeholder={placeholder}
        onChange={e => setText(e.target.value)} onBlur={commit}
        onKeyDown={e => {
          if (e.key === 'Enter' || e.key === ',' || e.key === '،') { e.preventDefault(); commit(); }
          else if (e.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1));
        }} />
    </div>
  );
}

/* ---------- misc ---------- */
export const TableSkeleton = ({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) => (
  <div className="space-y-3 p-5">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="flex gap-4">
        {Array.from({ length: cols }).map((__, j) => <div key={j} className={cx('skeleton h-5', j === 0 ? 'w-10' : 'flex-1')} />)}
      </div>
    ))}
  </div>
);

export const Th = ({ children, className }: { children?: ReactNode; className?: string }) => (
  <th className={cx('whitespace-nowrap px-4 py-3 text-start text-xs font-bold text-muted', className)}>{children}</th>
);
export const Td = ({ children, className }: { children?: ReactNode; className?: string }) => (
  <td className={cx('px-4 py-3 align-middle', className)}>{children}</td>
);

export function CharCount({ value, max }: { value: string; max: number }) {
  const n = value.length;
  return <span className={cx('text-xs tabular-nums', n > max ? 'text-red-600' : n > max * 0.85 ? 'text-amber-600' : 'text-muted')}>{new Intl.NumberFormat('fa-IR').format(n)} / {new Intl.NumberFormat('fa-IR').format(max)}</span>;
}

/** ISO/SQLite UTC string → value for <input type="datetime-local"> in local time. */
export function toLocalInput(s: string | null | undefined) {
  if (!s) return '';
  const d = new Date(s.includes('T') ? s : s.replace(' ', 'T') + 'Z');
  if (isNaN(+d)) return '';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
export const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : null);
export const toSqlUtc = (v: string) => (v ? new Date(v).toISOString().replace('T', ' ').slice(0, 19) : '');

/** 09xxxxxxxxx → 989xxxxxxxxx for wa.me links */
export const phoneToIntl = (p: string) => p.replace(/\D/g, '').replace(/^0/, '98');

export const numOrEmpty = (v: number | null | undefined) => (v == null ? '' : String(v));

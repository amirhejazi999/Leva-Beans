import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import DOMPurify from 'dompurify';
import { CheckCircle2, AlertCircle, X, Loader2, Star, ChevronRight, ChevronLeft } from 'lucide-react';
import { cx, faNum } from '../lib/format';

/* ---------- Toasts ---------- */
type Toast = { id: number; kind: 'success' | 'error'; text: string };
const ToastCtx = createContext<(text: string, kind?: Toast['kind']) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((text: string, kind: Toast['kind'] = 'success') => {
    const id = Date.now() + Math.random();
    setItems(s => [...s, { id, kind, text }]);
    setTimeout(() => setItems(s => s.filter(t => t.id !== id)), 3800);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[100] flex flex-col items-center gap-2 px-4" aria-live="polite">
        {items.map(t => (
          <div key={t.id} className={cx('pointer-events-auto flex max-w-md items-center gap-2.5 rounded-2xl px-4 py-3 text-sm shadow-[var(--shadow-lift)] animate-fade-up',
            t.kind === 'success' ? 'bg-espresso-900 text-crema-50' : 'bg-red-600 text-white')}>
            {t.kind === 'success' ? <CheckCircle2 className="size-5 shrink-0 text-crema-300" /> : <AlertCircle className="size-5 shrink-0" />}
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/* ---------- Modal / Drawer ---------- */
export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-espresso-950/50 backdrop-blur-[2px]" onClick={onClose} />
      <div className={cx('relative max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-[var(--shadow-lift)] sm:rounded-3xl sm:p-6 animate-fade-up', wide ? 'sm:max-w-3xl' : 'sm:max-w-lg')}>
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-lg font-bold text-espresso-900">{title}</h2>
          <button className="btn-icon -me-2" onClick={onClose} aria-label="بستن"><X className="size-5" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Drawer({ open, onClose, title, children, side = 'left' }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; side?: 'left' | 'right' }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [open, onClose]);
  return (
    <div className={cx('fixed inset-0 z-[80]', !open && 'pointer-events-none')} aria-hidden={!open}>
      <div className={cx('absolute inset-0 bg-espresso-950/40 transition-opacity', open ? 'opacity-100' : 'opacity-0')} onClick={onClose} />
      <aside className={cx('absolute top-0 flex h-full w-[min(26rem,92vw)] flex-col bg-white shadow-[var(--shadow-lift)] transition-transform duration-300',
        side === 'left' ? 'left-0' : 'right-0',
        open ? 'translate-x-0' : side === 'left' ? '-translate-x-full' : 'translate-x-full')}>
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-base font-bold text-espresso-900">{title}</h2>
          <button className="btn-icon -me-2" onClick={onClose} aria-label="بستن"><X className="size-5" /></button>
        </div>
        <div className="flex-1 overflow-y-auto">{children}</div>
      </aside>
    </div>
  );
}

/* ---------- small pieces ---------- */
export const Spinner = ({ className }: { className?: string }) => <Loader2 className={cx('size-5 animate-spin', className)} />;

export function Field({ label, error, hint, children, className }: { label?: ReactNode; error?: string | null; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cx('block', className)}>
      {label && <span className="label">{label}</span>}
      {children}
      {error ? <span className="mt-1 block text-xs text-red-600">{error}</span> : hint ? <span className="mt-1 block text-xs text-muted">{hint}</span> : null}
    </label>
  );
}

export function Stars({ value, size = 'sm' }: { value: number; size?: 'sm' | 'md' }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`امتیاز ${faNum(value)} از ۵`}>
      {[1, 2, 3, 4, 5].map(i => (
        <Star key={i} className={cx(size === 'sm' ? 'size-3.5' : 'size-5', i <= Math.round(value) ? 'fill-crema-500 text-crema-500' : 'text-crema-200')} />
      ))}
    </span>
  );
}

export function StarInput({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const [hover, setHover] = useState(0);
  return (
    <div className="flex gap-1" onMouseLeave={() => setHover(0)} role="radiogroup" aria-label="امتیاز">
      {[1, 2, 3, 4, 5].map(i => (
        <button type="button" key={i} role="radio" aria-checked={value === i} aria-label={`${faNum(i)} ستاره`}
          onMouseEnter={() => setHover(i)} onClick={() => onChange(i)} className="p-0.5">
          <Star className={cx('size-7 transition', i <= (hover || value) ? 'fill-crema-500 text-crema-500' : 'text-crema-200')} />
        </button>
      ))}
    </div>
  );
}

export function Html({ html, className }: { html: string; className?: string }) {
  const clean = DOMPurify.sanitize(html, { ADD_ATTR: ['target'] });
  return <div className={cx('prose-leva', className)} dangerouslySetInnerHTML={{ __html: clean }} />;
}

export function Empty({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      {icon && <div className="mb-4 grid size-16 place-items-center rounded-2xl bg-crema-100 text-crema-600">{icon}</div>}
      <h3 className="text-base font-bold text-espresso-900">{title}</h3>
      {text && <p className="mt-1.5 max-w-sm text-sm leading-7 text-muted">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Pagination({ page, pages, onChange }: { page: number; pages: number; onChange: (p: number) => void }) {
  if (pages <= 1) return null;
  const nums: (number | '…')[] = [];
  for (let i = 1; i <= pages; i++) {
    if (i === 1 || i === pages || Math.abs(i - page) <= 1) nums.push(i);
    else if (nums[nums.length - 1] !== '…') nums.push('…');
  }
  return (
    <nav className="flex items-center justify-center gap-1.5" aria-label="صفحه‌بندی">
      <button className="btn-icon disabled:opacity-40" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="صفحه قبل"><ChevronRight className="size-5" /></button>
      {nums.map((n, i) => n === '…'
        ? <span key={i} className="px-1 text-muted">…</span>
        : <button key={i} onClick={() => onChange(n)} aria-current={n === page ? 'page' : undefined}
          className={cx('size-10 rounded-xl text-sm font-semibold transition', n === page ? 'bg-espresso-900 text-crema-50' : 'hover:bg-crema-100 text-espresso-800')}>{faNum(n)}</button>)}
      <button className="btn-icon disabled:opacity-40" disabled={page >= pages} onClick={() => onChange(page + 1)} aria-label="صفحه بعد"><ChevronLeft className="size-5" /></button>
    </nav>
  );
}

/** Sets document title + meta description for the current page. */
export function useSeo(title?: string, description?: string) {
  useEffect(() => {
    if (title) document.title = title.includes('لوا کافی') ? title : `${title} | لوا کافی`;
    if (description) {
      let m = document.querySelector<HTMLMetaElement>('meta[name="description"]');
      if (!m) { m = document.createElement('meta'); m.name = 'description'; document.head.appendChild(m); }
      m.content = description;
    }
  }, [title, description]);
}

export function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

export function useClickOutside<T extends HTMLElement>(onOutside: () => void) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onOutside(); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [onOutside]);
  return ref;
}

import { useRef, useState } from 'react';
import { Bold, Heading2, Heading3, Link2, List, ListOrdered, Pilcrow, Quote, ImagePlus } from 'lucide-react';
import { cx } from '../../lib/format';
import { Html, Spinner, useToast } from '../../components/ui';
import { uploadFiles } from './kit';

/** Lightweight HTML editor: textarea with formatting shortcuts + live preview. */
export default function HtmlEditor({ value, onChange, minHeight = 'min-h-96' }: { value: string; onChange: (v: string) => void; minHeight?: string }) {
  const [tab, setTab] = useState<'edit' | 'preview' | 'split'>('split');
  const ta = useRef<HTMLTextAreaElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const wrap = (before: string, after = '', placeholder = '') => {
    const el = ta.current; if (!el) return;
    const s = el.selectionStart, e = el.selectionEnd;
    const sel = value.slice(s, e) || placeholder;
    const next = value.slice(0, s) + before + sel + after + value.slice(e);
    onChange(next);
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(s + before.length, s + before.length + sel.length); });
  };
  const link = () => {
    const url = window.prompt('آدرس لینک:', 'https://');
    if (url) wrap(`<a href="${url.replace(/"/g, '')}">`, '</a>', 'متن لینک');
  };
  const image = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try { const [u] = await uploadFiles([files[0]]); wrap(`<img src="${u}" alt="`, '" />', 'توضیح تصویر'); }
    catch (e) { toast((e as Error).message, 'error'); } finally { setBusy(false); if (file.current) file.current.value = ''; }
  };

  const tools = [
    { icon: Heading2, label: 'تیتر ۲', run: () => wrap('<h2>', '</h2>', 'تیتر') },
    { icon: Heading3, label: 'تیتر ۳', run: () => wrap('<h3>', '</h3>', 'زیرتیتر') },
    { icon: Pilcrow, label: 'پاراگراف', run: () => wrap('<p>', '</p>', 'متن') },
    { icon: Bold, label: 'پررنگ', run: () => wrap('<strong>', '</strong>', 'متن') },
    { icon: List, label: 'فهرست', run: () => wrap('<ul>\n  <li>', '</li>\n</ul>', 'مورد') },
    { icon: ListOrdered, label: 'فهرست شماره‌دار', run: () => wrap('<ol>\n  <li>', '</li>\n</ol>', 'مورد') },
    { icon: Quote, label: 'نقل‌قول', run: () => wrap('<blockquote>', '</blockquote>', 'نقل‌قول') },
    { icon: Link2, label: 'لینک', run: link },
  ];

  return (
    <div className="overflow-hidden rounded-xl border border-line">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-crema-50/60 p-1.5">
        <div className="flex flex-wrap gap-0.5">
          {tools.map(t => (
            <button key={t.label} type="button" onClick={t.run} className="grid size-8 place-items-center rounded-lg text-espresso-700 hover:bg-white" title={t.label} aria-label={t.label}>
              <t.icon className="size-4" />
            </button>
          ))}
          <button type="button" onClick={() => file.current?.click()} className="grid size-8 place-items-center rounded-lg text-espresso-700 hover:bg-white" title="درج تصویر" aria-label="درج تصویر" disabled={busy}>
            {busy ? <Spinner className="size-4" /> : <ImagePlus className="size-4" />}
          </button>
          <input ref={file} type="file" accept="image/*" hidden onChange={e => image(e.target.files)} />
        </div>
        <div className="flex rounded-lg bg-crema-100 p-0.5 text-xs">
          {([['edit', 'کد'], ['split', 'دوستونه'], ['preview', 'پیش‌نمایش']] as const).map(([k, l]) => (
            <button key={k} type="button" onClick={() => setTab(k)} className={cx('rounded-md px-2.5 py-1 font-semibold transition', tab === k ? 'bg-white text-espresso-900 shadow-sm' : 'text-muted', k === 'split' && 'hidden lg:block')}>{l}</button>
          ))}
        </div>
      </div>
      <div className={cx('grid', tab === 'split' && 'lg:grid-cols-2')}>
        {tab !== 'preview' && (
          <textarea ref={ta} className={cx('w-full resize-y bg-white p-4 font-mono text-[13px] leading-6 outline-none', minHeight)} dir="auto"
            value={value} onChange={e => onChange(e.target.value)} aria-label="محتوای HTML" />
        )}
        {tab !== 'edit' && (
          <div className={cx('overflow-y-auto bg-white p-5', minHeight, tab === 'split' && 'hidden border-s border-line lg:block')}>
            {value.trim() ? <Html html={value} /> : <p className="text-sm text-muted">پیش‌نمایش اینجا نمایش داده می‌شود.</p>}
          </div>
        )}
      </div>
    </div>
  );
}

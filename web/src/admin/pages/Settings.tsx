import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Instagram, KeyRound, MessageCircle, Plus, Save, Send, Trash2 } from 'lucide-react';
import { api, qs } from '../../lib/api';
import type { Paged, Product, Settings, User } from '../../lib/types';
import { faNum, igHref, tgHref, toEnDigits, toman, waHref } from '../../lib/format';
import { Field, Spinner, useSeo, useToast } from '../../components/ui';
import { CharCount, ImageField, PageHeader, Section, Tabs, fromLocalInput, toLocalInput } from '../components/kit';

type Tab = 'store' | 'contact' | 'shipping' | 'home' | 'faq' | 'seo' | 'account';
const TABS: { value: Tab; label: string }[] = [
  { value: 'store', label: 'فروشگاه' }, { value: 'contact', label: 'تماس و شبکه‌ها' }, { value: 'shipping', label: 'ارسال' },
  { value: 'home', label: 'صفحه اصلی' }, { value: 'faq', label: 'سؤالات متداول' }, { value: 'seo', label: 'سئو' }, { value: 'account', label: 'حساب مدیر' },
];

const digits = (s: string) => toEnDigits(s).replace(/[^\d]/g, '');

function NumInput({ value, onChange, suffix }: { value: number; onChange: (n: number) => void; suffix?: string }) {
  return (
    <div className="relative">
      <input className="input tabular-nums" dir="ltr" inputMode="numeric" value={value ? value.toLocaleString('en-US') : '0'}
        onChange={e => onChange(Number(digits(e.target.value)) || 0)} style={suffix ? { paddingLeft: '3.5rem' } : undefined} />
      {suffix && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted">{suffix}</span>}
    </div>
  );
}

function Grid({ children }: { children: ReactNode }) { return <div className="grid gap-4 sm:grid-cols-2">{children}</div>; }

function PasswordCard() {
  const toast = useToast();
  const [cur, setCur] = useState(''); const [next, setNext] = useState(''); const [rep, setRep] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (next !== rep) { toast('تکرار رمز جدید یکسان نیست.', 'error'); return; }
    setBusy(true);
    try { await api('/admin/account/password', { method: 'PUT', body: { current: cur, next } }); toast('رمز عبور تغییر کرد.'); setCur(''); setNext(''); setRep(''); }
    catch (ex) { toast((ex as Error).message, 'error'); } finally { setBusy(false); }
  };
  return (
    <Section title={<span className="flex items-center gap-2"><KeyRound className="size-4" /> تغییر رمز عبور</span>} description="رمز پیش‌فرض نصب را حتماً پیش از راه‌اندازی عمومی تغییر دهید.">
      <form onSubmit={submit} className="max-w-md space-y-4">
        <Field label="رمز فعلی"><input className="input" type="password" dir="ltr" autoComplete="current-password" value={cur} onChange={e => setCur(e.target.value)} required /></Field>
        <Field label="رمز جدید" hint="حداقل ۸ کاراکتر"><input className="input" type="password" dir="ltr" autoComplete="new-password" minLength={8} value={next} onChange={e => setNext(e.target.value)} required /></Field>
        <Field label="تکرار رمز جدید"><input className="input" type="password" dir="ltr" autoComplete="new-password" value={rep} onChange={e => setRep(e.target.value)} required /></Field>
        <button className="btn-primary" disabled={busy}>{busy && <Spinner className="size-4" />} تغییر رمز</button>
      </form>
    </Section>
  );
}

function SpecialOfferPicker({ value, onChange }: { value: number | null; onChange: (id: number | null) => void }) {
  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'products', 'in-stock-picker'],
    queryFn: () => api<Paged<Product>>(`/admin/products${qs({ stock: 'in', status: 'published', limit: 100 })}`),
  });
  const items = data?.items.filter(p => p.inStock) ?? [];
  const sel = items.find(p => p.id === value);
  const missing = value != null && !isLoading && !sel;
  return (
    <div>
      <Field label="محصول پیشنهاد ویژه" hint="فقط محصولات موجود و منتشرشده قابل انتخاب‌اند. قیمت حراج را در صفحه همان محصول تنظیم کنید.">
        <select className="input" value={value ?? ''} onChange={e => onChange(e.target.value ? Number(e.target.value) : null)} disabled={isLoading}>
          <option value="">— بدون پیشنهاد ویژه —</option>
          {items.map(p => <option key={p.id} value={p.id}>{p.name} — {toman(p.finalPrice)}</option>)}
        </select>
      </Field>
      {missing && <p className="mt-2 rounded-xl bg-amber-50 p-2.5 text-xs text-amber-800">محصول انتخاب‌شده فعلی ناموجود یا منتشرنشده است و در صفحه اصلی نمایش داده نمی‌شود. محصول دیگری انتخاب کنید.</p>}
      {sel && (
        <div className="mt-3 flex items-center gap-3 rounded-xl border border-line p-3">
          <img src={sel.images[0]} alt="" className="size-14 rounded-lg bg-crema-50 object-contain" />
          <div className="text-sm">
            <div className="font-semibold text-espresso-900">{sel.name}</div>
            <div className="text-xs text-muted">
              {sel.salePrice && sel.salePrice < (sel.price ?? 0)
                ? <>قیمت حراج {toman(sel.salePrice)} به‌جای <s>{toman(sel.price)}</s></>
                : <span className="text-amber-700">این محصول قیمت حراج ندارد؛ بدون تخفیف نمایش داده می‌شود.</span>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function SettingsPage() {
function AdminsCard() {
  const qc = useQueryClient();
  const toast = useToast();
  const { data } = useQuery({ queryKey: ['admin', 'admins'], queryFn: () => api<User[]>('/admin/users?role=admin') });
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api('/admin/users', { method: 'POST', body: { username, password, role: 'admin' } });
      toast('مدیر جدید ساخته شد.');
      setUsername(''); setPassword('');
      qc.invalidateQueries({ queryKey: ['admin', 'admins'] });
    } catch (ex) { toast((ex as Error).message, 'error'); } finally { setBusy(false); }
  };

  const remove = async (id: number) => {
    if (!confirm('این مدیر حذف شود؟')) return;
    try {
      await api(`/admin/users/${id}`, { method: 'DELETE' });
      toast('مدیر حذف شد.');
      qc.invalidateQueries({ queryKey: ['admin', 'admins'] });
    } catch (ex) { toast((ex as Error).message, 'error'); }
  };

  return (
    <Section title="مدیران پنل" description="هر مدیر با نام کاربری و رمز خودش وارد می‌شود و به همه‌ی بخش‌ها دسترسی دارد.">
      <ul className="mb-5 divide-y divide-line rounded-xl border border-line">
        {(data ?? []).map(u => (
          <li key={u.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
            <span className="min-w-0">
              <b className="block truncate text-espresso-900" dir="ltr">{u.username}</b>
              {u.name && <span className="text-xs text-muted">{u.name}</span>}
            </span>
            <button type="button" onClick={() => remove(u.id)} className="btn-icon size-9 shrink-0 text-red-600 hover:bg-red-50" aria-label="حذف مدیر"><Trash2 className="size-4" /></button>
          </li>
        ))}
        {!data?.length && <li className="px-4 py-3 text-sm text-muted">مدیری ثبت نشده است.</li>}
      </ul>
      <form onSubmit={create} className="max-w-md space-y-4">
        <Field label="نام کاربری" hint="۳ تا ۳۲ حرف لاتین، عدد، نقطه، خط تیره یا زیرخط">
          <input className="input" dir="ltr" autoComplete="off" value={username} onChange={e => setUsername(e.target.value)} required />
        </Field>
        <Field label="رمز عبور" hint="حداقل ۸ کاراکتر؛ به مدیر جدید بدهید تا خودش عوض کند">
          <input className="input" dir="ltr" type="text" autoComplete="new-password" minLength={8} value={password} onChange={e => setPassword(e.target.value)} required />
        </Field>
        <button className="btn-primary" disabled={busy}>{busy ? <Spinner className="size-4" /> : <Plus className="size-4" />} افزودن مدیر</button>
      </form>
    </Section>
  );
}
  useSeo('تنظیمات');
  const qc = useQueryClient();
  const toast = useToast();
  const { data, isLoading } = useQuery({ queryKey: ['admin', 'settings'], queryFn: () => api<Settings>('/admin/settings') });
  const [tab, setTab] = useState<Tab>('store');
  const [s, setS] = useState<Settings | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (data) setS(structuredClone(data)); }, [data]);

  if (isLoading || !s) return <div className="space-y-4"><div className="skeleton h-8 w-40" /><div className="skeleton h-96 rounded-[var(--radius-card)]" /></div>;

  const up = <K extends keyof Settings>(k: K, patch: Partial<Settings[K]>) => setS(prev => prev && ({ ...prev, [k]: { ...prev[k], ...patch } }));

  const save = async (e?: FormEvent) => {
    e?.preventDefault();
    if (tab === 'account') return;
    setBusy(true);
    try {
      const r = await api<Settings>('/admin/settings', { method: 'PUT', body: { [tab]: s[tab] } });
      qc.setQueryData(['admin', 'settings'], r);
      qc.invalidateQueries({ queryKey: ['settings'] });
      setS(structuredClone(r));
      toast('تنظیمات ذخیره شد.');
    } catch (ex) { toast((ex as Error).message, 'error'); } finally { setBusy(false); }
  };

  const c = s.contact;
  const faq = s.faq;
  const setFaq = (f: Settings['faq']) => setS(prev => prev && ({ ...prev, faq: f }));

  return (
    <div>
      <PageHeader title="تنظیمات" subtitle="اطلاعاتی که در هدر، فوتر، صفحه تماس، سبد خرید و صفحه اصلی سایت استفاده می‌شود."
        actions={tab !== 'account' ? <button className="btn-primary" onClick={() => save()} disabled={busy}>{busy ? <Spinner className="size-4" /> : <Save className="size-4" />} ذخیره این بخش</button> : undefined} />
      <Tabs value={tab} onChange={setTab} items={TABS} />

      <form onSubmit={save} className="space-y-5">
        {tab === 'store' && (
          <Section title="اطلاعات فروشگاه" description="نشانی، ساعت کاری و نقشه برای اعتماد مشتری و سئوی محلی («قهوه در یزد») مهم است.">
            <Grid>
              <Field label="نام فروشگاه"><input className="input" value={s.store.name} onChange={e => up('store', { name: e.target.value })} /></Field>
              <Field label="نام لاتین"><input className="input" dir="ltr" value={s.store.nameEn} onChange={e => up('store', { nameEn: e.target.value })} /></Field>
              <Field label="شعار"><input className="input" value={s.store.tagline} onChange={e => up('store', { tagline: e.target.value })} /></Field>
              <Field label="شهر"><input className="input" value={s.store.city} onChange={e => up('store', { city: e.target.value })} /></Field>
              <Field label="نشانی کامل" className="sm:col-span-2" hint={!s.store.address ? 'هنوز نشانی ثبت نشده؛ در صفحه تماس فقط نام شهر نمایش داده می‌شود.' : undefined}>
                <textarea className="input" rows={2} value={s.store.address} onChange={e => up('store', { address: e.target.value })} />
              </Field>
              <Field label="کد پستی"><input className="input" dir="ltr" inputMode="numeric" maxLength={10} value={s.store.postalCode} onChange={e => up('store', { postalCode: digits(e.target.value) })} /></Field>
              <Field label="ساعت کاری"><input className="input" value={s.store.hours} onChange={e => up('store', { hours: e.target.value })} placeholder="شنبه تا پنجشنبه ۹ تا ۲۱" /></Field>
              <Field label="لینک نقشه (گوگل مپ / نشان / بلد)" className="sm:col-span-2"><input className="input" dir="ltr" value={s.store.mapUrl} onChange={e => up('store', { mapUrl: e.target.value })} placeholder="https://maps.app.goo.gl/…" /></Field>
              <Field label="لینک صفحه اینماد"><input className="input" dir="ltr" value={s.store.enamadUrl} onChange={e => up('store', { enamadUrl: e.target.value })} /></Field>
              <Field
                label="نشانی تصویر نشان اعتماد (اختیاری)"
                hint="فقط آدرس خود تصویر را بگذارید، نه کد HTML. در پنل اینماد روی نشان راست‌کلیک کنید و «Copy Image Address» را بزنید. اگر خالی بماند، در فوتر فقط یک لینک ساده به صفحه مجوزها می‌آید."
              >
                <input className="input" dir="ltr" value={s.store.enamadCode} onChange={e => up('store', { enamadCode: e.target.value })} placeholder="https://trustseal.enamad.ir/…" />
              </Field>
              {s.store.enamadCode && (
                <div className="flex items-center gap-3 rounded-xl border border-line p-3 sm:col-span-2">
                  <img src={s.store.enamadCode} alt="" className="size-16 rounded-lg bg-white object-contain ring-1 ring-line" />
                  <p className="text-xs text-muted">اگر تصویر بالا دیده نمی‌شود یا آیکن شکسته است، آدرس ناقص است یا به صفحه اشاره می‌کند نه به فایل تصویر.</p>
                </div>
              )}
              <div className="sm:col-span-2"><ImageField value={s.store.logo} onChange={v => up('store', { logo: v })} label="لوگو" /></div>
            </Grid>
          </Section>
        )}

        {tab === 'contact' && (
          <>
            <Section title="شماره‌های تماس" description="هر شماره یک کاربرد مشخص دارد و با همان برچسب در هدر، فوتر و صفحه تماس نمایش داده می‌شود؛ این‌طور مشتری با دو شماره متفاوت سردرگم نمی‌شود.">
              <Grid>
                <Field label="شماره فروش و مشاوره"><input className="input" dir="ltr" value={c.salesPhone} onChange={e => up('contact', { salesPhone: e.target.value })} /></Field>
                <Field label="برچسب"><input className="input" value={c.salesLabel} onChange={e => up('contact', { salesLabel: e.target.value })} /></Field>
                <Field label="شماره پشتیبانی"><input className="input" dir="ltr" value={c.supportPhone} onChange={e => up('contact', { supportPhone: e.target.value })} /></Field>
                <Field label="برچسب"><input className="input" value={c.supportLabel} onChange={e => up('contact', { supportLabel: e.target.value })} /></Field>
                <Field label="ایمیل" className="sm:col-span-2"><input className="input" dir="ltr" type="email" value={c.email} onChange={e => up('contact', { email: e.target.value })} /></Field>
              </Grid>
            </Section>
            <Section title="پیام‌رسان‌ها و شبکه‌های اجتماعی" description="لینک‌های واتساپ، تلگرام و اینستاگرام هدر و فوتر به‌صورت خودکار از همین مقادیر ساخته می‌شوند. فیلد خالی = آیکن آن شبکه نمایش داده نمی‌شود.">
              <div className="space-y-4">
                <Field label="شماره واتساپ (فرمت بین‌المللی)" hint="بدون صفر و بدون +؛ مثلاً ۹۸۹۰۰۱۰۹۰۱۳۳. شماره ۰۹… خودکار تبدیل می‌شود.">
                  <input className="input" dir="ltr" value={c.whatsapp} onChange={e => up('contact', { whatsapp: digits(e.target.value) })} placeholder="989001090133" />
                </Field>
                <Field label="نام کاربری تلگرام" hint="بدون @. لینک t.me با شماره تلفن کار نمی‌کند؛ نام کاربری کانال یا اکانت پشتیبانی را وارد کنید.">
                  <input className="input" dir="ltr" value={c.telegram} onChange={e => up('contact', { telegram: e.target.value.replace(/^@/, '') })} placeholder="levacoffee_support" />
                </Field>
                <Field label="نام کاربری اینستاگرام" hint="بدون @">
                  <input className="input" dir="ltr" value={c.instagram} onChange={e => up('contact', { instagram: e.target.value.replace(/^@/, '') })} />
                </Field>
                <div className="rounded-xl bg-crema-50 p-4">
                  <div className="mb-2 text-xs font-bold text-muted">پیش‌نمایش لینک‌ها</div>
                  <ul className="space-y-1.5 text-sm" dir="ltr">
                    <li className="flex items-center gap-2"><MessageCircle className="size-4 text-emerald-600" />{c.whatsapp ? <a className="text-crema-600 hover:underline" href={waHref(c.whatsapp.replace(/^0/, '98'))} target="_blank" rel="noreferrer">{waHref(c.whatsapp.replace(/^0/, '98'))}</a> : <span className="text-muted">—</span>}</li>
                    <li className="flex items-center gap-2"><Send className="size-4 text-sky-600" />{c.telegram ? <a className="text-crema-600 hover:underline" href={tgHref(c.telegram)} target="_blank" rel="noreferrer">{tgHref(c.telegram)}</a> : <span className="text-muted">—</span>}</li>
                    <li className="flex items-center gap-2"><Instagram className="size-4 text-pink-600" />{c.instagram ? <a className="text-crema-600 hover:underline" href={igHref(c.instagram)} target="_blank" rel="noreferrer">{igHref(c.instagram)}</a> : <span className="text-muted">—</span>}</li>
                  </ul>
                </div>
              </div>
            </Section>
          </>
        )}

        {tab === 'shipping' && (
          <Section title="ارسال" description="هزینه ارسال هنگام تکمیل سفارش در سرور محاسبه می‌شود.">
            <Grid>
              <Field label="هزینه پیک فوری یزد"><NumInput value={s.shipping.yazdExpressFee} onChange={n => up('shipping', { yazdExpressFee: n })} suffix="تومان" /></Field>
              <Field label="هزینه پست / تیپاکس (سایر شهرها)"><NumInput value={s.shipping.postFee} onChange={n => up('shipping', { postFee: n })} suffix="تومان" /></Field>
              <Field label="سقف ارسال رایگان" hint="سفارش‌های بالاتر از این مبلغ (پس از تخفیف) ارسال رایگان دارند. ۰ = همیشه رایگان."><NumInput value={s.shipping.freeThreshold} onChange={n => up('shipping', { freeThreshold: n })} suffix="تومان" /></Field>
              <Field label="ساعت پایان ارسال همان‌روز یزد" hint={`سفارش‌های تا ساعت ${faNum(s.shipping.yazdCutoffHour)} همان روز ارسال می‌شوند.`}>
                <input className="input tabular-nums" type="number" min={0} max={23} dir="ltr" value={s.shipping.yazdCutoffHour} onChange={e => up('shipping', { yazdCutoffHour: Math.min(23, Math.max(0, Number(e.target.value) || 0)) })} />
              </Field>
              <Field label="زمان تحویل سایر شهرها" className="sm:col-span-2"><input className="input" value={s.shipping.otherDays} onChange={e => up('shipping', { otherDays: e.target.value })} placeholder="۲ تا ۶ روز کاری" /></Field>
            </Grid>
          </Section>
        )}

        {tab === 'home' && (
          <>
            <Section title="بخش اصلی (Hero)">
              <div className="space-y-4">
                <Field label="نوار اعلان بالای سایت" hint="خالی = نوار نمایش داده نمی‌شود."><input className="input" value={s.home.announcement} onChange={e => up('home', { announcement: e.target.value })} /></Field>
                <Field label="تیتر اصلی"><input className="input" value={s.home.heroTitle} onChange={e => up('home', { heroTitle: e.target.value })} /></Field>
                <Field label="زیرتیتر"><textarea className="input" rows={2} value={s.home.heroSubtitle} onChange={e => up('home', { heroSubtitle: e.target.value })} /></Field>
                <ImageField value={s.home.heroImage} onChange={v => up('home', { heroImage: v })} label="تصویر اصلی" />
              </div>
            </Section>
            <Section title="پیشنهاد ویژه زمان‌دار" description="شمارنده معکوس فقط وقتی نمایش داده می‌شود که محصول موجود باشد و زمان پایان در آینده باشد.">
              <div className="space-y-4">
                <SpecialOfferPicker value={s.home.specialOfferProductId} onChange={id => up('home', { specialOfferProductId: id })} />
                <Field label="پایان پیشنهاد" hint="خالی = از زمان پایان حراج همان محصول استفاده می‌شود.">
                  <input type="datetime-local" className="input max-w-xs" dir="ltr" value={toLocalInput(s.home.specialOfferEndsAt)} onChange={e => up('home', { specialOfferEndsAt: fromLocalInput(e.target.value) })} />
                </Field>
              </div>
            </Section>
          </>
        )}

        {tab === 'faq' && (
          <Section title="سؤالات متداول" description="در صفحه تماس و صفحه اصلی نمایش داده می‌شود."
            actions={<button type="button" className="btn-outline btn-sm" onClick={() => setFaq([...faq, { q: '', a: '' }])}><Plus className="size-4" /> سؤال</button>}>
            <div className="space-y-3">
              {faq.map((f, i) => (
                <div key={i} className="flex gap-3 rounded-xl border border-line p-3">
                  <div className="flex flex-col gap-1 pt-1">
                    <button type="button" disabled={i === 0} onClick={() => { const n = [...faq]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; setFaq(n); }} className="text-muted hover:text-espresso-900 disabled:opacity-30" aria-label="بالا"><ArrowUp className="size-4" /></button>
                    <button type="button" disabled={i === faq.length - 1} onClick={() => { const n = [...faq]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; setFaq(n); }} className="text-muted hover:text-espresso-900 disabled:opacity-30" aria-label="پایین"><ArrowDown className="size-4" /></button>
                  </div>
                  <div className="flex-1 space-y-2">
                    <input className="input font-semibold" placeholder="سؤال" value={f.q} aria-label="سؤال" onChange={e => setFaq(faq.map((x, k) => k === i ? { ...x, q: e.target.value } : x))} />
                    <textarea className="input" rows={2} placeholder="پاسخ" value={f.a} aria-label="پاسخ" onChange={e => setFaq(faq.map((x, k) => k === i ? { ...x, a: e.target.value } : x))} />
                  </div>
                  <button type="button" className="btn-icon size-9 shrink-0 text-red-600 hover:bg-red-50" onClick={() => setFaq(faq.filter((_, k) => k !== i))} aria-label="حذف سؤال"><Trash2 className="size-4" /></button>
                </div>
              ))}
              {!faq.length && <p className="text-sm text-muted">سؤالی ثبت نشده است.</p>}
            </div>
          </Section>
        )}

        {tab === 'seo' && (
          <Section title="سئوی صفحه اصلی">
            <div className="space-y-4">
              <Field label={<span className="flex justify-between">عنوان <CharCount value={s.seo.title} max={60} /></span>}><input className="input" value={s.seo.title} onChange={e => up('seo', { title: e.target.value })} /></Field>
              <Field label={<span className="flex justify-between">توضیحات متا <CharCount value={s.seo.description} max={160} /></span>}><textarea className="input" rows={3} value={s.seo.description} onChange={e => up('seo', { description: e.target.value })} /></Field>
              <div className="rounded-xl border border-line bg-crema-50/50 p-3">
                <div className="truncate text-sm font-semibold text-[#1a0dab]">{s.seo.title}</div>
                <div className="text-xs text-emerald-700" dir="ltr">levabeans.ir</div>
                <div className="mt-1 line-clamp-2 text-xs leading-5 text-muted">{s.seo.description}</div>
              </div>
            </div>
          </Section>
        )}

        {tab !== 'account' && (
          <div className="flex justify-end">
            <button className="btn-primary" disabled={busy}>{busy ? <Spinner className="size-4" /> : <Save className="size-4" />} ذخیره این بخش</button>
          </div>
        )}
      </form>

      {tab === 'account' && <><PasswordCard /><AdminsCard /></>}
    </div>
  );
}
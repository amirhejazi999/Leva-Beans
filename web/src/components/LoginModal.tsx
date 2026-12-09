import { useEffect, useRef, useState } from 'react';
import { Smartphone, ArrowRight } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../lib/store';
import type { User } from '../lib/types';
import { faNum, toEnDigits } from '../lib/format';
import { Field, Modal, Spinner, useToast } from './ui';

export default function LoginModal() {
  const { loginOpen, closeLogin, login, afterLogin } = useAuth();
  const toast = useToast();
  const [step, setStep] = useState<'phone' | 'code'>('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (!loginOpen) { setStep('phone'); setCode(''); setErr(null); setDevCode(null); } }, [loginOpen]);
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft(l => l - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);

  const request = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setErr(null); setBusy(true);
    try {
      const r = await api<{ expiresIn: number; devCode?: string }>('/auth/otp/request', { body: { phone } });
      setStep('code'); setLeft(r.expiresIn); setDevCode(r.devCode ?? null);
      setTimeout(() => codeRef.current?.focus(), 50);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  const verify = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setErr(null); setBusy(true);
    try {
      const r = await api<{ token: string; user: User; isNew: boolean }>('/auth/otp/verify', { body: { phone, code: toEnDigits(code) } });
      login(r.token, r.user);
      toast(r.isNew ? 'به لوا کافی خوش آمدید!' : 'با موفقیت وارد شدید.');
      const after = afterLogin;
      closeLogin();
      after?.();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <Modal open={loginOpen} onClose={closeLogin} title={step === 'phone' ? 'ورود یا ثبت‌نام' : 'کد تأیید را وارد کنید'}>
      {step === 'phone' ? (
        <form onSubmit={request} className="space-y-4">
          <p className="text-sm leading-7 text-muted">شماره موبایل خود را وارد کنید. کد تأیید ۵ رقمی برایتان پیامک می‌شود؛ نیازی به رمز عبور نیست.</p>
          <Field label="شماره موبایل" error={err}>
            <div className="relative">
              <Smartphone className="pointer-events-none absolute start-3.5 top-1/2 size-5 -translate-y-1/2 text-muted" />
              <input className="input ps-11 text-left tracking-widest" dir="ltr" inputMode="tel" autoComplete="tel" autoFocus
                placeholder="09xx xxx xxxx" value={phone} onChange={e => setPhone(e.target.value)} />
            </div>
          </Field>
          <button className="btn-primary w-full" disabled={busy || phone.length < 10}>{busy ? <Spinner /> : 'دریافت کد تأیید'}</button>
          <p className="text-center text-xs text-muted">با ورود، <a href="/policies/privacy" className="underline">شرایط حریم خصوصی</a> را می‌پذیرید.</p>
        </form>
      ) : (
        <form onSubmit={verify} className="space-y-4">
          <p className="text-sm leading-7 text-muted">
            کد ارسال‌شده به <b dir="ltr" className="text-espresso-900">{faNum(toEnDigits(phone))}</b> را وارد کنید.
            <button type="button" className="ms-2 inline-flex items-center gap-1 text-crema-600" onClick={() => setStep('phone')}><ArrowRight className="size-3.5" /> ویرایش شماره</button>
          </p>
          {devCode && (
            <div className="rounded-xl border border-dashed border-crema-400 bg-crema-50 px-3 py-2 text-xs text-espresso-800">
              حالت توسعه (پیامک واقعی ارسال نمی‌شود) — کد: <b className="tracking-[0.3em]" dir="ltr">{devCode}</b>
            </div>
          )}
          <Field error={err}>
            <input ref={codeRef} className="input h-14 text-center text-2xl font-bold tracking-[0.6em]" dir="ltr" inputMode="numeric" autoComplete="one-time-code"
              maxLength={5} value={code} onChange={e => { const v = toEnDigits(e.target.value).replace(/\D/g, '').slice(0, 5); setCode(v); if (v.length === 5) setTimeout(() => (document.getElementById('otp-submit') as HTMLButtonElement)?.click(), 0); }} />
          </Field>
          <button id="otp-submit" className="btn-primary w-full" disabled={busy || code.length !== 5}>{busy ? <Spinner /> : 'تأیید و ورود'}</button>
          <div className="text-center text-sm text-muted">
            {left > 0 ? <>ارسال دوباره تا {faNum(Math.floor(left / 60))}:{faNum(String(left % 60).padStart(2, '0'))}</>
              : <button type="button" className="font-semibold text-crema-600" onClick={() => request()} disabled={busy}>ارسال دوباره کد</button>}
          </div>
        </form>
      )}
    </Modal>
  );
}

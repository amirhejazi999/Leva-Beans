import { useState, type FormEvent } from 'react';
import { Coffee, Eye, EyeOff, Lock, User as UserIcon } from 'lucide-react';
import { api, tokens } from '../lib/api';
import type { User } from '../lib/types';
import { Spinner, useSeo } from '../components/ui';

export default function Login({ onLogin }: { onLogin: (u: User) => void }) {
  useSeo('ورود به پنل مدیریت');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null); setBusy(true);
    try {
      const r = await api<{ token: string; user: User }>('/auth/admin/login', { body: { username: username.trim(), password }, admin: true });
      tokens.setAdmin(r.token);
      onLogin(r.user);
    } catch (err) {
      setError((err as Error).message);
    } finally { setBusy(false); }
  };

  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden bg-espresso-950 px-4">
      <div className="pointer-events-none absolute -left-32 -top-32 size-[28rem] rounded-full bg-crema-600/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -right-24 size-[30rem] rounded-full bg-espresso-600/40 blur-3xl" />
      <form onSubmit={submit} className="relative w-full max-w-sm rounded-3xl bg-white p-7 shadow-[var(--shadow-lift)] animate-fade-up">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 grid size-14 place-items-center rounded-2xl bg-espresso-900 text-crema-300"><Coffee className="size-7" /></div>
          <h1 className="text-lg font-extrabold text-espresso-900">پنل مدیریت لوا کافی</h1>
          <p className="mt-1 text-sm text-muted">برای ادامه وارد حساب مدیر شوید.</p>
        </div>
        <label className="block">
          <span className="label">نام کاربری</span>
          <div className="relative">
            <UserIcon className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input className="input pr-9" dir="ltr" autoComplete="username" value={username} onChange={e => setUsername(e.target.value)} required autoFocus />
          </div>
        </label>
        <label className="mt-4 block">
          <span className="label">رمز عبور</span>
          <div className="relative">
            <Lock className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input className="input px-9" dir="ltr" type={show ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required />
            <button type="button" onClick={() => setShow(s => !s)} className="absolute left-2 top-1/2 -translate-y-1/2 p-1 text-muted" aria-label={show ? 'پنهان کردن رمز' : 'نمایش رمز'}>
              {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </label>
        {error && <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>}
        <button className="btn-primary mt-6 w-full" disabled={busy}>{busy && <Spinner className="size-4" />} ورود</button>
        <a href="/" className="mt-4 block text-center text-xs text-muted hover:text-crema-600">بازگشت به فروشگاه</a>
      </form>
    </div>
  );
}

const TOKEN_KEY = 'leva.token';
const ADMIN_TOKEN_KEY = 'leva.adminToken';

export const tokens = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t: string | null) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY)),
  getAdmin: () => localStorage.getItem(ADMIN_TOKEN_KEY),
  setAdmin: (t: string | null) => (t ? localStorage.setItem(ADMIN_TOKEN_KEY, t) : localStorage.removeItem(ADMIN_TOKEN_KEY)),
};

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

type Opts = { method?: string; body?: unknown; admin?: boolean; signal?: AbortSignal };

/** JSON fetch against the API. Storefront calls use the customer token, /admin calls the admin token. */
export async function api<T = unknown>(path: string, opts: Opts = {}): Promise<T> {
  const admin = opts.admin ?? path.startsWith('/admin');
  const token = admin ? tokens.getAdmin() : tokens.get();
  const isForm = opts.body instanceof FormData;
  const res = await fetch(`/api${path}`, {
    method: opts.method || (opts.body ? 'POST' : 'GET'),
    headers: {
      ...(isForm || !opts.body ? {} : { 'content-type': 'application/json' }),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: isForm ? (opts.body as FormData) : opts.body ? JSON.stringify(opts.body) : undefined,
    signal: opts.signal,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) {
      if (admin) tokens.setAdmin(null);
      else tokens.set(null);
      window.dispatchEvent(new CustomEvent(admin ? 'leva:admin-logout' : 'leva:logout'));
    }
    throw new ApiError((data as { error?: string }).error || 'خطا در ارتباط با سرور.', res.status);
  }
  return data as T;
}

export const qs = (params: Record<string, string | number | boolean | undefined | null>) => {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '' && v !== false) s.set(k, String(v));
  const str = s.toString();
  return str ? `?${str}` : '';
};

const nf = new Intl.NumberFormat('fa-IR');

export const faNum = (n: number | string) => (typeof n === 'number' ? nf.format(n) : String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[+d]));

export const toman = (n: number | null | undefined) => (n == null ? '—' : `${nf.format(n)} تومان`);

export const toEnDigits = (s: string) =>
  s.replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));

/** SQLite stores UTC "YYYY-MM-DD HH:MM:SS"; make it parseable. */
export const parseDate = (s: string) => new Date(s.includes('T') ? s : s.replace(' ', 'T') + 'Z');

export const faDate = (s: string, withTime = false) =>
  new Intl.DateTimeFormat('fa-IR', {
    year: 'numeric', month: 'long', day: 'numeric', ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(parseDate(s));

export const faDateShort = (s: string) => new Intl.DateTimeFormat('fa-IR', { month: 'short', day: 'numeric' }).format(parseDate(s));

export const discountPercent = (price: number | null, sale: number | null) =>
  price && sale && sale < price ? Math.round((1 - sale / price) * 100) : 0;

export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;
export const waHref = (intl: string, text?: string) => `https://wa.me/${intl}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
export const tgHref = (username: string) => `https://t.me/${username}`;
export const igHref = (username: string) => `https://instagram.com/${username}`;

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

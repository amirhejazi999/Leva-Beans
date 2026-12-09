import { useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, RotateCcw, Home, Store, Coffee, Milk, Wallet, MessageCircle } from 'lucide-react';
import { api } from '../lib/api';
import { useSettings } from '../lib/store';
import type { Paged, Product } from '../lib/types';
import { cx, faNum, waHref } from '../lib/format';
import ProductCard from '../components/ProductCard';
import { useSeo } from '../components/ui';

type Answers = { place?: 'home' | 'office' | 'cafe'; drink?: 'espresso' | 'milk' | 'simple'; budget?: 'low' | 'mid' | 'high' };

const QUESTIONS = [
  { k: 'place' as const, q: 'دستگاه را کجا استفاده می‌کنید؟', opts: [
    { v: 'home', icon: Home, t: 'خانه', d: 'روزی ۱ تا ۴ فنجان' },
    { v: 'office', icon: Coffee, t: 'محل کار یا دفتر', d: 'روزی ۵ تا ۲۰ فنجان' },
    { v: 'cafe', icon: Store, t: 'کافه یا کسب‌وکار', d: 'بیش از ۳۰ فنجان در روز' },
  ] },
  { k: 'drink' as const, q: 'بیشتر چه نوشیدنی‌ای درست می‌کنید؟', opts: [
    { v: 'espresso', icon: Coffee, t: 'اسپرسو و آمریکانو', d: 'قهوه تلخ و غلیظ' },
    { v: 'milk', icon: Milk, t: 'لاته و کاپوچینو', d: 'نیاز به کف شیر قوی' },
    { v: 'simple', icon: Coffee, t: 'قهوه ساده، بدون دردسر', d: 'دم‌آوری آسان' },
  ] },
  { k: 'budget' as const, q: 'بودجه شما حدوداً چقدر است؟', opts: [
    { v: 'low', icon: Wallet, t: 'تا ۵ میلیون تومان', d: 'دم‌آوری دستی' },
    { v: 'mid', icon: Wallet, t: '۵ تا ۳۰ میلیون تومان', d: 'اسپرسوساز خانگی' },
    { v: 'high', icon: Wallet, t: 'بیش از ۳۰ میلیون تومان', d: 'حرفه‌ای و نیمه‌صنعتی' },
  ] },
];

function recommend(a: Answers) {
  if (a.place === 'cafe' || a.budget === 'high') return { slugs: ['rupel-cm9020-semi-pro', 'rupel-cm9010', 'rupel-cm9000', 'rupel-gm5070-grinder'], why: 'برای حجم بالا به دستگاه دو بویلر با اتصال به آب شهری و آسیاب حرفه‌ای نیاز دارید تا اسپرسو و بخار هم‌زمان در دسترس باشد.' };
  if (a.budget === 'low' || a.drink === 'simple') return { slugs: ['rupel-moka-pot-6-cup', 'rupel-moka-pot-3-cup', 'rupel-french-press-600', 'rupel-french-press-350'], why: 'موکاپات و فرنچ پرس بدون برق، ارزان و بادوام‌اند و قهوه‌ای خوش‌طعم با کمترین دردسر می‌دهند.' };
  if (a.drink === 'milk') return { slugs: ['rupel-cm8040', 'rupel-cm8090', 'rupel-cm8042', 'rupel-milk-pitcher'], why: 'برای لاته و کاپوچینو، فشار ۲۰ بار و نازل بخار قوی اهمیت دارد؛ این مدل‌ها کف شیر مخملی تولید می‌کنند.' };
  return { slugs: ['rupel-cm8040', 'rupel-cm8041', 'rupel-cm8022', 'rupel-cm8042'], why: 'این اسپرسوسازهای خانگی با پرتافیلتر استاندارد و فشار بالا، اسپرسوی باکیفیتی با هزینه معقول می‌دهند.' };
}

export default function Guide() {
  useSeo('راهنمای انتخاب اسپرسوساز', 'با پاسخ به ۳ سؤال، اسپرسوساز مناسب خانه، محل کار یا کافه خود را پیدا کنید.');
  const { data: s } = useSettings();
  const [step, setStep] = useState(0);
  const [a, setA] = useState<Answers>({});
  const done = step >= QUESTIONS.length;
  const rec = done ? recommend(a) : null;
  const { data, isLoading } = useQuery({
    queryKey: ['products', 'guide', rec?.slugs], enabled: !!rec,
    queryFn: () => api<Paged<Product>>(`/products?slugs=${rec!.slugs.join(',')}&limit=8`),
  });
  const sorted = rec && data ? rec.slugs.map(sl => data.items.find(p => p.slug === sl)).filter(Boolean) as Product[] : [];
  const ordered = [...sorted.filter(p => p.inStock), ...sorted.filter(p => !p.inStock)];

  return (
    <div className="container-x pt-8">
      <div className="mx-auto max-w-3xl text-center">
        <p className="eyebrow">راهنمای انتخاب</p>
        <h1 className="mt-2 text-3xl font-black text-espresso-900">کدام دستگاه قهوه مناسب شماست؟</h1>
        <p className="mt-3 text-sm leading-7 text-muted">سه سؤال کوتاه؛ بعد پیشنهاد ما را همراه با دلیلش می‌بینید.</p>
      </div>

      {!done ? (
        <div className="mx-auto mt-10 max-w-3xl">
          <div className="mb-6 flex gap-2">{QUESTIONS.map((_, i) => <div key={i} className={cx('h-1.5 flex-1 rounded-full transition', i <= step ? 'bg-crema-500' : 'bg-crema-100')} />)}</div>
          <p className="mb-1 text-xs text-muted">سؤال {faNum(step + 1)} از {faNum(QUESTIONS.length)}</p>
          <h2 className="mb-5 text-xl font-bold text-espresso-900">{QUESTIONS[step].q}</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {QUESTIONS[step].opts.map(o => {
              const sel = a[QUESTIONS[step].k] === o.v;
              return (
                <button key={o.v} onClick={() => { setA(x => ({ ...x, [QUESTIONS[step].k]: o.v })); setStep(st => st + 1); }}
                  className={cx('card flex flex-col items-center gap-2 p-6 text-center transition hover:-translate-y-0.5 hover:border-crema-400', sel && 'border-espresso-900')}>
                  <span className="grid size-14 place-items-center rounded-2xl bg-crema-100 text-crema-600"><o.icon className="size-7" /></span>
                  <b className="mt-1 text-espresso-900">{o.t}</b><span className="text-xs text-muted">{o.d}</span>
                </button>
              );
            })}
          </div>
          {step > 0 && <button onClick={() => setStep(s => s - 1)} className="btn-ghost btn-sm mt-6"><ArrowRight className="size-4" /> سؤال قبل</button>}
        </div>
      ) : (
        <div className="mt-10">
          <div className="mx-auto max-w-3xl rounded-[2rem] bg-espresso-900 p-6 text-crema-50 sm:p-8">
            <h2 className="text-xl font-extrabold text-white">پیشنهاد ما برای شما</h2>
            <p className="mt-2 text-sm leading-7 text-crema-200">{rec!.why}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <button onClick={() => { setStep(0); setA({}); }} className="btn h-10 border border-white/20 text-white hover:bg-white/10"><RotateCcw className="size-4" /> از اول</button>
              {s?.contact.whatsapp && <a href={waHref(s.contact.whatsapp, 'سلام، برای انتخاب اسپرسوساز مشاوره می‌خواستم.')} target="_blank" rel="noreferrer" className="btn-accent h-10"><MessageCircle className="size-4" /> مشاوره رایگان در واتساپ</a>}
              <Link to="/compare" className="btn h-10 text-crema-200 hover:text-white">مقایسه مدل‌ها <ArrowLeft className="size-4" /></Link>
            </div>
          </div>
          <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {isLoading ? null : ordered.map(p => <ProductCard key={p.id} p={p} />)}
          </div>
        </div>
      )}
    </div>
  );
}

import { Link } from 'react-router';
import { Coffee } from 'lucide-react';
import { useSeo } from '../components/ui';

export default function NotFound() {
  useSeo('صفحه پیدا نشد');
  return (
    <div className="container-x flex flex-col items-center py-24 text-center">
      <span className="grid size-20 place-items-center rounded-3xl bg-crema-100 text-crema-600"><Coffee className="size-10" /></span>
      <h1 className="mt-6 text-2xl font-black text-espresso-900">این فنجان خالی است!</h1>
      <p className="mt-2 text-sm text-muted">صفحه‌ای که دنبالش بودید پیدا نشد یا جابه‌جا شده است.</p>
      <div className="mt-6 flex gap-2"><Link to="/" className="btn-primary">صفحه اصلی</Link><Link to="/shop" className="btn-outline">فروشگاه</Link></div>
    </div>
  );
}

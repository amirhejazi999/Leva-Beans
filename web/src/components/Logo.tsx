import { Link } from 'react-router';
import { cx } from '../lib/format';

// Coffee-bean mark from the brand logo (the old imgi_59_logo.png is the eNAMAD seal, not the logo)
const LOGO = 'https://levabeans.ir/wp-content/uploads/2025/11/%D9%84%D9%88%DA%AF%D9%881.png';

export default function Logo({ dark, compact }: { dark?: boolean; compact?: boolean }) {
  return (
    <Link to="/" className="flex shrink-0 items-center gap-2.5" aria-label="لوا کافی — صفحه اصلی">
      <img src={LOGO} alt="" className={cx('object-cover object-[79%_50%]', compact ? 'size-9' : 'size-11')} />
      <span className="leading-tight">
        <b className={cx('block text-lg font-black tracking-tight', dark ? 'text-white' : 'text-espresso-900')}>لوا کافی</b>
        {!compact && <span className={cx('text-[11px]', dark ? 'text-crema-300' : 'text-crema-600')}>یک فنجان زندگی</span>}
      </span>
    </Link>
  );
}

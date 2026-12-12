import { Link } from 'react-router';
import { cx } from '../lib/format';

// Bean mark cropped from the brand logo, served from our own /img so the old WordPress host can be dropped
const LOGO = '/img/logo.png';

export default function Logo({ dark, compact }: { dark?: boolean; compact?: boolean }) {
  return (
    <Link to="/" className="flex shrink-0 items-center gap-2.5" aria-label="لوا کافی — صفحه اصلی">
      <img
        src={LOGO}
        alt=""
        width={44}
        height={44}
        className={cx('rounded-full object-cover object-[79%_50%]', compact ? 'size-9' : 'size-11')}
      />
      <span className="leading-tight">
        <b className={cx('block text-lg font-black tracking-tight', dark ? 'text-white' : 'text-espresso-900')}>لوا کافی</b>
        {!compact && <span className={cx('text-[11px]', dark ? 'text-crema-300' : 'text-crema-600')}>یک فنجان زندگی</span>}
      </span>
    </Link>
  );
}
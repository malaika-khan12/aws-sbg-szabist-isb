import { cx } from '../lib/format.js';

/** Placeholder chapter mark. Replace with the official AWS Student Builder Group logo. */
export const Mark = ({ className = 'h-8 w-8' }) => (
  <svg viewBox="0 0 48 48" aria-hidden="true" className={cx('shrink-0', className)}>
    <rect x="12" y="12" width="24" height="24" rx="5" fill="#7C3AED" />
    <rect x="18" y="18" width="12" height="12" rx="2.5" fill="#0E0524" />
    <g stroke="#A78BFA" strokeWidth="3" strokeLinecap="round">
      <path d="M18 6v6M24 6v6M30 6v6M18 36v6M24 36v6M30 36v6M6 18h6M6 24h6M6 30h6M36 18h6M36 24h6M36 30h6" />
    </g>
  </svg>
);

export const Wordmark = ({ className = '' }) => (
  <span className={cx('flex flex-col leading-tight', className)} aria-hidden>
    <span className="font-display text-[15px] font-extrabold text-white">AWS Student Builder Group</span>
    <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-violet-300">SZABIST Islamabad</span>
  </span>
);

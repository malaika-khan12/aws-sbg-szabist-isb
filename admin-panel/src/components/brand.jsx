import { cx } from '../lib/format.js';

/** The pixel chip. Replace with the official AWS Student Builder Group logo when there is one. */
export const Mark = ({ className = 'h-8 w-8' }) => (
  <img src="/eb/chip.svg" alt="" aria-hidden="true" width="48" height="48" className={cx('shrink-0 px-logo', className)} />
);

export const Wordmark = ({ className = '' }) => (
  <span className={cx('flex flex-col leading-tight', className)} aria-hidden>
    <span className="font-pixel text-[12px] leading-4 text-white">AWS STUDENT BUILDER GROUP</span>
    <span className="font-pixel text-[11px] tracking-[0.08em] text-[#FFB547]">SZABIST ISLAMABAD</span>
  </span>
);

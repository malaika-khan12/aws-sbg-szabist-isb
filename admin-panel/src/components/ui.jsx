import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AlertTriangle, Eye, EyeOff, Inbox, Loader2, X, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { cx } from '../lib/format.js';

export function Button({ variant = 'primary', size, loading, className, children, ...rest }) {
  return (
    <button className={cx('btn', `btn-${variant}`, size && `btn-${size}`, className)} disabled={loading || rest.disabled} {...rest}>
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export const Spinner = ({ className }) => <Loader2 className={cx('h-5 w-5 animate-spin text-azure', className)} aria-label="Loading" />;
export const Skeleton = ({ className }) => <div className={cx('animate-pulse rounded-md bg-slate-200/80', className)} />;

export function Empty({ icon: Icon = Inbox, title, text, action }) {
  return (
    <div className="flex flex-col items-center justify-center px-4 py-14 text-center">
      <div className="mb-3 rounded-full bg-slate-100 p-3"><Icon className="h-6 w-6 text-slate-400" /></div>
      <p className="font-display text-lg font-semibold text-ink">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-slate-500">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <div className="flex flex-col items-center px-4 py-12 text-center">
      <div className="mb-3 rounded-full bg-red-50 p-3"><AlertTriangle className="h-6 w-6 text-red-500" /></div>
      <p className="font-display text-lg font-semibold">Couldn’t load this</p>
      <p className="mt-1 max-w-md text-sm text-slate-500">{error?.message || 'Something went wrong.'}</p>
      {onRetry && <Button variant="secondary" className="mt-4" onClick={onRetry}>Try again</Button>}
    </div>
  );
}

const TONES = {
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20', red: 'bg-red-50 text-red-700 ring-red-600/20',
  amber: 'bg-amber-50 text-amber-800 ring-amber-600/20', blue: 'bg-azure-50 text-azure-700 ring-azure/20',
  slate: 'bg-slate-100 text-slate-600 ring-slate-500/20', purple: 'bg-violet-50 text-violet-700 ring-violet-600/20',
};
export const STATUS_TONE = {
  open: 'green', closed: 'slate', full: 'red', upcoming: 'blue', published: 'green', draft: 'amber', completed: 'slate',
  confirmed: 'green', unconfirmed: 'amber', waitlisted: 'amber', unread: 'blue', read: 'slate', replied: 'green', submitted: 'slate',
  under_review: 'blue', shortlisted: 'purple', interview: 'amber', accepted: 'green', rejected: 'red', active: 'green', inactive: 'slate',
};
export function Badge({ tone, children, status }) {
  const t = tone || STATUS_TONE[status] || 'slate';
  return <span className={cx('inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset', TONES[t])}>{children}</span>;
}

const EASE_OUT = [0.23, 1, 0.32, 1];

export function Modal({ open, onClose, title, children, footer, wide }) {
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [open, onClose]);
  // Fades the backdrop and lifts the dialog in; closing reverses it, a little faster.
  return (
    <AnimatePresence>
      {open && (
    <motion.div key="modal" className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-0 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: reduce ? 0 : 0.2 } }} exit={{ opacity: 0, transition: { duration: reduce ? 0 : 0.16 } }}>
      <motion.div role="dialog" aria-modal="true" aria-label={title} className={cx('flex max-h-[92vh] w-full flex-col rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl', wide ? 'sm:max-w-3xl' : 'sm:max-w-lg')}
        initial={reduce ? false : { opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.26, ease: EASE_OUT } }}
        exit={reduce ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: 12, scale: 0.98, transition: { duration: 0.16, ease: [0.4, 0, 1, 1] } }}>
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="font-display text-lg font-bold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"><X className="h-5 w-5" /></button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3">{footer}</div>}
      </motion.div>
    </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Confirm({ open, title, message, confirmLabel = 'Delete', danger = true, loading, onConfirm, onClose }) {
  return (
    <Modal open={open} onClose={onClose} title={title}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant={danger ? 'danger' : 'primary'} loading={loading} onClick={onConfirm}>{confirmLabel}</Button></>}>
      <p className="text-sm text-ink-500">{message}</p>
    </Modal>
  );
}

export function Pagination({ page, pages, total, onChange }) {
  if (!pages || pages <= 1) return total ? <p className="px-1 text-xs text-slate-500">{total} total</p> : null;
  return (
    <div className="flex items-center justify-between gap-3 px-1 text-sm">
      <p className="text-xs text-slate-500">Page {page} of {pages} · {total} total</p>
      <div className="flex gap-1">
        <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Previous page"><ChevronLeft className="h-4 w-4" /></Button>
        <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => onChange(page + 1)} aria-label="Next page"><ChevronRight className="h-4 w-4" /></Button>
      </div>
    </div>
  );
}

export const Field = ({ label, help, error, children, className }) => (
  <div className={className}>
    {label && <label className="label">{label}</label>}
    {children}
    {help && <p className="mt-1 text-xs text-slate-500">{help}</p>}
    {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
  </div>
);

/** Password box with a show/hide eye button. The button keeps the cursor in the box, so typing carries on. */
export function PasswordInput({ className, ...props }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input {...props} type={show ? 'text' : 'password'} className={cx('input pr-10', className)} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
      <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => setShow((v) => !v)}
        className="absolute inset-y-0 right-0 grid w-10 place-items-center rounded-r-lg text-slate-400 transition-colors hover:text-slate-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-azure"
        aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show} title={show ? 'Hide password' : 'Show password'}>
        {show ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
      </button>
    </div>
  );
}

/** Native select with a padded chevron that turns over while the option list is open. */
export function Select({ className, onChange, onBlur, onKeyDown, onPointerDown, ...props }) {
  const [open, setOpen] = useState(false);
  const inline = /\bw-auto\b/.test(className || '');
  return (
    <span className={cx('relative', inline ? 'inline-block max-sm:min-w-[45%] max-sm:flex-1 max-sm:[&>select]:w-full' : 'block w-full')}>
      <select {...props} className={cx('input select-input', className)}
        onPointerDown={(e) => { if (e.button === 0) setOpen((v) => !v); onPointerDown?.(e); }}
        onKeyDown={(e) => { if (e.key === ' ' || (e.altKey && e.key === 'ArrowDown')) setOpen(true); if (['Escape', 'Enter', 'Tab'].includes(e.key)) setOpen(false); onKeyDown?.(e); }}
        onChange={(e) => { setOpen(false); onChange?.(e); }}
        onBlur={(e) => { setOpen(false); onBlur?.(e); }} />
      <ChevronDown aria-hidden className={cx('select-chevron pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 transition-transform duration-200 ease-out motion-reduce:transition-none', open && 'rotate-180')} />
    </span>
  );
}

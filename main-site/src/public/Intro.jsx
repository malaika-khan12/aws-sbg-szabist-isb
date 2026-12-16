import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

/* Opening scene on every page load:
   1. The chapter chip draws itself, line by line.
   2. A short "boot" log types out while a progress line fills.
   3. The screen dissolves into the site.
   Tap, click or press any key to skip. With reduced motion it is a quick fade. */
let introState = 'idle'; // idle -> playing -> done
const OPEN_AT = 1700; // ms until the site starts to appear
const OUT_MS = 650; // dissolve length

export function shouldPlayIntro() {
  if (introState !== 'idle') return introState === 'playing';
  introState = 'playing';
  return true;
}

/** True while the opening scene is still covering the page (the hero waits for it). */
export const introPlaying = () => introState === 'playing';

const LOG = ['initialising community', 'connecting builders', 'ready'];

export default function Intro({ onOpen, onDone }) {
  const reduce = useReducedMotion();
  const [leaving, setLeaving] = useState(false);
  const [line, setLine] = useState(0);
  const timers = useRef([]);
  const left = useRef(false);

  const leave = (quick) => {
    if (left.current) return;
    left.current = true;
    setLeaving(true);
    document.documentElement.style.overflow = '';
    onOpen?.();
    timers.current.push(setTimeout(() => { introState = 'done'; onDone?.(); }, (quick ? 300 : OUT_MS) + 40));
  };

  useEffect(() => {
    document.documentElement.style.overflow = 'hidden';
    const later = (fn, ms) => timers.current.push(setTimeout(fn, ms));
    if (reduce) { later(() => leave(true), 700); } else {
      later(() => setLine(1), 450); later(() => setLine(2), 950); later(() => leave(false), OPEN_AT);
    }
    const skip = () => leave(true);
    window.addEventListener('keydown', skip); window.addEventListener('pointerdown', skip);
    return () => {
      timers.current.forEach(clearTimeout);
      window.removeEventListener('keydown', skip); window.removeEventListener('pointerdown', skip);
      document.documentElement.style.overflow = '';
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const draw = (delay) => (reduce ? { pathLength: 1, opacity: 1 } : undefined) || { pathLength: 1, opacity: 1, transition: { delay, duration: 0.9, ease: 'easeInOut' } };

  return (
    <motion.div aria-hidden="true" className="fixed inset-0 z-[100] grid place-items-center bg-[#0E0524]"
      animate={leaving ? { opacity: 0, scale: 1.04, filter: 'blur(10px)' } : { opacity: 1, scale: 1, filter: 'blur(0px)' }}
      transition={{ duration: leaving ? OUT_MS / 1000 : 0, ease: 'easeInOut' }}>
      <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(60% 50% at 50% 45%, rgba(124,58,237,.35), transparent 70%)' }} />
      <div className="relative flex flex-col items-center">
        <svg viewBox="0 0 96 96" width="120" height="120" fill="none" stroke="#A78BFA" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <motion.rect x="24" y="24" width="48" height="48" rx="10" initial={{ pathLength: reduce ? 1 : 0, opacity: reduce ? 1 : 0 }} animate={draw(0.05)} />
          <motion.rect x="37" y="37" width="22" height="22" rx="5" stroke="#7C3AED" initial={{ pathLength: reduce ? 1 : 0, opacity: reduce ? 1 : 0 }} animate={draw(0.45)} />
          <motion.path d="M36 10v14M48 10v14M60 10v14M36 72v14M48 72v14M60 72v14M10 36h14M10 48h14M10 60h14M72 36h14M72 48h14M72 60h14" initial={{ pathLength: reduce ? 1 : 0, opacity: reduce ? 1 : 0 }} animate={draw(0.8)} />
        </svg>
        <p className="mt-6 font-display text-lg font-bold tracking-wide text-white">AWS SBG SZABIST</p>
        <div className="mt-4 h-[3px] w-48 overflow-hidden rounded-full bg-white/10">
          <motion.div className="h-full rounded-full bg-gradient-to-r from-[#7C3AED] via-[#A78BFA] to-[#FF9900]" initial={{ width: reduce ? '100%' : '0%' }} animate={{ width: '100%' }} transition={{ duration: reduce ? 0 : OPEN_AT / 1000 - 0.1, ease: 'easeInOut' }} />
        </div>
        <p className="mt-3 h-5 font-mono text-xs text-violet-300">&gt; {LOG[reduce ? 2 : line]}<span className="ml-0.5 inline-block w-2 animate-pulse bg-violet-300/80">&nbsp;</span></p>
      </div>
    </motion.div>
  );
}

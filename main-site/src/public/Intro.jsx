import { useEffect, useRef, useState } from 'react';

/* Opening scene on a visitor's first load in a tab:
   1. The chapter chip pops in and settles with a quarter turn.
   2. The screen splits into four "gates", each carrying its square, and they slide
      apart diagonally to reveal the site.
   Only transform and opacity move (CSS, on the GPU), and the page is built underneath
   before the logo starts, so no heavy work lands on a moving frame.
   Tap, click or press any key to skip (the gates open quickly instead of cutting). */
// Plays on every page load (including refresh), once per load: moving between pages doesn't replay it.
let introState = 'idle'; // idle -> playing -> done
const OPEN_AT = 1300; // ms after the logo starts
const OPEN_MS = 1100; // gate travel (keep in sync with --intro-open in immersive.css)
const FAST_MS = 650; // gate travel when skipped
const GATES = [['tl', '#5B21B6'], ['tr', '#6D28D9'], ['bl', '#7C3AED'], ['br', '#6D28D9']];

const CALM_OPEN_AT = 1100; // reduced motion: how long the logo holds
const CALM_MS = 500; // reduced motion: fade-out length

// With "reduce motion" on (Windows: Animation effects off) the scene still plays, as a plain fade with nothing moving.
const calmMotion = () => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };

export function shouldPlayIntro() {
  if (introState !== 'idle') return introState === 'playing';
  introState = 'playing';
  return true;
}

/** True while the opening scene is still covering the page (the hero waits for it). */
export const introPlaying = () => introState === 'playing';

function fontReady() {
  const load = document.fonts?.load ? document.fonts.load('800 16px "Bricolage Grotesque"').catch(() => {}) : Promise.resolve();
  return Promise.race([load, new Promise((r) => setTimeout(r, 500))]);
}

export default function Intro({ onOpen, onDone }) {
  const [phase, setPhase] = useState('wait'); // wait -> logo -> open
  const [fast, setFast] = useState(false);
  const [calm] = useState(calmMotion);
  const timers = useRef([]);
  const opened = useRef(false);
  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms));

  const open = (quick) => {
    if (opened.current) return;
    opened.current = true;
    setFast(quick);
    setPhase('open');
    document.documentElement.style.overflow = '';
    onOpen?.();
    later(() => { introState = 'done'; onDone?.(); }, (calm ? CALM_MS : quick ? FAST_MS : OPEN_MS) + 60);
  };

  useEffect(() => {
    const root = document.documentElement;
    root.style.overflow = 'hidden';
    let cancelled = false;
    // Start the logo once the font is in and the browser has finished the first render underneath
    const idle = () => new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 400 }) : setTimeout(r, 120)));
    Promise.all([fontReady(), idle()]).then(() => {
      if (cancelled || opened.current) return;
      requestAnimationFrame(() => {
        if (cancelled || opened.current) return;
        setPhase('logo');
        later(() => open(false), calm ? CALM_OPEN_AT : OPEN_AT);
      });
    });
    const skip = () => {
      if (opened.current) return;
      timers.current.forEach(clearTimeout);
      timers.current = [];
      requestAnimationFrame(() => requestAnimationFrame(() => open(true)));
    };
    window.addEventListener('keydown', skip);
    window.addEventListener('pointerdown', skip);
    return () => {
      cancelled = true;
      timers.current.forEach(clearTimeout);
      window.removeEventListener('keydown', skip);
      window.removeEventListener('pointerdown', skip);
      root.style.overflow = '';
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={`intro is-${phase} ${fast ? 'is-fast' : ''} ${calm ? 'is-calm' : ''}`} aria-hidden="true">
      {GATES.map(([id, c]) => (
        <div key={id} className={`intro__gate intro__gate--${id}`}><i className="intro__sq" style={{ background: c }} /></div>
      ))}
      <div className="intro__center">
        <div className="intro__logo" style={{ gridTemplateColumns: '1fr' }}><i style={{ '--i': 0, width: 'calc(var(--sq) * 2 + var(--gap))', height: 'calc(var(--sq) * 2 + var(--gap))', borderRadius: 18, background: 'linear-gradient(145deg,#A78BFA,#7C3AED 55%,#5B21B6)', boxShadow: 'inset 0 0 0 10px #0E0524, inset 0 0 0 16px #A78BFA' }} /></div>
        <span className="intro__word">AWS SBG SZABIST</span>
      </div>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { still } from './ui.jsx';

/* Opening scene, once per page load (not on member or ticket pages): the pixel chip builds up, a row of blocks fills
   as "LOADING" runs, "PRESS START" blinks, then the screen steps away into the site. Click or any key skips it
   after the first moment. With reduced motion it is a short plain fade. */
let phase = 'idle'; // idle -> playing -> done
export const shouldPlayIntro8 = (pathname) => {
  if (/^\/(user|ticket)\//.test(pathname)) return false;
  if (phase !== 'idle') return phase === 'playing'; // asked again (React's double check in development): same answer
  phase = 'playing';
  return true;
};

const BLOCKS = 12;
const LOAD_MS = 2000; // blocks fill
const OPEN_MS = 2900; // site starts to appear
const OUT_MS = 520;

export default function Intro8({ onDone }) {
  const [step, setStep] = useState(0); // how many blocks are lit
  const [ready, setReady] = useState(false); // "PRESS START"
  const [leaving, setLeaving] = useState(false);
  const timers = useRef([]);
  const left = useRef(false);
  const reduce = useRef(still());

  const leave = () => {
    if (left.current) return;
    left.current = true;
    setLeaving(true);
    document.documentElement.style.overflow = '';
    timers.current.push(setTimeout(() => { phase = 'done'; onDone(); }, reduce.current ? 250 : OUT_MS));
  };

  useEffect(() => {
    document.documentElement.style.overflow = 'hidden';
    document.getElementById('boot-splash')?.remove(); // the static logo shown while the code loaded hands over to this scene
    const later = (fn, ms) => timers.current.push(setTimeout(fn, ms));
    if (reduce.current) { setStep(BLOCKS); setReady(true); later(leave, 1100); } else {
      for (let i = 1; i <= BLOCKS; i += 1) later(() => setStep(i), 500 + (LOAD_MS - 500) * (i / BLOCKS));
      later(() => setReady(true), LOAD_MS + 80);
      later(leave, OPEN_MS);
    }
    const born = performance.now();
    const skip = () => { if (performance.now() - born > 900) leave(); };
    window.addEventListener('keydown', skip); window.addEventListener('pointerdown', skip);
    return () => {
      timers.current.forEach(clearTimeout);
      window.removeEventListener('keydown', skip); window.removeEventListener('pointerdown', skip);
      document.documentElement.style.overflow = '';
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={`eb-intro8${leaving ? ' eb-intro8-out' : ''}${reduce.current ? ' eb-intro8-still' : ''}`} aria-hidden="true">
      <div className="eb-intro8-stars" />
      <div className="eb-intro8-box">
        <img className="eb-intro8-chip" src="/eb/chip.svg" width="132" height="132" alt="" />
        <p className="eb-intro8-title">AWS SBG SZABIST</p>
        <p className="eb-intro8-sub">STUDENT BUILDER GROUP</p>
        <div className="eb-intro8-bar">{Array.from({ length: BLOCKS }, (_, i) => <span key={i} className={i < step ? 'on' : ''} />)}</div>
        <p className={`eb-intro8-line${ready ? ' eb-intro8-go' : ''}`}>{ready ? 'PRESS START' : 'LOADING...'}</p>
      </div>
    </div>
  );
}

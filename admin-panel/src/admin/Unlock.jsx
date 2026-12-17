import { useEffect } from 'react';
import { useReducedMotion } from 'framer-motion';

/* Plays each time the admin panel opens: after signing in and on every refresh (not when moving between admin pages).
   The AWS SBG badge fades in from a soft blur while a sheen passes over it, a hairline fills underneath, the greeting
   rises in, then the scene fades away to the admin. Reduced motion: the finished scene, then a plain fade. */

const TOTAL = 1400; // ms, matches the CSS timeline in admin.css
const TOTAL_REDUCED = 900;

export default function Unlock({ name, onDone }) {
  const reduce = useReducedMotion();
  useEffect(() => {
    const t = setTimeout(onDone, reduce ? TOTAL_REDUCED : TOTAL);
    return () => clearTimeout(t);
  }, [onDone, reduce]);
  const first = String(name || '').trim().split(/\s+/)[0];

  return (
    <div className={`unlock ${reduce ? 'unlock--still' : ''}`} role="status" aria-live="polite">
      <div className="unlock__stage">
        <div className="unlock__mark" aria-hidden="true">
          <img src="/eb/chip.svg" alt="" width="132" height="132" decoding="sync" />
          <span className="unlock__sheen" />
        </div>
        <div className="unlock__blocks" aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <span key={i} style={{ animationDelay: `${0.15 + i * 0.07}s` }} />)}</div>
        <p className="unlock__text">{first ? `Welcome back, ${first}` : 'Welcome back'}</p>
        <p className="unlock__sub">ADMIN PANEL · PRESS START</p>
      </div>
    </div>
  );
}

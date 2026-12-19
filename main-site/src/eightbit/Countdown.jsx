import { useEffect, useState } from 'react';
import { eventTimes } from '../lib/format.js';

/** Days, hours, minutes and seconds until an event starts. While it runs it says so; once it has ended it shows nothing. */
export default function Countdown({ ev, label = 'STARTS IN', className = '' }) {
  const t = eventTimes(ev);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  if (!t || ev.phase === 'completed') return null;
  const left = t.start.getTime() - now;
  if (now > t.end.getTime()) return null;
  if (left <= 0) return <p className={`eb-cd-live ${className}`}>HAPPENING NOW</p>;
  const s = Math.floor(left / 1000);
  const parts = [[Math.floor(s / 86400), 'DAYS'], [Math.floor((s % 86400) / 3600), 'HRS'], [Math.floor((s % 3600) / 60), 'MIN'], [s % 60, 'SEC']];
  return (
    <div className={`eb-cd ${className}`} role="timer" aria-label={`${label.toLowerCase()} ${parts[0][0]} days ${parts[1][0]} hours ${parts[2][0]} minutes`}>
      <span className="eb-cd-label">{label}</span>
      <div className="eb-cd-boxes" aria-hidden="true">
        {parts.map(([n, u]) => <span key={u} className="eb-cd-box"><b>{String(n).padStart(2, '0')}</b><i>{u}</i></span>)}
      </div>
    </div>
  );
}

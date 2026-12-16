import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { CalendarPlus, Download } from 'lucide-react';
import { eventTimes, googleCalendarUrl, img } from '../lib/format.js';
import API_BASE from '../lib/api.js';
import { Avatar } from './shared.jsx';
import { CountUp } from './fx.jsx';

/* Pieces of the event page: the rotating header photos, the recap numbers, the organising team,
   "Add to calendar" and the burst of colour when a sign-up goes through. */

const HEADER_PHOTOS = 4; // the gallery's first photos (its preview) take turns behind the title

/** The header image. With gallery photos it cross-fades through the banner/poster and the first few photos. */
export function HeaderPhotos({ ev }) {
  const reduce = useReducedMotion();
  const first = ev.banner?.url || ev.poster?.url;
  const photos = [...(first ? [first] : []), ...(ev.gallery || []).slice(0, HEADER_PHOTOS).map((g) => g.url)].filter(Boolean);
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduce || photos.length < 2) return undefined;
    const id = setInterval(() => setI((n) => (n + 1) % photos.length), 5500);
    return () => clearInterval(id);
  }, [reduce, photos.length]);
  if (!photos.length) return null;
  return (
    <div aria-hidden="true" className="absolute inset-0">
      <AnimatePresence initial={false}>
        <motion.img
          key={photos[i]} src={img(photos[i], 1600)} alt="" className="absolute inset-0 h-full w-full object-cover"
          initial={{ opacity: 0, scale: 1.04 }} animate={{ opacity: 0.32, scale: 1 }} exit={{ opacity: 0 }}
          transition={{ opacity: { duration: 1.4, ease: 'easeInOut' }, scale: { duration: 7, ease: 'linear' } }}
        />
      </AnimatePresence>
      {/* keeps the title readable whichever photo is showing */}
      <div className="absolute inset-0 bg-gradient-to-r from-ink/80 via-ink/40 to-transparent" />
    </div>
  );
}

const hoursOf = (ev) => {
  const t = eventTimes(ev);
  if (!t || t.allDay) return null;
  const h = (t.end - t.start) / 3600000;
  return h > 0 && h <= 24 ? Math.round(h * 2) / 2 : null;
};

/** A finished event's numbers in big type: attendance, speakers, hours, photos. Only the ones the event has. */
export function RecapStats({ ev }) {
  if (ev.phase !== 'completed') return null;
  const hours = ev.endTime ? hoursOf(ev) : null;
  const people = (ev.speakers?.length || 0) + (ev.judges?.length || 0) + (ev.mentors?.length || 0);
  const stats = [
    ev.seatsFilled > 0 && { value: ev.seatsFilled, label: ev.seatsFilled === 1 ? 'participant' : 'participants' },
    people > 0 && { value: people, label: ev.speakers?.length === people ? (people === 1 ? 'speaker' : 'speakers') : 'speakers, judges and mentors' },
    hours && { value: hours, label: hours === 1 ? 'hour of hands-on learning' : 'hours of hands-on learning' },
    ev.gallery?.length > 0 && { value: ev.gallery.length, label: 'photos in the gallery', href: '#gallery' },
  ].filter(Boolean);
  if (stats.length < 2) return null; // one number on its own isn't a recap
  return (
    <section aria-label="Event in numbers" className="container-x pt-6 sm:pt-8">
      <dl className={`recap-stats grid grid-cols-2 gap-3 sm:gap-4 ${stats.length >= 4 ? 'lg:grid-cols-4' : stats.length === 3 ? 'lg:grid-cols-3' : ''}`}>
        {stats.map((s) => {
          const body = (
            <>
              <dt className="sr-only">{s.label}</dt>
              <dd className="font-display text-4xl font-bold leading-none tabular-nums sm:text-5xl">
                <CountUp value={s.value} />
              </dd>
              <dd className="recap-dim mt-2 text-sm font-medium">{s.label}</dd>
            </>
          );
          return s.href
            ? <a key={s.label} href={s.href} className="recap-stat block rounded-xl p-5 transition-colors">{body}</a>
            : <div key={s.label} className="recap-stat rounded-xl p-5">{body}</div>;
        })}
      </dl>
    </section>
  );
}

/** "The team behind this event": the core team members the admin ticked, with photos and profile links */
export function Organisers({ list }) {
  if (!list?.length) return null;
  return (
    <section aria-labelledby="organisers-heading">
      <h2 id="organisers-heading" className="mb-1 font-display text-2xl font-bold">The team behind this event</h2>
      <p className="mb-5 text-sm text-ink-500">Core team members of AWS SBG SZABIST who organised it.</p>
      <ul className="flex flex-wrap gap-x-6 gap-y-5">
        {list.map((m) => (
          <li key={m._id}>
            <Link to={`/user/${m.slug}`} className="group flex w-24 flex-col items-center text-center">
              <Avatar name={m.name} photo={m.photo} className="!h-16 !w-16 ring-2 ring-transparent transition group-hover:ring-azure" sizes="64px" />
              <span className="mt-2 text-sm font-semibold leading-snug text-ink group-hover:text-azure">{m.name}</span>
              {m.designation && <span className="text-xs text-ink-500">{m.designation}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Google Calendar, or an .ics file for Apple Calendar and Outlook */
export function AddToCalendar({ ev }) {
  if (ev.phase === 'completed' || !eventTimes(ev)) return null;
  const page = `${window.location.origin}/events/${ev.slug}`;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-100 pt-3 text-sm">
      <span className="font-semibold text-ink">Add to calendar</span>
      <a href={googleCalendarUrl(ev, page)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-azure hover:underline"><CalendarPlus className="h-4 w-4" aria-hidden="true" />Google</a>
      <a href={`${API_BASE}/public/events/${encodeURIComponent(ev.slug)}/calendar.ics`} className="inline-flex items-center gap-1.5 font-semibold text-azure hover:underline"><Download className="h-4 w-4" aria-hidden="true" />Apple / Outlook</a>
    </div>
  );
}

const BURST_COLOURS = ['#5B21B6', '#7C3AED', '#8B5CF6', '#FF9900'];
/** A one-off burst of the four Microsoft colours behind the "You're registered" message */
export function Burst() {
  const reduce = useReducedMotion();
  const [pieces] = useState(() => Array.from({ length: 44 }, (_, i) => {
    const a = (i / 44) * Math.PI * 2 + Math.random() * 0.3;
    const d = 130 + Math.random() * 170;
    return { x: Math.cos(a) * d, y: Math.sin(a) * d * 0.6, r: Math.random() * 540 - 270, s: 9 + Math.random() * 9, c: BURST_COLOURS[i % 4], delay: Math.random() * 0.1 };
  }));
  if (reduce) return null;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 z-10 h-0 w-0">
      {pieces.map((p, i) => (
        <motion.span
          key={i} className="absolute rounded-[3px]" style={{ width: p.s, height: p.s, background: p.c, left: -p.s / 2, top: -p.s / 2 }}
          initial={{ x: 0, y: 0, rotate: 0, opacity: 1, scale: 0.4 }}
          animate={{ x: [0, p.x, p.x * 1.12], y: [0, p.y, p.y + 190], rotate: [0, p.r, p.r * 2.2], opacity: [1, 1, 0], scale: 1 }}
          // Bursts out fast, then drifts down and fades over about 4.5 seconds so it stays on screen
          transition={{ duration: 4.5, delay: p.delay, times: [0, 0.22, 1], ease: [[0.16, 1, 0.3, 1], [0.45, 0, 0.55, 1]],
            opacity: { duration: 4.5, delay: p.delay, times: [0, 0.78, 1] }, scale: { duration: 0.5, delay: p.delay } }}
        />
      ))}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, CalendarPlus, Facebook, Instagram, Linkedin, MapPin } from 'lucide-react';
import { eventTimes, googleCalendarUrl } from '../lib/format.js';
import { CHAPTER_WHATSAPP_INVITE, LimitedSeatsBadge, Mark, MicrosoftMark, publicEventDescription, WhatsAppIcon } from './shared.jsx';
import { Skeleton } from '../components/ui.jsx';

/* Home hero: a short heading, one button, the community link and socials, then the next-event ticket in frosted glass. */

const ease = [0.22, 1, 0.36, 1];
const invite = (s) => s.communityUrl || CHAPTER_WHATSAPP_INVITE;
const day = (d) => new Date(d).toLocaleDateString('en-GB', { day: '2-digit', timeZone: 'Asia/Karachi' });
const mon = (d) => new Date(d).toLocaleDateString('en-GB', { month: 'short', timeZone: 'Asia/Karachi' });
const yr = (d) => new Date(d).toLocaleDateString('en-GB', { year: 'numeric', timeZone: 'Asia/Karachi' });

/** "14:00" -> "2:00 PM" */
const clock12 = (t) => { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); if (!m) return t; const h = Number(m[1]); return `${((h + 11) % 12) + 1}:${m[2]} ${h < 12 ? 'AM' : 'PM'}`; };

function Field({ label, children }) {
  return <div className="min-w-0"><p className="cl-tlabel text-xs font-medium">{label}</p><div className="mt-1 text-[15px] font-semibold leading-snug">{children}</div></div>;
}

/** The venue, with a map pin in place of a "Where" label */
function Place({ children }) {
  return (
    <div className="flex min-w-0 items-start gap-2 text-[15px] font-semibold leading-snug md:col-span-2 lg:col-span-1">
      <MapPin className="cl-tlabel mt-[2px] h-[1.05rem] w-[1.05rem] shrink-0" aria-hidden="true" /><span className="sr-only">Where: </span><span className="min-w-0">{children}</span>
    </div>
  );
}

/** Days, hours, minutes and seconds until the event starts; ticks every second, stops at zero */
function Countdown({ ev }) {
  const start = eventTimes(ev)?.start?.getTime();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!start || start <= Date.now()) return undefined;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [start]);
  if (!start) return null;
  const left = Math.max(0, start - now);
  if (left === 0) return <p className="text-[15px] font-semibold">Happening now</p>;
  const parts = [[Math.floor(left / 86400000), 'days'], [Math.floor(left / 3600000) % 24, 'hrs'], [Math.floor(left / 60000) % 60, 'min'], [Math.floor(left / 1000) % 60, 'sec']];
  return (
    <div className="cl-count grid grid-cols-4 gap-1.5" role="timer" aria-label={`Starts in ${parts[0][0]} days, ${parts[1][0]} hours and ${parts[2][0]} minutes`}>
      {parts.map(([n, unit]) => (
        <div key={unit} className="cl-count-cell flex flex-col justify-center rounded-lg px-1 py-1.5 text-center md:min-h-[88px] lg:min-h-28" aria-hidden="true">
          <span className="block font-display text-[1.35rem] font-bold leading-none tabular-nums md:text-[1.65rem] lg:text-[1.9rem]">{String(n).padStart(2, '0')}</span>
          <span className="cl-tlabel mt-1 block text-[10px] font-medium uppercase tracking-wide">{unit}</span>
        </div>
      ))}
    </div>
  );
}

function Ticket({ next, last }) {
  const reduce = useReducedMotion();
  const st = next?.registrationStatus;
  const open = st === 'open';
  const reg = next?.registration || {};
  const waitlist = st === 'full' && reg.waitlistEnabled;
  const short = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Karachi' });
  const chip = !next ? null : open ? ['open', 'Registration open'] : st === 'upcoming' ? ['soon', reg.opensAt ? `Registration opens ${short(reg.opensAt)}` : 'Registration opens soon'] : st === 'full' ? ['full', waitlist ? 'Full · waitlist open' : 'Fully booked'] : null;
  // Nothing upcoming: the last event fills the main part of the ticket (with a link to its recap), and the stub says so.
  const recap = !next && last;
  const ev = next || last;
  const description = publicEventDescription(ev?.description);
  return (
    <motion.div animate={reduce ? undefined : { y: [0, -6, 0] }} transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}>
      <div className="cl-ticket grid grid-cols-1 md:grid-cols-[1fr_17rem]" data-stub={next ? 'count' : last ? 'loading' : undefined}>
        <MicrosoftMark className="absolute right-4 top-5 z-[1] sm:top-6" />
        {/* "Next event" at the top, the event's name and summary as the headline, the details along the bottom */}
        <div className="flex min-w-0 flex-col justify-between gap-6 p-6 sm:p-7">
        {recap ? (
          <span className="flex items-center gap-2.5 text-base font-semibold sm:text-[17px]">
            <Mark className="h-9 w-9" size={36} />Past event
          </span>
        ) : (
          <span className="flex items-center gap-3 whitespace-nowrap text-[22px] font-bold leading-tight sm:gap-4 sm:text-[30px]">
            <Mark className="h-[48px] w-[48px] drop-shadow-[0_2px_9px_rgba(124, 58, 237,.5)] sm:h-[64px] sm:w-[64px]" size={64} />
            NEXT EVENT
          </span>
        )}
        {ev && (
          <div className="max-w-[44rem] pr-10">
            <p className="font-display text-[clamp(1.5rem,2.6vw,2.15rem)] font-bold leading-[1.12] tracking-[-0.01em]">{ev.title}</p>
            {description && <p className="cl-tdim mt-2 line-clamp-2 text-[15px] font-medium leading-relaxed">{description.split(/\n/)[0]}</p>}
          </div>
        )}
        <div className="grid gap-6 md:grid-cols-[auto_minmax(0,1fr)] md:items-end md:gap-10 lg:grid-cols-[auto_minmax(0,1.35fr)_minmax(0,1fr)]">
          <div>
            <p className="font-display text-[clamp(3rem,6vw,4.5rem)] font-bold leading-[.9] tracking-[-0.03em]">
              {ev ? <>{day(ev.date)}<span className="cl-tdim ml-2 whitespace-nowrap text-[.5em] tracking-normal">{mon(ev.date)}, {yr(ev.date)}</span></> : 'Soon'}
            </p>
            {chip && <span className="cl-regchip mt-3" data-state={chip[0]}>{chip[0] === 'open' && <i aria-hidden="true" />}{chip[1]}</span>}
          </div>
          <Field label={next ? 'Fee' : recap ? 'Recap' : 'Status'}>
            {next ? <span className="block [text-wrap:balance]">{next.fee || 'Free'}</span> : !recap && 'Being planned. Join the community to hear first'}
            {recap && <Link to={`/events/${last.slug}`} className="cl-link flex w-fit items-center gap-1.5 text-sm font-semibold">View recap<ArrowRight className="h-4 w-4" /></Link>}
          </Field>
          <Place>{ev ? `${ev.venue || 'SZABIST Islamabad'}${ev.startTime ? ` · ${clock12(ev.startTime)}` : ''}` : 'SZABIST Islamabad'}</Place>
        </div>
        </div>
        <div className={`cl-stub flex flex-col gap-4 p-6 sm:p-7 ${next ? 'justify-between' : 'justify-center'}`}>
          {next ? (
            <>
              <div className="space-y-2.5">
                <p className="cl-tlabel pr-10 text-xs font-medium leading-7">Starts in</p>
                <Countdown ev={next} />
                <LimitedSeatsBadge ev={next} />
              </div>
              <div className="space-y-2">
                <Link to={`/events/${next.slug}${open || waitlist ? '#register' : ''}`} className="cl-tbtn w-full">{open ? 'Register now' : waitlist ? 'Join the waitlist' : 'See event'}<ArrowRight className="h-4 w-4" /></Link>
                {open && reg.closesAt && <p className="cl-tdim text-xs font-medium">Registration closes {short(reg.closesAt)}</p>}
                <a href={googleCalendarUrl(next, `${window.location.origin}/events/${next.slug}`)} target="_blank" rel="noreferrer" className="cl-link flex w-fit items-center gap-1.5 text-[13px] font-semibold"><CalendarPlus className="h-4 w-4" aria-hidden="true" />Add to calendar</a>
              </div>
            </>
          ) : last ? (
            <>
              <div>
                <p className="cl-tlabel text-xs font-medium">Up next</p>
                <p className="mt-1 text-[15px] font-semibold leading-snug">Next event loading…</p>
                <div className="cl-loading mt-3" role="progressbar" aria-label="The next event is being planned" aria-valuetext="Being planned"><span /></div>
              </div>
            </>
          ) : <p className="cl-tlabel text-xs font-medium">AWS SBG · SZABIST Islamabad</p>}
        </div>
      </div>
    </motion.div>
  );
}

export function HomeHero({ s, hero, loading, delay, next, nextLoading, past, cta }) {
  const socials = [[s.social?.instagram, 'Instagram', Instagram], [s.social?.linkedin, 'LinkedIn', Linkedin], [s.social?.facebook, 'Facebook', Facebook]].filter(([u]) => u?.trim());
  return (
    <section className="hero-on cl-hero relative text-white">
      <div aria-hidden className="hero-fade pointer-events-none absolute inset-0" />
      <div className="container-x relative pb-16 pt-7 sm:pb-24 sm:pt-20 lg:pt-8">
        {loading ? <div className="space-y-4"><Skeleton className="h-28 w-full max-w-3xl bg-white/10" /><Skeleton className="h-16 w-full max-w-md bg-white/10" /></div> : (<>
        <motion.h1 initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay, duration: 0.6, ease }} className="cl-hero-title max-w-3xl font-sans text-[clamp(2.5rem,5.4vw,4.4rem)] font-bold leading-[1.04] tracking-[-0.035em] [text-wrap:balance]">
          {hero.heading || (
            <>Learn, build, and grow at{' '}
              {/* SZABIST University's own logo in place of the word; day and night versions */}
              <span className="cl-uni"><img src="/brand/szabist-university-blue.png" alt="SZABIST University" className="cl-uni-day" /><img src="/brand/szabist-university-night.png" alt="" aria-hidden="true" className="cl-uni-night" /></span>
            </>
          )}
        </motion.h1>
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: delay + 0.12, duration: 0.6, ease }}>
          <p className="cl-sub mt-5 max-w-md text-lg leading-relaxed">{hero.description || 'Workshops, hackathons and a community of students building real skills in cloud, AI and software.'}</p>
          <div className="cl-hero-actions mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
            {cta}
            {invite(s) && <a href={invite(s)} target="_blank" rel="noreferrer" className="cl-link cl-join inline-flex items-center gap-2 text-[15px] font-semibold"><WhatsAppIcon />Join the community<ArrowRight className="h-4 w-4" /></a>}
            <span className="cl-rule hidden h-5 w-px sm:block" aria-hidden />
            <div className="flex items-center gap-1 max-sm:hidden">
              {socials.map(([u, name, Icon]) => <a key={name} href={u} target="_blank" rel="noreferrer" aria-label={name} title={name} className="cl-icon grid h-11 w-11 place-items-center rounded-full"><Icon className="h-[1.4rem] w-[1.4rem]" aria-hidden="true" /></a>)}
            </div>
          </div>
        </motion.div>
        </>)}
        <motion.div className="mt-14 sm:mt-20 lg:mt-8" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: delay + 0.3, duration: 0.7, ease }}>
          {nextLoading ? <Skeleton className="h-56 w-full rounded-[20px] bg-white/10 md:h-44" /> : <Ticket next={next} last={past.data?.items?.[0]} />}
        </motion.div>
      </div>
    </section>
  );
}

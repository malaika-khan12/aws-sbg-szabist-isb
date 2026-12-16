import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, CalendarPlus, Cloud, Database, Facebook, Instagram, Linkedin, MapPin, Server, Zap } from 'lucide-react';
import { eventTimes, googleCalendarUrl } from '../lib/format.js';
import { CHAPTER_WHATSAPP_INVITE, LimitedSeatsBadge, Mark, WhatsAppIcon } from './shared.jsx';
import { Skeleton } from '../components/ui.jsx';

/* Home hero: a headline with a changing word, one button, and a live terminal window.
   Underneath, a wide bar shows the next event (or the latest one, or "being planned"). */

const ease = [0.22, 1, 0.36, 1];
const invite = (s) => s.communityUrl || CHAPTER_WHATSAPP_INVITE;
const WORDS = ['together.', 'with AI.', 'at scale.', 'from campus.'];
const day = (d) => new Date(d).toLocaleDateString('en-GB', { day: '2-digit', timeZone: 'Asia/Karachi' });
const mon = (d) => new Date(d).toLocaleDateString('en-GB', { month: 'short', timeZone: 'Asia/Karachi' });
const clock12 = (t) => { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); if (!m) return t; const h = Number(m[1]); return `${((h + 11) % 12) + 1}:${m[2]} ${h < 12 ? 'AM' : 'PM'}`; };

/** The word after "Build on the cloud," changes every few seconds */
function RotatingWord() {
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduce) return undefined;
    const id = setInterval(() => setI((n) => (n + 1) % WORDS.length), 2600);
    return () => clearInterval(id);
  }, [reduce]);
  return (
    <span className="relative inline-grid align-bottom">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={WORDS[i]} className="aw-gradient-text col-start-1 row-start-1 whitespace-nowrap"
          initial={reduce ? false : { y: '60%', opacity: 0, filter: 'blur(6px)' }} animate={{ y: 0, opacity: 1, filter: 'blur(0px)' }}
          exit={reduce ? undefined : { y: '-60%', opacity: 0, filter: 'blur(6px)' }} transition={{ duration: 0.45, ease }}>
          {WORDS[i]}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/* A terminal that types a few commands, shows their output, then starts over */
const SCRIPT = [
  { cmd: 'aws sts get-caller-identity', out: ['{ "Community": "AWS SBG SZABIST",', '  "Role": "Builder" }'] },
  { cmd: 'git clone szabist/workshops', out: ['Cloning into \'workshops\'... done'] },
  { cmd: './deploy --teams all', out: ['✔ operations  ✔ media  ✔ events', '✔ technical   ✔ outreach'] },
];

function Terminal() {
  const reduce = useReducedMotion();
  const [step, setStep] = useState(reduce ? SCRIPT.length : 0); // which command is being typed
  const [typed, setTyped] = useState(0);
  const [showOut, setShowOut] = useState(false);

  useEffect(() => {
    if (reduce) return undefined;
    let timer;
    if (step >= SCRIPT.length) { timer = setTimeout(() => { setStep(0); setTyped(0); setShowOut(false); }, 4200); return () => clearTimeout(timer); }
    const cmd = SCRIPT[step].cmd;
    if (typed < cmd.length) timer = setTimeout(() => setTyped((n) => n + 1), 38 + Math.random() * 40);
    else if (!showOut) timer = setTimeout(() => setShowOut(true), 280);
    else timer = setTimeout(() => { setStep((n) => n + 1); setTyped(0); setShowOut(false); }, 1100);
    return () => clearTimeout(timer);
  }, [step, typed, showOut, reduce]);

  const lines = SCRIPT.map((s, i) => ({ ...s, state: i < step ? 'done' : i === step ? 'live' : 'wait' }));
  return (
    <div className="aw-term" role="img" aria-label="A terminal window typing AWS command line examples">
      <div className="aw-term-bar">
        <i /><i /><i /><span>builder@szabist: ~/cloud</span>
      </div>
      <div className="aw-term-body" aria-hidden="true">
        {lines.map((l) => l.state !== 'wait' && (
          <div key={l.cmd} className="mb-2.5">
            <p><span className="aw-prompt">$</span> {l.state === 'live' ? l.cmd.slice(0, typed) : l.cmd}{l.state === 'live' && !showOut && <b className="aw-caret" />}</p>
            {(l.state === 'done' || showOut) && l.out.map((o) => <p key={o} className="aw-out">{o}</p>)}
          </div>
        ))}
        {step >= SCRIPT.length && <p><span className="aw-prompt">$</span> <b className="aw-caret" /></p>}
      </div>
    </div>
  );
}

/** Days, hours, minutes and seconds until the event starts; ticks every second */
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
  if (left === 0) return <p className="text-sm font-semibold">Happening now</p>;
  const parts = [[Math.floor(left / 86400000), 'd'], [Math.floor(left / 3600000) % 24, 'h'], [Math.floor(left / 60000) % 60, 'm'], [Math.floor(left / 1000) % 60, 's']];
  return (
    <div className="flex gap-1.5" role="timer" aria-label={`Starts in ${parts[0][0]} days, ${parts[1][0]} hours and ${parts[2][0]} minutes`}>
      {parts.map(([n, u]) => (
        <span key={u} className="aw-count" aria-hidden="true"><b>{String(n).padStart(2, '0')}</b><small>{u}</small></span>
      ))}
    </div>
  );
}

function NextEventBar({ next, last }) {
  const st = next?.registrationStatus;
  const open = st === 'open';
  const reg = next?.registration || {};
  const waitlist = st === 'full' && reg.waitlistEnabled;
  const ev = next || last;
  return (
    <div className="aw-bar">
      <div className="flex min-w-0 items-center gap-4">
        <span className="aw-bar-label"><i className={next ? 'aw-live' : ''} aria-hidden="true" />{next ? 'Next event' : last ? 'Latest event' : 'Next event'}</span>
        {ev ? (
          <div className="min-w-0">
            <p className="truncate font-display text-lg font-bold sm:text-xl">{ev.title}</p>
            <p className="aw-dim mt-0.5 flex flex-wrap items-center gap-x-3 text-sm">
              <span>{day(ev.date)} {mon(ev.date)}</span>
              <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" aria-hidden="true" />{ev.venue || 'SZABIST Islamabad'}{ev.startTime ? ` · ${clock12(ev.startTime)}` : ''}</span>
              {next && <LimitedSeatsBadge ev={next} />}
            </p>
          </div>
        ) : (
          <div>
            <p className="font-display text-lg font-bold sm:text-xl">Something is being planned</p>
            <p className="aw-dim mt-0.5 text-sm">Join the community to hear first.</p>
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3 sm:gap-4">
        {next && <Countdown ev={next} />}
        {next ? (
          <div className="flex items-center gap-3">
            <Link to={`/events/${next.slug}${open || waitlist ? '#register' : ''}`} className="aw-btn">{open ? 'Register now' : waitlist ? 'Join the waitlist' : 'See event'}<ArrowRight className="h-4 w-4" /></Link>
            <a href={googleCalendarUrl(next, `${window.location.origin}/events/${next.slug}`)} target="_blank" rel="noreferrer" className="aw-icon" aria-label="Add to calendar" title="Add to calendar"><CalendarPlus className="h-[1.15rem] w-[1.15rem]" /></a>
          </div>
        ) : last ? <Link to={`/events/${last.slug}`} className="aw-btn aw-btn-ghost">View recap<ArrowRight className="h-4 w-4" /></Link>
          : <Link to="/events" className="aw-btn aw-btn-ghost">All events<ArrowRight className="h-4 w-4" /></Link>}
      </div>
    </div>
  );
}

const FLOATERS = [
  { Icon: Server, label: 'EC2', cls: 'aw-float-a' },
  { Icon: Database, label: 'DynamoDB', cls: 'aw-float-b' },
  { Icon: Cloud, label: 'S3', cls: 'aw-float-c' },
  { Icon: Zap, label: 'Lambda', cls: 'aw-float-d' },
];

export function HomeHero({ s, hero, loading, delay, next, nextLoading, past, cta }) {
  const reduce = useReducedMotion();
  const socials = [[s.social?.instagram, 'Instagram', Instagram], [s.social?.linkedin, 'LinkedIn', Linkedin], [s.social?.facebook, 'Facebook', Facebook]].filter(([u]) => u?.trim());
  const rise = (d) => ({ initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { delay: delay + d, duration: 0.65, ease } });
  return (
    <section className="aw-hero relative">
      <div className="container-x relative pb-12 pt-10 sm:pb-16 sm:pt-16 lg:pt-14">
        <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:gap-8">
          <div>
            {loading ? <div className="space-y-4"><Skeleton className="h-8 w-72 bg-white/10" /><Skeleton className="h-28 w-full max-w-xl bg-white/10" /></div> : (<>
              <motion.p {...rise(0)} className="aw-pill"><Mark className="h-5 w-5" />AWS Student Builder Group<span aria-hidden="true">·</span>SZABIST Islamabad</motion.p>
              <motion.h1 {...rise(0.08)} className="aw-title mt-6 font-display text-[clamp(2.6rem,6vw,4.9rem)] font-extrabold leading-[1.02] tracking-[-0.03em]">
                {hero.heading || <>Build on the cloud,<br /><RotatingWord /></>}
              </motion.h1>
              <motion.p {...rise(0.18)} className="aw-dim mt-6 max-w-lg text-lg leading-relaxed">{hero.description || 'Workshops, hackathons and a community of students building real skills in cloud, AI and software.'}</motion.p>
              <motion.div {...rise(0.28)} className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-4">
                {cta}
                {invite(s) && <a href={invite(s)} target="_blank" rel="noreferrer" className="aw-link inline-flex items-center gap-2 text-[15px] font-semibold"><WhatsAppIcon />Join the community<ArrowRight className="h-4 w-4" /></a>}
                {socials.length > 0 && <span className="aw-rule hidden h-5 w-px sm:block" aria-hidden />}
                <div className="flex items-center gap-1 max-sm:hidden">
                  {socials.map(([u, name, Icon]) => <a key={name} href={u} target="_blank" rel="noreferrer" aria-label={name} title={name} className="aw-icon"><Icon className="h-[1.25rem] w-[1.25rem]" aria-hidden="true" /></a>)}
                </div>
              </motion.div>
              <motion.ul {...rise(0.38)} className="mt-9 flex flex-wrap gap-2 text-sm font-medium" aria-label="What we do">
                {['Workshops', 'Hackathons', 'Mentorship', 'Cloud & AI'].map((t) => <li key={t} className="aw-tag">{t}</li>)}
              </motion.ul>
            </>)}
          </div>
          <motion.div className="relative" initial={{ opacity: 0, y: 26, rotate: reduce ? 0 : 1.5 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ delay: delay + 0.2, duration: 0.8, ease }}>
            <Terminal />
            {!reduce && FLOATERS.map(({ Icon, label, cls }) => (
              <span key={label} className={`aw-chip ${cls}`} aria-hidden="true"><Icon className="h-4 w-4" />{label}</span>
            ))}
          </motion.div>
        </div>
        <motion.div className="mt-14 sm:mt-16" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: delay + 0.45, duration: 0.7, ease }}>
          {nextLoading ? <Skeleton className="h-24 w-full rounded-2xl bg-white/10" /> : <NextEventBar next={next} last={past.data?.items?.[0]} />}
        </motion.div>
      </div>
    </section>
  );
}

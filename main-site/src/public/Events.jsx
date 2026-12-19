import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { CalendarDays, ExternalLink, MapPin, Plus, Trash2, Trophy } from 'lucide-react';
import { api } from '../lib/api.js';
import { useApi, useDebounced } from '../lib/hooks.js';
import { fmtDate, fmtDateTime, img, label } from '../lib/format.js';
import Countdown from '../eightbit/Countdown.jsx';
import { Avatar, EventCard, LimitedSeatsBadge, MicrosoftMark, Notice, PageTop, publicEventDescription, RegBadge, TextField } from './shared.jsx';
import { Button, ErrorState, Skeleton, Select } from '../components/ui.jsx';
import NotFound from './NotFound.jsx';
import RegistrationWizard from './RegistrationWizard.jsx';
import Gallery from './Gallery.jsx';
import { AddToCalendar, Burst, HeaderPhotos, Organisers, RecapStats } from './EventExtras.jsx';

const CATS = ['workshop', 'hackathon', 'seminar', 'bootcamp', 'competition', 'meetup', 'webinar', 'other'];

export function Events() {
  const [phase, setPhase] = useState('upcoming'); const [category, setCategory] = useState(''); const [q, setQ] = useState(''); const [page, setPage] = useState(1);
  const dq = useDebounced(q);
  // Past events show as one timeline (all of them, newest first); upcoming ones as pages of cards
  const past = phase === 'completed';
  const { data, loading, error, reload } = useApi('/public/events', { phase, category, q: dq, page: past ? 1 : page, limit: past ? 60 : 9 });
  return (
    <>
      <PageTop title="Events" intro="Workshops, hackathons, and talks for students." />
      <div className="container-x pb-10 sm:pb-12">
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-lg bg-white p-1 ring-1 ring-slate-200" role="tablist">
            {[['upcoming', 'Upcoming'], ['completed', 'Past']].map(([k, l]) => <button key={k} role="tab" aria-selected={phase === k} onClick={() => { setPhase(k); setPage(1); }} className={`rounded-md px-4 py-1.5 text-sm font-semibold ${phase === k ? 'bg-ink text-white' : 'text-ink-500'}`}>{l}</button>)}
          </div>
          <Select className="input w-auto" value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }} aria-label="Category"><option value="">All categories</option>{CATS.map((c) => <option key={c} value={c}>{label(c)}</option>)}</Select>
          <input className="input max-w-xs" placeholder="Search events…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Search events" />
        </div>
        {error ? <ErrorState error={error} onRetry={reload} /> : loading ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-72" />)}</div>
          : data?.items?.length ? (
            <>
              {past ? <Timeline items={data.items} /> : <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{data.items.map((e, i) => <EventCard key={e._id} ev={e} i={i} />)}</div>}
              {!past && data.pages > 1 && <div className="mt-8 flex items-center justify-center gap-3"><Button variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button><span className="text-sm text-ink-500">Page {page} of {data.pages}</span><Button variant="secondary" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</Button></div>}
            </>
          ) : <p className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-ink-500">{phase === 'upcoming' ? 'No upcoming events yet — check back soon, or join the community to hear first.' : 'No past events to show.'}</p>}
      </div>
    </>
  );
}

const yearOf = (d) => new Date(d).toLocaleDateString('en-GB', { year: 'numeric', timeZone: 'Asia/Karachi' });
const monthDay = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Karachi' });

/** Past events on a vertical line, grouped by year: how long the chapter has been running, at a glance */
function Timeline({ items }) {
  const years = [];
  for (const ev of items) {
    const y = yearOf(ev.date);
    if (years.at(-1)?.year !== y) years.push({ year: y, events: [] });
    years.at(-1).events.push(ev);
  }
  const first = years.at(-1)?.year;
  return (
    <div className="timeline relative">
      {first && <p className="mb-6 text-sm text-ink-500">{items.length} events since {first}.</p>}
      <ol className="space-y-10">
        {years.map(({ year, events }) => (
          <li key={year}>
            <h2 className="timeline-year relative mb-4 font-display text-3xl font-bold">{year}</h2>
            <ol className="space-y-4">
              {events.map((ev, i) => (
                <li key={ev._id} className="timeline-item relative">
                  <Link to={`/events/${ev.slug}`} className="timeline-card group grid grid-cols-[5.5rem_1fr] items-center gap-4 rounded-xl border border-slate-200 bg-white p-3 transition-colors hover:border-azure/50 sm:grid-cols-[8rem_1fr] sm:gap-5">
                    <div className="aspect-[4/5] overflow-hidden rounded-lg bg-ink">
                      {ev.poster?.url || ev.banner?.url
                        ? <img src={img(ev.poster?.url || ev.banner?.url, 300)} alt="" loading={i > 3 ? 'lazy' : 'eager'} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                        : <div className="h-full w-full grid-bg" />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold tabular-nums text-azure">{monthDay(ev.date)}<span className="ml-2 font-medium text-ink-500">{label(ev.category)}</span></p>
                      <h3 className="mt-1 font-display text-lg font-semibold leading-snug text-ink group-hover:text-azure sm:text-xl">{ev.title}</h3>
                      {ev.venue && <p className="mt-1 text-sm text-ink-500">{ev.venue}</p>}
                    </div>
                  </Link>
                </li>
              ))}
            </ol>
          </li>
        ))}
      </ol>
    </div>
  );
}

function RegisterForm({ ev, onDone }) {
  const blank = { name: '', email: '', universityId: '', department: '', semester: '', phone: '', website: '', teamName: '', projectTitle: '', members: [] };
  const [f, setF] = useState(blank);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const set = (k) => (v) => setF((c) => ({ ...c, [k]: v }));
  const setMember = (i, k, v) => setF((c) => ({ ...c, members: c.members.map((m, j) => (j === i ? { ...m, [k]: v } : m)) }));
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      const { teamName, projectTitle, members, ...rest } = f;
      const body = ev.isTeamEvent ? { ...rest, team: { teamName, projectTitle, leaderName: f.name, members: members.filter((m) => m.name || m.email) } } : rest;
      onDone(await api.post(`/public/events/${ev.slug}/register`, body));
    } catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="space-y-3">
      {err && <Notice tone="red">{err}</Notice>}
      <TextField label={ev.isTeamEvent ? 'Your name (team leader)' : 'Full name'} required value={f.name} onChange={set('name')} />
      <TextField label="Email" type="email" required value={f.email} onChange={set('email')} />
      <TextField label="University ID" required value={f.universityId} onChange={set('universityId')} />
      <div className="grid grid-cols-2 gap-3"><TextField label="Department" value={f.department} onChange={set('department')} /><TextField label="Semester" value={f.semester} onChange={set('semester')} /></div>
      <TextField label="Phone / WhatsApp" type="tel" value={f.phone} onChange={set('phone')} />
      {ev.isTeamEvent && (
        <fieldset className="space-y-3 rounded-lg border border-slate-200 p-3">
          <legend className="px-1 text-sm font-bold">Team ({ev.teamSize?.min}–{ev.teamSize?.max} people incl. you)</legend>
          <TextField label="Team name" required value={f.teamName} onChange={set('teamName')} />
          <TextField label="Project title" value={f.projectTitle} onChange={set('projectTitle')} />
          {f.members.map((m, i) => (
            <div key={i} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
              <TextField label={`Member ${i + 1}`} value={m.name} onChange={(v) => setMember(i, 'name', v)} required />
              <TextField label="Email" type="email" value={m.email} onChange={(v) => setMember(i, 'email', v)} required />
              <button type="button" aria-label="Remove member" className="mb-1 rounded p-2 text-slate-400 hover:text-red-600" onClick={() => setF((c) => ({ ...c, members: c.members.filter((_, j) => j !== i) }))}><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
          {f.members.length + 1 < (ev.teamSize?.max || 1) && <Button type="button" variant="secondary" size="sm" onClick={() => setF((c) => ({ ...c, members: [...c.members, { name: '', email: '' }] }))}><Plus className="h-3.5 w-3.5" />Add team member</Button>}
        </fieldset>
      )}
      <input type="text" name="website" value={f.website} onChange={(e) => set('website')(e.target.value)} className="hidden" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <Button type="submit" loading={busy} className="w-full btn-lg">Register</Button>
    </form>
  );
}

const People = ({ title, list }) => list?.length ? (
  <section><h2 className="mb-4 font-display text-2xl font-bold">{title}</h2>
    <div className="grid gap-5 sm:grid-cols-2">{list.map((p) => (
      <div key={p._id || p.name} className="flex gap-4"><Avatar name={p.name} photo={p.photo} className="h-16 w-16 shrink-0" />
        <div><p className="font-display font-semibold">{p.name}</p><p className="text-sm text-ink-500">{[p.title, p.organization].filter(Boolean).join(', ')}</p>{p.bio && <p className="mt-1 text-sm">{p.bio}</p>}{p.linkedin && <a href={p.linkedin} target="_blank" rel="noreferrer" className="text-sm font-semibold text-azure">LinkedIn</a>}</div></div>))}
    </div></section>
) : null;

/** The day's programme as a timeline: time on the left, a dot on the line, the session beside it */
function Agenda({ list }) {
  return (
    <section className="card p-5 sm:p-6">
      <h2 className="mb-4 font-display text-xl font-bold">Agenda</h2>
      <ol className="agenda-line">
        {list.map((a, i) => (
          <li key={i} className="relative grid grid-cols-[4.75rem_1fr] gap-3 pb-4 last:pb-0">
            <span className="pt-px text-[13px] font-semibold tabular-nums text-azure">{a.time}</span>
            <div className="agenda-item min-w-0 pl-5">
              <p className="text-[15px] font-semibold leading-snug">{a.title}</p>
              {a.description && <p className="mt-0.5 text-sm leading-relaxed text-ink-500">{a.description}</p>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function EventDetail() {
  const { slug } = useParams();
  const { data: ev, loading, error, reload } = useApi(`/public/events/${slug}`);
  // "Register now" on the home ticket links to #register: once the event has loaded, bring the registration box into view
  const { hash } = useLocation();
  const loaded = !!ev;
  useEffect(() => {
    if (hash !== '#register' || !loaded) return undefined;
    const t = setTimeout(() => {
      const el = document.getElementById('register');
      if (!el) return;
      const y = el.getBoundingClientRect().top + window.scrollY - 96;
      if (window.__mlsaLenis) window.__mlsaLenis.scrollTo(y); else window.scrollTo({ top: y, behavior: 'smooth' });
    }, 350);
    return () => clearTimeout(t);
  }, [hash, loaded]);
  const [result, setResult] = useState(null);
  // After signing up, the short confirmation replaces the long form: bring it into view
  useEffect(() => {
    if (!result) return;
    const el = document.getElementById('register');
    if (!el || el.getBoundingClientRect().top >= 0) return;
    const y = el.getBoundingClientRect().top + window.scrollY - 96;
    if (window.__mlsaLenis) window.__mlsaLenis.scrollTo(y); else window.scrollTo({ top: y, behavior: 'smooth' });
  }, [result]);
  // Refreshing after a sign-up keeps the page on screen (no skeleton flash); only a first load or a new event shows it
  if (loading && (!ev || ev.slug !== slug)) return <div className="container-x space-y-4 py-16"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-72 w-full" /></div>;
  if (error?.status === 404) return <NotFound />;
  if (error) return <div className="container-x py-16"><ErrorState error={error} onRetry={reload} /></div>;

  const st = ev.registrationStatus; const canRegister = st === 'open'; // no waitlist: a full event takes no more sign-ups
  // When the event registers through a Google Form, that link replaces the on-site form
  const isGoogleForm = (u) => /docs\.google\.com\/forms|forms\.gle\//i.test(u || '');
  const formLink = (ev.externalLinks || []).find((l) => isGoogleForm(l.url));
  const otherLinks = (ev.externalLinks || []).filter((l) => l !== formLink);
  const hero = ev.banner?.url || ev.poster?.url;
  const description = publicEventDescription(ev.description);
  const registrationFollowsPosterOnMobile = Boolean(ev.poster?.url) && ev.phase !== 'completed';
  const regCard = (
      <div id="register" className={`card scroll-mt-24 space-y-4 p-5 ${registrationFollowsPosterOnMobile ? 'max-lg:order-1 max-lg:mx-auto max-lg:w-full max-lg:max-w-md' : ''}`}>
        <div className="flex items-start gap-3">
          <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-[1.6rem] font-bold leading-tight min-[360px]:text-3xl min-[390px]:text-4xl lg:text-xl">Registration</h2>
            <div className="reg-badges flex flex-nowrap items-center gap-2">
              <LimitedSeatsBadge ev={ev} />
              <RegBadge ev={ev} />
            </div>
          </div>
          <MicrosoftMark />
        </div>
        {ev.fee && (
          <p className="flex flex-wrap items-baseline gap-x-2 text-sm"><span className="font-semibold text-ink">Fee</span><span className="text-ink-700">{ev.fee}</span></p>
        )}
        {ev.registration.closesAt && st === 'open' && <p className="text-sm text-ink-500">Closes {fmtDateTime(ev.registration.closesAt)}</p>}
        {st === 'upcoming' && ev.registration.opensAt && <p className="text-sm text-ink-500">Opens {fmtDateTime(ev.registration.opensAt)}</p>}
        {result ? <div className="relative"><Burst /><Notice tone="green"><b>{result.needsReceipt ? 'Registration received' : result.message}</b><br />{result.needsReceipt
            ? <>We’ll check your payment and email your ticket to <b className="break-all">{result.email}</b>. Keep an eye on your inbox, and your spam folder too.</>
            : <>We’ll use {result.email ? <b className="break-all">{result.email}</b> : 'the email you gave'} for updates.</>}</Notice></div>
          : canRegister && formLink ? <a href={formLink.url} target="_blank" rel="noreferrer" className="btn btn-primary btn-lg w-full">Register on Google Forms <ExternalLink className="h-4 w-4" /></a>
          : canRegister && ev.isTeamEvent ? <RegisterForm ev={ev} onDone={(r) => { setResult(r); reload(); }} />
          : canRegister ? <RegistrationWizard ev={ev} onDone={(r) => { setResult(r); reload(); }} />
          : <Notice tone="amber">{st === 'full' ? <><b>This event is full.</b> Registration is closed.</> : st === 'upcoming' ? 'Registration has not opened yet.' : ev.phase === 'completed' ? 'This event has finished.' : 'Registration is closed.'}</Notice>}
        {[...otherLinks.map((l) => [l.label, l.url]), ...(ev.submissionLink ? [['Submit your project', ev.submissionLink]] : [])].filter(([, u]) => u).map(([l, u]) => (
          <a key={u} href={u} target="_blank" rel="noreferrer" className="btn btn-secondary w-full"><ExternalLink className="h-4 w-4" />{l || 'Open link'}</a>))}
        <AddToCalendar ev={ev} />
        {ev.certificates && <p className="border-t border-slate-100 pt-3 text-sm text-ink-500"><b className="text-ink">Certificates:</b> {ev.certificates}</p>}
      </div>
  );
  return (
    <>
      <div className="relative overflow-hidden bg-ink text-white">
        {hero && <HeaderPhotos ev={ev} />}
        <div className="container-x relative pb-6 pt-8 sm:pb-7 sm:pt-10">
          <p className="mb-3 text-sm font-semibold text-signal">{label(ev.category)}</p>
          <h1 className="max-w-3xl font-display text-4xl font-bold sm:text-5xl">{ev.title}</h1>
          <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-slate-200">
            <span className="flex items-center gap-2"><CalendarDays className="h-5 w-5" />{fmtDate(ev.date)}{ev.startTime ? `, ${ev.startTime}${ev.endTime ? `–${ev.endTime}` : ''}` : ''}</span>
            {ev.venue && <span className="flex items-center gap-2"><MapPin className="h-5 w-5" />{ev.venue}</span>}
          </div>
          <Countdown ev={ev} className="eb-event-cd" />
        </div>
      </div>

      <RecapStats ev={ev} />

      <div className={`container-x grid items-start gap-6 pb-10 pt-6 sm:pt-8 ${ev.poster?.url ? 'lg:grid-cols-[minmax(0,26rem)_1fr] lg:gap-8' : ''}`}>
        {ev.poster?.url && (
          <div className={`mx-auto w-full max-w-md ${registrationFollowsPosterOnMobile ? 'max-lg:contents lg:space-y-6' : 'space-y-6'}`}>
            <img src={img(ev.poster.url, 900)} alt={`${ev.title} poster`} className="mx-auto w-full max-w-md rounded-xl shadow" />
            {ev.agenda?.length > 0 && (
              <div className={registrationFollowsPosterOnMobile ? 'max-lg:order-2' : undefined}>
                <Agenda list={ev.agenda} />
              </div>
            )}
          </div>
        )}
        <div className={`min-w-0 ${registrationFollowsPosterOnMobile ? 'max-lg:contents lg:space-y-5' : 'space-y-5'}`}>
          {regCard}
          <div className={`space-y-5 ${registrationFollowsPosterOnMobile ? 'max-lg:order-3' : ''} ${registrationFollowsPosterOnMobile && ev.agenda?.length ? 'max-lg:-mt-1' : ''}`}>
            {description && (
              <section className="card p-5 sm:p-6">
                <h2 className="mb-3 font-display text-xl font-bold">About this event</h2>
                <div className="prose-plain text-[0.95rem] leading-relaxed text-ink-700">{description}</div>
              </section>
            )}
            {ev.extraInfo && (
              <section className="card p-5 sm:p-6">
                <h2 className="mb-3 font-display text-xl font-bold">Good to know</h2>
                <p className="prose-plain text-[0.95rem] leading-relaxed text-ink-700">{ev.extraInfo}</p>
              </section>
            )}
            <Link to="/events" className="inline-block text-sm font-semibold text-azure">← All events</Link>
          </div>
        </div>
      </div>

      {((ev.agenda?.length && !ev.poster?.url) || ev.speakers?.length || ev.judges?.length || ev.mentors?.length || ev.winners?.length || ev.recap || ev.gallery?.length || ev.sponsors?.length || ev.organisers?.length) ? (
      <div className="container-x pb-10 sm:pb-12">
        <div className="min-w-0 space-y-10">
          {ev.agenda?.length > 0 && !ev.poster?.url && (
            <section><h2 className="mb-4 font-display text-2xl font-bold">Agenda</h2>
              <ol className="divide-y divide-slate-200 border-y border-slate-200">{ev.agenda.map((a, i) => <li key={i} className="grid gap-1 py-3 sm:grid-cols-[8rem_1fr]"><span className="font-semibold text-azure">{a.time}</span><div><p className="font-semibold">{a.title}</p>{a.description && <p className="text-sm text-ink-500">{a.description}</p>}</div></li>)}</ol></section>
          )}
          <People title="Speakers" list={ev.speakers} /><People title="Judges" list={ev.judges} /><People title="Mentors" list={ev.mentors} />
          <Organisers list={ev.organisers} />
          {ev.winners?.length > 0 && (
            <section><h2 className="mb-4 flex items-center gap-2 font-display text-2xl font-bold"><Trophy className="h-6 w-6 text-signal" />Winners</h2>
              <ul className="divide-y divide-slate-200 border-y border-slate-200">{ev.winners.map((w, i) => <li key={i} className="flex flex-wrap items-baseline gap-x-4 py-3"><span className="w-20 font-display font-bold text-azure">{w.position}</span><span className="font-semibold">{w.name}</span>{w.project && <span className="text-ink-500">{w.project}</span>}</li>)}</ul></section>
          )}
          {ev.recap && <section><h2 className="mb-3 font-display text-2xl font-bold">Recap</h2><p className="prose-plain">{ev.recap}</p></section>}
          {ev.gallery?.length > 0 && <section id="gallery" className="scroll-mt-24"><h2 className="mb-4 font-display text-2xl font-bold">Gallery</h2><Gallery images={ev.gallery} title={ev.title} /></section>}
          {ev.sponsors?.length > 0 && <section><h2 className="mb-4 font-display text-2xl font-bold">Supported by</h2><div className="flex flex-wrap gap-4">{ev.sponsors.map((s) => <div key={s._id} className="logo-tile grid h-20 w-36 place-items-center rounded-lg border border-slate-200 bg-white p-3">{s.logo?.url ? <img src={img(s.logo.url, 240)} alt={s.name} className="max-h-full max-w-full object-contain" /> : <span className="font-bold">{s.name}</span>}</div>)}</div></section>}
        </div>
      </div>
      ) : null}
    </>
  );
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Cloud, Code2, Cpu, Facebook, Github, Globe, Instagram, Lightbulb, Linkedin, Rocket, Trophy, Twitter, Users, Youtube } from 'lucide-react';
import { useSite } from '../lib/site.jsx';
import { cx, fmtDate, img, initials, label } from '../lib/format.js';
import { Reveal, SplitWords, Tilt } from './fx.jsx';

export const ICONS = { code: Code2, cloud: Cloud, users: Users, lightbulb: Lightbulb, trophy: Trophy, book: BookOpen, rocket: Rocket, cpu: Cpu };

/** Placeholder chapter mark (a generic purple chip). Replace with the official AWS Student Builder Group logo:
    put the file in public/brand/ and swap this component's body for an <img>. */
export const Mark = ({ className = 'h-8 w-8' }) => (
  <svg viewBox="0 0 48 48" aria-hidden="true" className={cx('shrink-0', className)}>
    <rect x="12" y="12" width="24" height="24" rx="5" fill="#7C3AED" />
    <rect x="18" y="18" width="12" height="12" rx="2.5" fill="#0E0524" />
    <g stroke="#A78BFA" strokeWidth="3" strokeLinecap="round">
      <path d="M18 6v6M24 6v6M30 6v6M18 36v6M24 36v6M30 36v6M6 18h6M6 24h6M6 30h6M36 18h6M36 24h6M36 30h6" />
    </g>
  </svg>
);

/** Kept so existing pages still import it; the Microsoft logo is gone, so it renders nothing. */
export const MicrosoftMark = () => null;

/** Text wordmark: chapter name over the university. light: always the light-on-dark version. */
export const Wordmark = ({ light, className = '' }) => (
  <span className={cx('flex flex-col leading-tight', className)} aria-hidden>
    <span className={cx('font-display text-[15px] font-extrabold', light ? 'text-white' : 'text-white mlsa-wm-text')}>AWS Student Builder Group</span>
    <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-violet-300">SZABIST Islamabad</span>
  </span>
);

/** Site logo: the badge and the wordmark beside it. glow: a beam of light keeps travelling around the badge's edge (site header, every page). */
export function Logo({ light, glow }) {
  const { settings } = useSite();
  const g = settings.general || {};
  return (
    <Link to="/" className="flex items-center gap-2" aria-label={g.websiteName || 'AWS SBG SZABIST'}>
      {g.logo?.url ? <img src={img(g.logo.url, 96)} alt="" className="h-9 w-9 object-contain" />
        : glow ? <span className="logo-beam"><span className="logo-beam__ring" aria-hidden><span className="logo-beam__spin" /></span><Mark className="h-11 w-11" size={44} /></span>
        : <Mark className="h-11 w-11" size={44} />}
      <Wordmark light={light} />
    </Link>
  );
}

// Set your community link in the admin panel (Settings > Community). No default invite is bundled.
export const CHAPTER_WHATSAPP_INVITE = '';

/** Every "Join community" button opens the WhatsApp community: the link set in admin settings, else the chapter invite. */
/** WhatsApp logo (Simple Icons, CC0) */
export function WhatsAppIcon({ className = 'h-[1.1em] w-[1.1em]' }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={cx('shrink-0', className)}>
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z" />
    </svg>
  );
}

/** Opens the chapter's WhatsApp community, with the WhatsApp logo in the button */
export function JoinButton({ className = 'btn btn-primary', children = 'Join the community' }) {
  const { settings } = useSite();
  if (!(settings.communityUrl || CHAPTER_WHATSAPP_INVITE)) return null;
  return <a href={settings.communityUrl || CHAPTER_WHATSAPP_INVITE} target="_blank" rel="noreferrer" className={className}><WhatsAppIcon />{children}</a>;
}

export const WhatsAppJoinButton = JoinButton;

const SOCIAL = [['instagram', Instagram], ['linkedin', Linkedin], ['facebook', Facebook], ['github', Github], ['twitter', Twitter], ['youtube', Youtube]];
export function Socials({ className = 'text-slate-400 hover:text-white' }) {
  const { settings } = useSite();
  const s = settings.social || {};
  const items = [...SOCIAL.filter(([k]) => s[k]).map(([k, Icon]) => ({ key: k, url: s[k], Icon, name: label(k) })), ...(s.other || []).filter((o) => o.url).map((o) => ({ key: o.label, url: o.url, Icon: Globe, name: o.label }))];
  if (!items.length) return null;
  return <div className="flex flex-wrap gap-3">{items.map(({ key, url, Icon, name }) => <a key={key} href={url} target="_blank" rel="noreferrer" aria-label={name} className={className}><Icon className="h-5 w-5" /></a>)}</div>;
}

export function LimitedSeatsBadge({ ev }) {
  if (ev.registrationStatus !== 'open' || ev.phase === 'completed' || !(ev.registration?.limited || ev.registration?.maxParticipants > 0)) return null;
  return <span className="seats-pill"><Users className="h-3.5 w-3.5" aria-hidden="true" />Limited seats left</span>;
}

export function publicEventDescription(description) {
  return (description || '').replace(/^[^\S\r\n]*Seats filled:?[ \t]*\d+[ \t]*\/[ \t]*\d+\.?[ \t]*\r?(?:\n|$)/gim, '').trim();
}

export function RegBadge({ ev, dark }) {
  const st = ev.registrationStatus;
  const map = { open: ['Registration open', 'pill-open'], full: ['Fully booked', 'pill-full'], upcoming: ['Registration opens soon', 'pill-soon'], closed: [ev.phase === 'completed' ? 'Completed' : 'Registration closed', 'pill-closed'] };
  const [text, cls] = map[st] || map.closed;
  return <span className={cx('pill', dark ? 'bg-white/15 text-white' : cls)}>{text}</span>;
}

const CAT_COLOURS = { workshop: '#8B5CF6', bootcamp: '#8B5CF6', seminar: '#7C3AED', webinar: '#7C3AED', talk: '#7C3AED', competition: '#FF9900', hackathon: '#FF9900' };
const catColour = (c) => CAT_COLOURS[c] || '#5B21B6';

export function EventCard({ ev, i = 0, heading: Heading = 'h3' }) {
  return (
    <Reveal delay={(i % 3) * 0.09} className="h-full"><Tilt className="h-full rounded-xl" max={7}>
    <Link to={`/events/${ev.slug}`} className="glow group flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="relative aspect-[16/10] overflow-hidden bg-ink">
        {ev.poster?.url || ev.banner?.url
          ? <img src={img(ev.poster?.url || ev.banner?.url, 640)} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
          : <div className="grid h-full place-items-center grid-bg"><Mark className="h-14 w-14 opacity-90" size={56} /></div>}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-5">
        <span className="ev-cat flex items-center gap-2 text-xs font-semibold"><i aria-hidden style={{ background: catColour(ev.category) }} />{label(ev.category)}</span>
        <Heading className="mt-1 text-lg font-bold leading-snug tracking-[-0.01em] group-hover:text-azure">{ev.title}</Heading>
        <p className="ev-meta text-sm tabular-nums">{fmtDate(ev.date)}{ev.startTime ? ` · ${ev.startTime}` : ''}{ev.venue ? <span className="block">{ev.venue}</span> : null}</p>
        {ev.phase !== 'completed' && <div className="mt-auto pt-2"><RegBadge ev={ev} /></div>}
      </div>
    </Link>
    </Tilt></Reveal>
  );
}

/** A small and a large copy of a photo, so the browser never has to shrink a big file a lot (that looks grainy).
    Team photos served by the site have a 320px copy in /team/sm/; uploaded ones are resized by the API. */
function photoSet(url) {
  if (/^\/team\/[^/]+\.webp$/.test(url)) return `${url.replace('/team/', '/team/sm/')} 320w, ${url} 640w`;
  if (url.includes('/public/media/') && !url.includes('?')) return `${url}?w=300 300w, ${url}?w=800 800w`;
  return undefined;
}

export function Avatar({ name, photo, className = 'h-20 w-20', sizes }) {
  // 0: sized copies, 1: a copy failed so use the original photo only, 2: no photo loads, show initials
  const [failed, setFailed] = useState(0);
  useEffect(() => setFailed(0), [photo?.url]);
  const set = sizes && failed === 0 ? photoSet(photo?.url || '') : undefined;
  return photo?.url && failed < 2
    ? <img key={failed} src={img(photo.url, 240)} srcSet={set} sizes={set ? sizes : undefined} alt={name} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed((n) => (set ? 1 : 2))} className={cx('rounded-full object-cover', className)} />
    : <span className={cx('grid place-items-center rounded-full bg-azure-50 font-display text-xl font-bold text-azure', className)} aria-label={name}>{initials(name)}</span>;
}

export const Section = ({ id, title, intro, action, children, className }) => (
  <section id={id} aria-labelledby={id ? `${id}-heading` : undefined} className={cx('py-10 sm:py-12', id && 'scroll-mt-20', className)}>
    <div className="container-x">
      <Reveal className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-2xl"><h2 id={id ? `${id}-heading` : undefined} className="font-display text-3xl font-bold sm:text-4xl">{title}</h2>{intro && <p className="mt-2 text-ink-500">{intro}</p>}</div>
        {action}
      </Reveal>
      {children}
    </div>
  </section>
);

export const PageTop = ({ title, intro, compact = false }) => (
  <div className="hero-on relative text-white">
    <div className={cx('container-x relative pt-8 sm:pt-10', compact ? 'pb-5 sm:pb-6' : 'pb-6 sm:pb-7')}>
      <SplitWords as="h1" className={cx('font-sans font-bold tracking-[-0.035em]', compact ? 'text-3xl sm:text-4xl' : 'text-4xl sm:text-[3.5rem] sm:leading-[1.05]')} text={title} />
      {intro && (
        <Reveal delay={0.35} y={12}>
          <p className={cx('page-intro cl-sub max-w-2xl', compact ? 'mt-1 text-base sm:text-lg' : 'mt-3 text-lg')}>{intro}</p>
        </Reveal>
      )}
    </div>
  </div>
);


export const Notice = ({ tone = 'blue', children }) => (
  <div
    role="status"
    className={cx(
      'notice relative z-10 block w-full rounded-lg px-4 py-3 text-sm',
      tone === 'red'
        ? 'bg-red-50 text-red-800'
        : tone === 'green'
        ? 'bg-emerald-50 text-emerald-800'
        : tone === 'amber'
        ? 'bg-amber-50 text-amber-900'
        : 'bg-azure-50 text-azure-700'
    )}
    style={{
      opacity: 1,
      visibility: 'visible',
      filter: 'none'
    }}
  >
    {children}
  </div>
);


export const TextField = ({
  label: l,
  value,
  onChange,
  type = 'text',
  required,
  textarea,
  rows = 4,
  placeholder,
  help,
  max
}) => (
  <div className="relative z-10 block w-full min-w-0">

    {/* Label */}
    <label className="label block">
      {l}
      {required && <span className="text-red-500"> *</span>}
    </label>

    {/* Input or textarea */}
    {textarea ? (
      <textarea
        className="input block w-full"
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        placeholder={placeholder}
        maxLength={max}
      />
    ) : (
      <input
        className="input block w-full"
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        placeholder={placeholder}
        maxLength={max}
      />
    )}

    {/* Help text */}
    {help && (
      <p className="mt-1 text-xs text-slate-500">
        {help}
      </p>
    )}

  </div>
);

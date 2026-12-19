import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Copy, Expand, Github, Linkedin, ShieldAlert, ShieldCheck, ShieldOff, X } from 'lucide-react';
import { useApi } from '../lib/hooks.js';
import { img, initials } from '../lib/format.js';
import { localPhoto } from '../eightbit/photos.js';
import { ErrorState, Skeleton } from '../components/ui.jsx';
import { useCard } from '../cards/useCard.js';
import NotFound from './NotFound.jsx';

/* A member's page at /user/<name>: inside the site, in its night/day theme. Opened from the Team page and from
   a membership card's QR code. The card is shown at screen size only; full-size downloads are in the admin.
   Issued card: the member is shown as verified, with the card. Card revoked in the admin: the member is shown as
   unverified, with when it was revoked, and no card. No card yet: neither. */

// When a card was revoked, in Pakistan time (the chapter's), e.g. "28 November 2026 at 9:36 AM"
const revokedOn = (d) => {
  const t = new Date(d);
  const day = t.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Karachi' });
  const time = t.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Karachi' });
  return `${day} at ${time}`;
};

const Eyebrow = ({ children }) => <p className="text-xs font-medium text-ink-500">{children}</p>;
const Detail = ({ label, children }) => (
  <div className="min-w-0 border-t border-slate-200 pt-3"><dt className="text-xs text-ink-500">{label}</dt><dd className="mt-0.5 break-words font-semibold text-ink">{children}</dd></div>
);

// The member's photo (the same one their team card shows), or their initials when there is none or it doesn't load (e.g. a Drive file that isn't shared publicly)
function ProfilePhoto({ m }) {
  const [failed, setFailed] = useState(false);
  const local = localPhoto(m.name);
  if (m.photo?.url && !failed)
    return <img referrerPolicy="no-referrer" src={img(m.photo.url, 400)} alt="" onError={() => setFailed(true)} className="member-photo h-24 w-24 rounded-full object-cover ring-4 ring-azure/20" />;
  if (local) return <img src={local} alt="" className="member-photo h-24 w-24 rounded-full object-cover object-top ring-4 ring-azure/20" />;
  return <span className="grid h-24 w-24 place-items-center rounded-full bg-azure-50 text-2xl font-bold text-azure">{initials(m.name)}</span>;
}

function CopyLink() {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(window.location.href); setDone(true); setTimeout(() => setDone(false), 2500); } catch { /* clipboard blocked */ }
  };
  return (
    <button type="button" onClick={copy} className="btn btn-secondary w-full">
      {done ? <><Check className="h-4 w-4" />Profile link copied</> : <><Copy className="h-4 w-4" />Copy profile link</>}
    </button>
  );
}

export default function TeamProfile() {
  const { slug } = useParams();
  const { data, loading, error, reload } = useApi(`/public/team/${slug}`);
  const [full, setFull] = useState(false);
  const m = data?.member;
  const verified = data?.card?.status === 'active';
  const revoked = data?.card?.status === 'revoked' ? data.card : null;
  const c = verified ? data.card : null; // the card to draw: only an issued one
  const card = useCard(c ? {
    name: m.name, role: c.role, category: m.category, slug: m.slug, photoUrl: c.photo?.url || null, crop: c.crop,
    linkedin: m.linkedin || '', github: m.github || '',
  } : null, { layout: 'wide', screenOnly: true });

  useEffect(() => { if (m) document.title = `${m.name} · AWS SBG SZABIST`; }, [m]);
  useEffect(() => {
    if (!full) return undefined;
    const close = (e) => e.key === 'Escape' && setFull(false);
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [full]);

  if (error?.status === 404) return <NotFound />;
  if (error) return <div className="container-x py-16"><ErrorState error={error} onRetry={reload} /></div>;
  if (m && m.slug !== slug.toLowerCase()) return <Navigate to={`/user/${m.slug}`} replace />; // an older address

  return (
    <div className={`container-x pb-12 pt-6 sm:pt-8 ${m?.category === 'lead' ? 'member-page--lead' : ''}`}>
      <Link to="/team" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-azure hover:underline"><ArrowLeft className="h-4 w-4" />Our team</Link>
      {loading || !m ? (
        <div className="grid gap-5 lg:grid-cols-2"><Skeleton className="h-72" /><Skeleton className="h-72" /></div>
      ) : (
        <div className={`grid gap-5 ${c ? 'lg:grid-cols-[minmax(0,1fr)_minmax(0,0.72fr)]' : 'max-w-2xl'}`}>
          <div className="flex min-w-0 flex-col gap-5">
            <section className="card p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Eyebrow>Member profile</Eyebrow>
                {verified && <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800"><ShieldCheck className="h-3.5 w-3.5" />Verified member</span>}
                {revoked && <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-800"><ShieldAlert className="h-3.5 w-3.5" />Unverified</span>}
              </div>
              {revoked && (
                <p className="mt-4 flex gap-2.5 rounded-xl bg-red-50 p-3.5 text-sm leading-relaxed text-red-800">
                  <ShieldOff className="mt-0.5 h-4 w-4 shrink-0" />
                  <span><b>This member's card was revoked</b>{revoked.revokedAt ? ` on ${revokedOn(revoked.revokedAt)}` : ''}. It is no longer valid and doesn't confirm membership.</span>
                </p>
              )}
              <div className="mt-4 flex items-center gap-4">
                <div className="shrink-0">
                  <ProfilePhoto m={m} />
                </div>
                <div className="min-w-0">
                  <h1 className="break-words font-display text-3xl font-bold leading-tight text-ink sm:text-4xl">{m.name}</h1>
                  <span className="member-chip mt-1 inline-block rounded-md bg-azure-50 px-2 py-0.5 text-sm font-semibold text-azure">{m.designation}</span>
                  <p className="mt-1 text-sm text-ink-500">{[m.group, m.department].filter(Boolean).join(' · ')}</p>
                </div>
              </div>
              {m.bio && <p className="mt-4 whitespace-pre-line leading-relaxed text-ink-700">{m.bio}</p>}
              {(m.linkedin || m.github) && (
                <div className="mt-5 flex flex-wrap gap-2">
                  {m.linkedin && <a href={m.linkedin} target="_blank" rel="noopener noreferrer" className="btn btn-primary"><Linkedin className="h-4 w-4" />View LinkedIn</a>}
                  {m.github && <a href={m.github} target="_blank" rel="noopener noreferrer" className="btn btn-secondary"><Github className="h-4 w-4" />View GitHub</a>}
                </div>
              )}
            </section>

            <section className="card flex flex-col p-5 sm:p-6 lg:flex-1">
              <h2 className="font-display text-lg font-bold text-ink">Membership details</h2>
              <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3">
                <div className="col-span-2"><Detail label="Organization">AWS SBG SZABIST Islamabad</Detail></div>
                <Detail label="Team">{m.group || '—'}</Detail>
                <Detail label="Role">{c ? c.role : m.designation}</Detail>
              </dl>
              <div className="mt-auto pt-4"><CopyLink /></div>
            </section>

          </div>

          {c && (
            <section className="card min-w-0 p-5 sm:p-6">
              <Eyebrow>Digital identity</Eyebrow>
              <h2 className="mt-0.5 font-display text-lg font-bold text-ink">Member card</h2>
              <button type="button" onClick={() => card.front && setFull(true)} aria-label="Show the card full size" className="mt-4 block w-full overflow-hidden rounded-xl shadow-lg">
                {card.front ? <img src={card.front} alt={`Member card of ${m.name}`} className="aspect-[1080/1012] w-full" />
                  : card.error ? <p className="p-8 text-center text-sm text-ink-500">The card couldn’t be shown right now. Please reload the page.</p>
                  : <Skeleton className="aspect-[1080/1012] w-full" />}
              </button>
              <button type="button" onClick={() => card.front && setFull(true)} className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-ink-500 hover:text-azure"><Expand className="h-4 w-4" />Full size</button>
            </section>
          )}
        </div>
      )}

      {full && card.front && (
        <div role="dialog" aria-modal="true" aria-label={`Member card of ${m.name}`} className="fixed inset-0 z-[70] grid place-items-center bg-slate-950/85 p-4" onClick={() => setFull(false)}>
          <img src={card.front} alt={`Member card of ${m.name}`} className="max-h-[90vh] max-w-full rounded-xl shadow-2xl" />
          <button type="button" onClick={() => setFull(false)} aria-label="Close" className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-white/90 text-slate-900"><X className="h-5 w-5" /></button>
        </div>
      )}
    </div>
  );
}

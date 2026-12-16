import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, Copy, Github, Linkedin, Mail } from 'lucide-react';
import { api } from '../lib/api.js';
import { useApi } from '../lib/hooks.js';
import { useSite } from '../lib/site.jsx';
import { edgeColour, fmtDate, img } from '../lib/format.js';
import { Avatar, JoinButton, Notice, PageTop, Socials, TextField, WhatsAppJoinButton } from './shared.jsx';
import { Button, ErrorState, Skeleton, Select } from '../components/ui.jsx';
import SponsorTicker, { OPEN_SLOTS, SPONSOR_PREVIEW } from './SponsorTicker.jsx';
import TeamPills, { teamSectionId } from './TeamPills.jsx';
import TeamRow from './TeamRow.jsx';


export function TeamContent({ groupHeading: GroupHeading = 'h2', pillsInHeader = false }) {
  const { data, loading, error, reload } = useApi('/public/team');
  const MemberHeading = GroupHeading === 'h3' ? 'h4' : 'h3';

  const rec = data?.recruitment;

  return (
    <>
        {data?.groups?.length > 1 && <TeamPills groups={data.groups} inHeader={pillsInHeader} />}

        {/* Recruitment status */}
        {rec && (
          rec.open ? (
            <div className="mb-6 flex flex-col justify-between gap-4 rounded-xl bg-azure-50 p-5 sm:flex-row sm:items-center">

              <div className="min-w-0">
                <p className="font-display text-lg font-semibold text-azure-700">
                  Recruitment is open
                </p>

                <p className="mt-1 break-words text-sm text-ink-500">
                  {rec.announcement || 'Apply to join the core team.'}
                  {rec.deadline && ` Apply by ${fmtDate(rec.deadline)}.`}
                </p>
              </div>

              <Link
                to="/apply"
                className="btn btn-primary shrink-0"
              >
                Apply now
              </Link>

            </div>
          ) : (
            <div className="mb-6 w-fit max-w-full">
              <Notice tone="amber">
                <b>Recruitment is closed.</b>{' '}
                Follow our community channels to hear when it reopens.
              </Notice>
            </div>
          )
        )}

        {/* Loading, error and empty states */}
        {error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : loading ? (
          <Skeleton className="h-64 w-full" />
        ) : !data?.groups?.length ? (
          <p className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-ink-500">
            Our team will be introduced here soon.
          </p>
        ) : (

          /* Team categories */
          <div className="space-y-12">

            {data.groups.map((g) => (

            
<section
  key={g.category}
  id={teamSectionId(g.category)}
  className="relative w-full min-w-0"
  style={{ opacity: 1, visibility: 'visible' }}
>
  <div className="mb-4 flex items-end justify-between gap-3 border-b border-slate-200 pb-2">
    <GroupHeading className="font-display text-2xl font-bold">
      {g.label}
    </GroupHeading>
    {!['leadership', 'lead', 'vice_president', 'executive'].includes(g.category) && <span className="team-count ml-auto shrink-0 pb-1 text-right text-xs font-semibold text-ink-500 sm:text-sm">{g.members.length} {g.members.length === 1 ? 'member' : 'members'}</span>}
  </div>

  <TeamRow count={g.members.length}>

    {g.members.map((m) => (
      <article
        key={m._id}
        role="listitem"
        className={`team-card relative flex h-full min-w-0 items-start gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm ${m.category === 'lead' ? 'team-card--lead' : ''}`}
        style={{
          opacity: 1,
          visibility: 'visible',
          transform: 'none',
          filter: 'none'
        }}
      >
        {/* Avatar */}
        <div className="team-card-photo h-20 w-20 shrink-0 overflow-hidden rounded-full">
          <Avatar
            name={m.name}
            photo={m.photo}
            className="!h-20 !w-20"
            sizes="(max-width: 639px) 280px, 136px"
          />
        </div>

        {/* Information */}
        <div className="team-card-info min-w-0 flex-1">

          <MemberHeading className="break-words font-display text-base font-semibold leading-snug text-ink">
            {/* The link covers the whole card; the LinkedIn/GitHub icons sit above it */}
            <Link to={`/user/${m.slug}`} className="team-card-link after:absolute after:inset-0 after:rounded-xl after:content-[''] focus-visible:outline-none">
              {m.name}
            </Link>
          </MemberHeading>

          {m.designation && (
            <p className="mt-1 break-words text-sm font-semibold text-azure">
              {m.designation}
            </p>
          )}

          {m.department && (
            <p className="mt-1 break-words text-sm text-ink-500">
              {m.department}
            </p>
          )}

          {m.bio && (
            <p className="mt-3 break-words text-sm leading-6 text-ink-600">
              {m.bio}
            </p>
          )}

          {(m.linkedin || m.github) && (
            <div className="mt-4 flex items-center gap-4 border-t border-slate-100 pt-3">

              {m.linkedin && (
                <a
                  href={m.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${m.name} on LinkedIn`}
                  className="relative z-[1] text-slate-400 hover:text-azure"
                >
                  <Linkedin className="h-5 w-5" />
                </a>
              )}

              {m.github && (
                <a
                  href={m.github}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${m.name} on GitHub`}
                  className="relative z-[1] text-slate-400 hover:text-ink"
                >
                  <Github className="h-5 w-5" />
                </a>
              )}

            </div>
          )}

        </div>
      </article>
    ))}

  </TeamRow>
</section>

            ))}

          </div>

        )}

    </>
  );
}


export function Team() {
  return (
    <>
      <PageTop
        title="Our team"
        intro="The students who run AWS SBG SZABIST."
        compact
      />
      <div className="container-x pb-10 pt-0"><TeamContent pillsInHeader /></div>
    </>
  );
}

export function SponsorsContent({ groupHeading: GroupHeading = 'h2', showDirectory = true, tickerAction }) {
  const { data, loading, error } = useApi('/public/sponsors');
  const [fills, setFills] = useState({}); // edge colour of each "fills its tile" logo
  const SponsorHeading = GroupHeading === 'h3' ? 'h4' : 'h3';
  const sponsors = data?.items || [];
  const sample = sponsors.length === 0 && SPONSOR_PREVIEW.length > 0;

  // One grid for everyone: no tiers (gold, silver...) on the website
  const groups = sponsors.length ? { all: sponsors } : {};

  return (
    <>

        {/* The strip is always shown: real sponsors when there are any, otherwise open partner spots. */}
        {loading ? (
          <Skeleton className="h-[134px] w-full" />
        ) : (!sponsors.length && !sample) || error ? (
          <SponsorTicker sponsors={OPEN_SLOTS} open action={(
            <Link to="/contact" className="btn btn-primary btn-sm">Become a partner</Link>
          )} />
        ) : (

          <>
            {(!showDirectory || sample) && <SponsorTicker sponsors={sample ? SPONSOR_PREVIEW : sponsors} sample={sample} action={tickerAction} />}
            {showDirectory && !sample && (
              <div className="space-y-8 sm:space-y-10">

            {Object.entries(groups).map(([cat, list]) => (

              <section key={cat} className="w-full min-w-0">

                {/* Responsive grid */}
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">

                  {list.map((s) => (

                    <article
                      key={s._id}
                      className="sp-card flex min-w-0 flex-col overflow-hidden rounded-2xl p-3"
                    >

                      {/* 1. LOGO AREA */}
                      <div className={`flex h-40 w-full shrink-0 items-center justify-center overflow-hidden rounded-xl ${s.logoFill && s.logo?.url ? '' : 'sp-logo p-6'}`}
                        style={s.logoFill && fills[s._id] ? { background: fills[s._id] } : undefined}>

                        {s.logo?.url ? (
                          <img
                            src={img(s.logo.url, 400)}
                            alt={`${s.name} logo`}
                            loading="lazy"
                            crossOrigin={s.logoFill ? 'anonymous' : undefined}
                            onLoad={s.logoFill ? (e) => edgeColour(e.currentTarget, (c) => setFills((f) => ({ ...f, [s._id]: c }))) : undefined}
                            className="!block !h-full !w-full object-contain"
                          />
                        ) : (
                          <span className="break-words text-center font-display text-xl font-bold">
                            {s.name}
                          </span>
                        )}

                      </div>

                      {/* 2. SPONSOR DETAILS */}
                      <div className="min-w-0 flex-1 px-2 pt-4">

                        <SponsorHeading className="break-words text-base font-bold text-ink">
                          {s.name}
                        </SponsorHeading>

                        {s.description && (
                          <p className="mt-1 break-words text-sm leading-6 text-ink-500">
                            {s.description}
                          </p>
                        )}

                      </div>

                      {/* 3. WEBSITE LINK */}
                      {s.website && (
                        <div className="px-2 pb-2 pt-1">

                          <a
                            href={s.website}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="sp-link inline-flex items-center gap-1 text-sm font-medium"
                          >
                            {s.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}
                            <span aria-hidden>↗</span>
                          </a>

                        </div>
                      )}

                    </article>

                  ))}

                </div>

              </section>

            ))}

              </div>
            )}
          </>

        )}

        {/* Become a sponsor */}
        <div className="sp-cta mt-8 flex flex-col items-start justify-between gap-5 rounded-2xl p-6 sm:mt-10 sm:flex-row sm:items-center sm:p-7">

          <div>
            <p className="text-xl font-bold tracking-[-0.01em]">
              Want to support our events?
            </p>

            <p className="cl-sub mt-1">
              Tell us how you'd like to get involved.
            </p>
          </div>

          <Link
            to="/contact?type=sponsor"
            className="cl-btn shrink-0"
          >
            Become a sponsor
          </Link>

        </div>

    </>
  );
}

export function Sponsors() {
  return (
    <>
      <PageTop
        title="Sponsors & partners"
        intro="Organizations that make our events possible."
      />
      <div className="container-x pb-10 sm:pb-12"><SponsorsContent /></div>
    </>
  );
}

export function CommunityContent({ heading: Heading = 'h2', headingText, buttonText }) {
  const { settings } = useSite();
  const community = settings.community || {};

  return (
    <div className={community.qrCode?.url ? 'grid gap-8 lg:grid-cols-[1fr_20rem]' : undefined}>
      <div className="min-w-0 space-y-6">
        <div>
          {headingText && <Heading className="mb-3 font-display text-xl font-bold">{headingText}</Heading>}
          <WhatsAppJoinButton className="btn btn-primary btn-lg">
            {buttonText || 'Join the community'}
          </WhatsAppJoinButton>
          {community.memberCount != null && (
            <p className="mt-3 text-sm text-ink-500">{community.memberCount.toLocaleString()} members and growing.</p>
          )}
        </div>
        {community.rules && (
          <section>
            <Heading className="mb-3 font-display text-2xl font-bold">Community guidelines</Heading>
            <p className="prose-plain max-w-2xl text-ink-700">{community.rules}</p>
          </section>
        )}
      </div>
      {community.qrCode?.url && (
        <aside className="card self-start p-5 text-center">
          <img src={img(community.qrCode.url, 500)} alt="QR code to join the community" loading="lazy" className="logo-tile mx-auto w-full max-w-[14rem] p-2" />
          <p className="mt-3 text-sm text-ink-500">Scan with your phone to join.</p>
        </aside>
      )}
    </div>
  );
}

/** The other ways to reach the chapter, in a card that matches the form beside it */
function ContactCard({ email }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    let ok = false;
    try { await navigator.clipboard.writeText(email); ok = true; } catch {
      // Older browsers, or the clipboard API blocked: copy through a hidden text box instead
      const t = document.createElement('textarea'); t.value = email; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(t); t.select();
      try { ok = document.execCommand('copy'); } catch { /* the address is still a mailto link */ }
      t.remove();
    }
    if (ok) { setCopied(true); setTimeout(() => setCopied(false), 2000); }
  };
  return (
    <aside className="card divide-y divide-slate-200 p-0 text-sm" aria-label="Other ways to reach us">
      {email && (
        <div className="p-6">
          <span className="mb-4 grid h-10 w-10 place-items-center rounded-lg bg-azure-50 text-azure" aria-hidden="true"><Mail className="h-5 w-5" /></span>
          <h2 className="font-display text-lg font-bold text-ink">Email us directly</h2>
          <a className="mt-1 block break-all text-base font-semibold text-azure hover:underline" href={`mailto:${email}`}>{email}</a>
          <button type="button" onClick={copy} className="btn btn-secondary mt-4 w-full" aria-live="polite">
            {copied ? <><Check className="h-4 w-4" />Copied</> : <><Copy className="h-4 w-4" />Copy address</>}
          </button>
        </div>
      )}
      <div className="p-6">
        <p className="mb-3 font-semibold text-ink">Follow along</p>
        <Socials className="cl-icon grid h-10 w-10 place-items-center rounded-full" />
      </div>
      <div className="p-6">
        <p className="mb-3 font-semibold text-ink">Chat with the community</p>
        <JoinButton className="btn btn-secondary w-full">Join on WhatsApp</JoinButton>
      </div>
    </aside>
  );
}

export function ContactContent() {
  const [sp] = useSearchParams();
  const { settings } = useSite();
  const contactEmail = settings.general?.contactEmail;
  const [f, setF] = useState({ type: ['contact', 'sponsor', 'speaker', 'judge', 'partner'].includes(sp.get('type')) ? sp.get('type') : 'contact', name: '', email: '', organization: '', subject: '', message: '', website: '' });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [done, setDone] = useState('');
  const set = (k) => (v) => setF((c) => ({ ...c, [k]: v }));
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { const r = await api.post('/public/contact', f); setDone(r.message); }
    catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  };
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem] lg:gap-8">
        {done ? <Notice tone="green"><b>{done}</b></Notice> : (
          <form onSubmit={submit} className="card space-y-4 p-6">
            {err && <Notice tone="red">{err}</Notice>}
            <div><label className="label">I’m reaching out as</label>
              <Select className="input" value={f.type} onChange={(e) => set('type')(e.target.value)}>
                <option value="contact">A student with a question</option><option value="sponsor">A potential sponsor</option><option value="speaker">A potential speaker</option><option value="judge">A potential judge</option><option value="partner">A partner organization</option>
              </Select></div>
            <div className="grid gap-4 sm:grid-cols-2"><TextField label="Name" required value={f.name} onChange={set('name')} /><TextField label="Email" type="email" required value={f.email} onChange={set('email')} /></div>
            {f.type !== 'contact' && <TextField label="Organization" value={f.organization} onChange={set('organization')} />}
            <TextField label="Subject" value={f.subject} onChange={set('subject')} />
            <TextField label="Message" textarea rows={6} required value={f.message} onChange={set('message')} max={5000} help="At least 10 characters." />
            <input type="text" name="website" value={f.website} onChange={(e) => set('website')(e.target.value)} className="hidden" tabIndex={-1} autoComplete="off" aria-hidden="true" />
            <Button type="submit" loading={busy} className="btn-lg">Send message</Button>
          </form>
        )}
        <ContactCard email={contactEmail} />
    </div>
  );
}

export function Contact() {
  return (
    <>
      <PageTop
        title="Contact us"
        intro="Questions, sponsorship, speaking or judging — we read every message."
      />
      <div className="container-x pb-10 sm:pb-12"><ContactContent /></div>
    </>
  );
}

export function Apply() {
  const { data, loading, error, reload } = useApi('/public/recruitment');
  const [f, setF] = useState({ positionId: '', name: '', email: '', universityId: '', department: '', semester: '', phone: '', whyJoin: '', experience: '', linkedin: '', github: '', portfolioUrl: '', website: '' });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [done, setDone] = useState('');
  const set = (k) => (v) => setF((c) => ({ ...c, [k]: v }));
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { const body = { ...f }; ['linkedin', 'github', 'portfolioUrl'].forEach((k) => { if (!body[k]) delete body[k]; }); const r = await api.post('/public/recruitment/apply', body); setDone(r.message); }
    catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  };
  return (
    <>
      <PageTop title="Join the core team" intro="Help run events, grow the community and build your portfolio." />
      <div className="container-x max-w-3xl pb-10 sm:pb-12">
        {error ? <ErrorState error={error} onRetry={reload} /> : loading ? <Skeleton className="h-96 w-full" />
          : done ? <Notice tone="green"><b>{done}</b> We’ll email you about next steps.</Notice>
          : !data?.open ? <div className="space-y-4"><Notice tone="amber"><b>Recruitment is currently closed.</b> {data?.announcement}</Notice><div className="flex gap-3"><Link to="/team" className="btn btn-secondary">Meet the team</Link><JoinButton className="btn btn-primary" children="Join the community to hear first" /></div></div>
          : (
            <form onSubmit={submit} className="card space-y-4 p-6">
              {data.announcement && <Notice>{data.announcement}{data.deadline ? ` Apply by ${fmtDate(data.deadline)}.` : ''}</Notice>}
              {err && <Notice tone="red">{err}</Notice>}
              <div><label className="label">Position <span className="text-red-500">*</span></label>
                <Select className="input" required value={f.positionId} onChange={(e) => set('positionId')(e.target.value)}><option value="">Choose a position</option>{data.positions.map((p) => <option key={p._id} value={p._id}>{p.title}{p.department ? ` — ${p.department}` : ''}</option>)}</Select>
                {f.positionId && <p className="mt-2 text-sm text-ink-500">{data.positions.find((p) => p._id === f.positionId)?.description}</p>}</div>
              <div className="grid gap-4 sm:grid-cols-2"><TextField label="Full name" required value={f.name} onChange={set('name')} /><TextField label="Email" type="email" required value={f.email} onChange={set('email')} /><TextField label="University ID" required value={f.universityId} onChange={set('universityId')} /><TextField label="Phone / WhatsApp" type="tel" value={f.phone} onChange={set('phone')} /><TextField label="Department" value={f.department} onChange={set('department')} /><TextField label="Semester" value={f.semester} onChange={set('semester')} /></div>
              <TextField label="Why do you want to join?" textarea required value={f.whyJoin} onChange={set('whyJoin')} max={3000} />
              <TextField label="Relevant experience" textarea value={f.experience} onChange={set('experience')} max={3000} />
              <div className="grid gap-4 sm:grid-cols-3"><TextField label="LinkedIn" type="url" value={f.linkedin} onChange={set('linkedin')} placeholder="https://" /><TextField label="GitHub" type="url" value={f.github} onChange={set('github')} placeholder="https://" /><TextField label="Portfolio" type="url" value={f.portfolioUrl} onChange={set('portfolioUrl')} placeholder="https://" /></div>
              <input type="text" name="website" value={f.website} onChange={(e) => set('website')(e.target.value)} className="hidden" tabIndex={-1} autoComplete="off" aria-hidden="true" />
              <Button type="submit" loading={busy} className="btn-lg">Submit application</Button>
            </form>
          )}
      </div>
    </>
  );
}

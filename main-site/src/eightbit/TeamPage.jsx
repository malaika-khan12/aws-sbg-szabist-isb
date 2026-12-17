import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Github, Linkedin } from 'lucide-react';
import { useApi } from '../lib/hooks.js';
import { fmtDate, img } from '../lib/format.js';
import { scrollToElement } from '../lib/scroll.js';
import { BtnLink, Initials, PageHero, Plate, Steps } from './ui.jsx';
import { JoinSection, LEADERSHIP, teamCounts } from './parts.jsx';

// Photos we have for some members, matched by name. Anyone else uses their photo from the admin, or their initials.
const PHOTOS = {
  farhansaeed: '/eb/farhan.jpg', atifijaz: '/eb/atif.jpg', sherali: '/eb/sher.jpg',
  imaantariq: '/eb/imaan.jpg', husnainrizwan: '/eb/husnain.jpg', malikzaeem: '/eb/malik.jpg',
};
// The AWS lead and co-lead keep their big Group Lead cards in the Leadership group
const GROUP_LEADS = {
  farhansaeed: { badge: 'AWS LEAD', note: 'Looks after all five teams: Technical, Media, Operations, Outreach and Events.' },
  atifijaz: { badge: 'AWS CO-LEAD', note: 'Works with the lead across all five teams and keeps every build on track.' },
};

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z]/g, '');

function Photo({ m }) {
  const [failed, setFailed] = useState(false);
  const local = PHOTOS[norm(m.name)];
  if (local) return <img src={local} alt="" loading="lazy" decoding="async" />;
  return m.photo?.url && !failed
    ? <img referrerPolicy="no-referrer" src={img(m.photo.url, 400)} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />
    : <Initials name={m.name} />;
}

function Links({ m }) {
  if (!m.linkedin && !m.github) return null;
  return (
    <div className="eb-links">
      {m.linkedin && <a href={m.linkedin} target="_blank" rel="noopener noreferrer" aria-label={`${m.name} on LinkedIn`}><Linkedin className="h-5 w-5" /></a>}
      {m.github && <a href={m.github} target="_blank" rel="noopener noreferrer" aria-label={`${m.name} on GitHub`}><Github className="h-5 w-5" /></a>}
    </div>
  );
}

const Name = ({ m }) => (m.slug ? <Link to={`/user/${m.slug}`}>{m.name}</Link> : m.name);

/** The big Group Lead card, for the AWS lead and co-lead */
function LeadCard({ m }) {
  const lead = GROUP_LEADS[norm(m.name)] || {};
  return (
    <article className="eb-lead-card eb-card-link" data-r>
      <Photo m={m} />
      <div className="eb-lead-body">
        <Plate>GROUP LEAD</Plate>
        <h3><Name m={m} /></h3>
        <p className="eb-badge-row"><span className="eb-badge">{lead.badge || String(m.designation || 'LEAD').toUpperCase()}</span> AWS Builder Group</p>
        {(lead.note || m.bio) && <p className="eb-note">{lead.note || m.bio}</p>}
        <Links m={m} />
      </div>
    </article>
  );
}

/** Everyone else: the square photo card */
function PlayerCard({ m, team }) {
  const role = String(m.designation || '').trim();
  const badge = /^co-?lead$/i.test(role) ? 'CO-LEAD' : /^lead$/i.test(role) ? 'LEAD' : 'MEMBER';
  return (
    <article className="eb-player eb-card-link" data-r>
      <Photo m={m} />
      <div className="eb-player-body">
        <Plate>{team.toUpperCase()}</Plate>
        <h3><Name m={m} /></h3>
        <p className="eb-badge-row"><span className="eb-badge">{badge}</span> {team} team</p>
        <Links m={m} />
      </div>
    </article>
  );
}

/** A team's members in one row you swipe (phones, trackpads) or step through with the arrow buttons, with a pixel bar showing how far along you are. */
function SwipeRow({ children, count, label }) {
  const rowRef = useRef(null);
  const barRef = useRef(null);
  const ctlRef = useRef(null);
  const prevRef = useRef(null);
  const nextRef = useRef(null);
  useEffect(() => {
    const row = rowRef.current;
    const bar = barRef.current;
    if (!row || !bar) return undefined;
    let frame = 0;
    const update = () => {
      frame = 0;
      const over = row.scrollWidth - row.clientWidth;
      ctlRef.current.style.visibility = over > 4 ? 'visible' : 'hidden';
      if (over <= 4) return;
      const shown = row.clientWidth / row.scrollWidth;
      bar.style.width = `${shown * 100}%`;
      bar.style.transform = `translateX(${((row.scrollLeft / over) * (1 - shown) * 100) / shown}%)`;
      prevRef.current.disabled = row.scrollLeft <= 4;
      nextRef.current.disabled = row.scrollLeft >= over - 4;
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    row.addEventListener('scroll', onScroll, { passive: true });
    const ro = new ResizeObserver(onScroll);
    ro.observe(row);
    return () => { cancelAnimationFrame(frame); row.removeEventListener('scroll', onScroll); ro.disconnect(); };
  }, [count]);
  const step = (dir) => {
    const row = rowRef.current;
    const card = row.firstElementChild;
    const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
    const per = card ? card.getBoundingClientRect().width + gap : row.clientWidth;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    row.scrollBy({ left: dir * per * Math.max(1, Math.floor(row.clientWidth / per)), behavior: reduce ? 'auto' : 'smooth' });
  };
  return (
    <>
      <div ref={rowRef} className="eb-roster-grid" role="region" aria-label={label} tabIndex={-1}>{children}</div>
      <div ref={ctlRef} className="eb-swipe-ctl">
        <button ref={prevRef} type="button" className="eb-swipe-btn" onClick={() => step(-1)} aria-label={`Previous ${label}`}><ChevronLeft /></button>
        <div className="eb-swipe" aria-hidden="true"><span ref={barRef} /></div>
        <button ref={nextRef} type="button" className="eb-swipe-btn" onClick={() => step(1)} aria-label={`More ${label}`}><ChevronRight /></button>
      </div>
    </>
  );
}

/** Space taken by the fixed site bar and this team bar, so a team's heading lands just below both */
const barsHeight = (bar) => (document.querySelector('header.eb-nav')?.getBoundingClientRect().height || 64) + (bar?.getBoundingClientRect().height || 0);

/** The team switcher: stays pinned under the site bar while you scroll the roster, and lights up the team you're looking at */
function TeamTabs({ groups }) {
  const barRef = useRef(null);
  const lockRef = useRef(null); // the team you tapped stays lit while the page glides there, until you scroll yourself
  const [on, setOn] = useState(groups[0]?.category);

  useEffect(() => {
    let raf = 0;
    const check = () => {
      raf = 0;
      if (lockRef.current) return;
      const line = barsHeight(barRef.current) + 40;
      let current = groups[0]?.category;
      groups.forEach((g) => {
        const el = document.getElementById(`team-${g.category}`);
        if (el && el.getBoundingClientRect().top <= line) current = g.category;
      });
      // at the very bottom, the last team counts even if its heading can't reach the line
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
        const last = document.getElementById(`team-${groups[groups.length - 1].category}`);
        if (last && last.getBoundingClientRect().top < window.innerHeight) current = groups[groups.length - 1].category;
      }
      setOn(current);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(check); };
    // if you scroll yourself mid-glide, the bar follows you again
    const takeOver = () => { if (lockRef.current) { lockRef.current = null; onScroll(); } };
    check();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    window.addEventListener('wheel', takeOver, { passive: true });
    window.addEventListener('touchstart', takeOver, { passive: true });
    window.addEventListener('keydown', takeOver);
    window.addEventListener('pointerdown', takeOver);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll);
      window.removeEventListener('wheel', takeOver); window.removeEventListener('touchstart', takeOver); window.removeEventListener('keydown', takeOver); window.removeEventListener('pointerdown', takeOver);
    };
  }, [groups]);

  // on a phone the bar scrolls sideways, so keep the lit team in view
  useEffect(() => {
    const bar = barRef.current;
    const chip = bar?.querySelector(`[data-team="${on}"]`);
    if (bar && chip && bar.scrollWidth > bar.clientWidth) bar.scrollTo({ left: chip.offsetLeft - 12, behavior: 'smooth' });
  }, [on]);

  const jump = (e, category) => {
    const el = document.getElementById(`team-${category}`);
    if (!el) return;
    e.preventDefault();
    lockRef.current = category;
    setOn(category);
    scrollToElement(el, { offset: barsHeight(barRef.current) + 16 });
  };

  return (
    <nav ref={barRef} className="eb-team-tabs" aria-label="Jump to a team">
      {groups.map((g) => (
        <a key={g.category} data-team={g.category} className={`eb-tag${on === g.category ? ' eb-on' : ''}`} aria-current={on === g.category ? 'true' : undefined}
          href={`#team-${g.category}`} onClick={(e) => jump(e, g.category)}>
          {g.label.toUpperCase()}
        </a>
      ))}
    </nav>
  );
}

export default function TeamPage() {
  const { data, loading, error, reload } = useApi('/public/team');
  const { hash } = useLocation();
  const groups = data?.groups || [];
  const counts = teamCounts(data);
  const rec = data?.recruitment;

  // "Technical Team" on the home page lands here and brings that team's roster into view
  useEffect(() => {
    if (!hash || !groups.length) return undefined;
    const t = setTimeout(() => {
      const el = document.getElementById(decodeURIComponent(hash.slice(1)));
      if (el) scrollToElement(el, { offset: barsHeight(document.querySelector('.eb-team-tabs')) + 16 });
    }, 300);
    return () => clearTimeout(t);
  }, [hash, groups.length]);

  return (
    <>
      <PageHero plate="CHARACTER SELECT" title="Meet the team." intro="The students who run AWS SBG SZABIST. Two group leads look after the whole group, and each of the five teams has its own lead." />


      <section className="eb-section" aria-labelledby="roster-title">
        <div className="eb-wrap">
          <Plate lg>FULL ROSTER</Plate>
          <h2 id="roster-title" className="eb-h2" data-r>Everyone on the team.</h2>
          <p className="eb-intro" data-r>{counts.total ? `${counts.total} students across ${counts.teams || groups.length} teams run the chapter.` : 'Every member of the core team, group by group.'}</p>

          {rec?.open && (
            <div className="eb-empty-box" data-r>
              <span><b className="text-[var(--amber)]">Recruitment is open.</b> {rec.announcement || 'Apply to join the core team.'}{rec.deadline ? ` Apply by ${fmtDate(rec.deadline)}.` : ''}</span>
              <BtnLink to="/apply" sm>Apply now →</BtnLink>
            </div>
          )}

          {groups.length > 1 && <TeamTabs groups={groups} />}

          {error ? (
            <div className="eb-empty-box" role="alert"><span>We couldn't load the team just now.</span><button type="button" className="eb-btn eb-btn-ghost eb-btn-sm" onClick={reload}>Try again</button></div>
          ) : loading && !data ? (
            <div className="eb-roster"><div className="eb-skel" /></div>
          ) : !groups.length ? (
            <div className="eb-empty-box"><span>Our team will be introduced here soon.</span></div>
          ) : (
            <div className="eb-roster">
              {groups.map((g) => (
                <section key={g.category} id={`team-${g.category}`} className="eb-roster-group" aria-labelledby={`team-${g.category}-title`}>
                  <div className="eb-roster-head">
                    <h3 id={`team-${g.category}-title`}>{g.label}</h3>
                    {!LEADERSHIP.includes(g.category) && <span className="eb-tag">{g.members.length} {g.members.length === 1 ? 'MEMBER' : 'MEMBERS'}</span>}
                  </div>
                  {LEADERSHIP.includes(g.category)
                    ? <div className="eb-leads eb-roster-leads">{g.members.map((m) => <LeadCard key={m._id} m={m} />)}</div>
                    : <SwipeRow count={g.members.length} label={`${g.label} members`}>{g.members.map((m) => <PlayerCard key={m._id} m={m} team={g.label.replace(/\s*team$/i, '')} />)}</SwipeRow>}
                </section>
              ))}
            </div>
          )}
        </div>
      </section>

      <Steps n={3} />
      <JoinSection />
    </>
  );
}

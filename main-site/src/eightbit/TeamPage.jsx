import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Github, Linkedin } from 'lucide-react';
import { useApi } from '../lib/hooks.js';
import { fmtDate, img } from '../lib/format.js';
import { scrollToElement } from '../lib/scroll.js';
import { BtnLink, Initials, PageHero, Plate, Steps } from './ui.jsx';
import { JoinSection, LEADERSHIP, teamCounts } from './parts.jsx';

const LEADS = [
  { name: 'Farhan Saeed', photo: '/eb/farhan.jpg', badge: 'AWS LEAD', note: 'Looks after all five teams: Technical, Media, Operations, Outreach and Events.' },
  { name: 'Atif Ijaz', photo: '/eb/atif.jpg', badge: 'AWS CO-LEAD', note: 'Works with the lead across all five teams and keeps every build on track.' },
];
const PLAYERS = [
  { name: 'Sher Ali', photo: '/eb/sher.jpg', team: 'MEDIA', group: 'Media team' },
  { name: 'Atif Ijaz', photo: '/eb/atif.jpg', team: 'TECHNICAL', group: 'Technical team' },
  { name: 'Imaan Tariq', photo: '/eb/imaan.jpg', team: 'OPERATIONS', group: 'Operations team' },
  { name: 'Husnain Rizwan', photo: '/eb/husnain.jpg', team: 'OUTREACH', group: 'Outreach team' },
  { name: 'Malik Zaeem', photo: '/eb/malik.jpg', team: 'EVENTS', group: 'Events team' },
];

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z]/g, '');

/** A card that opens the member's page when the roster has them, and stays a plain card when it doesn't */
function CardLink({ slug, className, children }) {
  return slug ? <Link to={`/user/${slug}`} className={className} data-r>{children}</Link> : <article className={className} data-r>{children}</article>;
}

function Photo({ m }) {
  const [failed, setFailed] = useState(false);
  return m.photo?.url && !failed
    ? <img referrerPolicy="no-referrer" src={img(m.photo.url, 400)} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />
    : <Initials name={m.name} />;
}

function Member({ m }) {
  return (
    <article className="eb-member" data-r>
      <Photo m={m} />
      <div className="min-w-0">
        <h4><Link to={`/user/${m.slug}`}>{m.name}</Link></h4>
        {m.designation && <p>{m.designation}</p>}
        {(m.linkedin || m.github) && (
          <div className="eb-links">
            {m.linkedin && <a href={m.linkedin} target="_blank" rel="noopener noreferrer" aria-label={`${m.name} on LinkedIn`}><Linkedin className="h-5 w-5" /></a>}
            {m.github && <a href={m.github} target="_blank" rel="noopener noreferrer" aria-label={`${m.name} on GitHub`}><Github className="h-5 w-5" /></a>}
          </div>
        )}
      </div>
    </article>
  );
}

/** A team's members. On phones the cards sit in one row you swipe sideways, with a pixel bar showing how far along you are. */
function SwipeRow({ children, count }) {
  const rowRef = useRef(null);
  const barRef = useRef(null);
  useEffect(() => {
    const row = rowRef.current;
    const bar = barRef.current;
    if (!row || !bar) return undefined;
    let frame = 0;
    const update = () => {
      frame = 0;
      const over = row.scrollWidth - row.clientWidth;
      bar.parentElement.style.visibility = over > 4 ? 'visible' : 'hidden';
      if (over <= 4) return;
      const shown = row.clientWidth / row.scrollWidth;
      bar.style.width = `${shown * 100}%`;
      bar.style.transform = `translateX(${((row.scrollLeft / over) * (1 - shown) * 100) / shown}%)`;
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    row.addEventListener('scroll', onScroll, { passive: true });
    const ro = new ResizeObserver(onScroll);
    ro.observe(row);
    return () => { cancelAnimationFrame(frame); row.removeEventListener('scroll', onScroll); ro.disconnect(); };
  }, [count]);
  return (
    <>
      <div ref={rowRef} className="eb-roster-grid">{children}</div>
      <div className="eb-swipe" aria-hidden="true"><span ref={barRef} /></div>
    </>
  );
}

/** Space taken by the fixed site bar and this team bar, so a team's heading lands just below both */
const barsHeight = (bar) => (document.querySelector('header.eb-nav')?.getBoundingClientRect().height || 64) + (bar?.getBoundingClientRect().height || 0);

/** The team switcher: stays pinned under the site bar while you scroll the roster, and lights up the team you're looking at */
function TeamTabs({ groups }) {
  const barRef = useRef(null);
  const [on, setOn] = useState(groups[0]?.category);

  useEffect(() => {
    let raf = 0;
    const check = () => {
      raf = 0;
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
    check();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); };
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
  const slugs = {};
  groups.forEach((g) => g.members.forEach((m) => { slugs[norm(m.name)] ||= m.slug; }));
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

      <section className="eb-section eb-dark eb-tight" aria-label="Group and team leads">
        <div className="eb-wrap">
          <div className="eb-leads">
            {LEADS.map((l) => (
              <CardLink key={l.name} slug={slugs[norm(l.name)]} className="eb-lead-card">
                <img src={l.photo} alt={l.name} loading="lazy" />
                <div className="eb-lead-body">
                  <Plate>GROUP LEAD</Plate>
                  <h3>{l.name}</h3>
                  <p className="eb-badge-row"><span className="eb-badge">{l.badge}</span> AWS Builder Group</p>
                  <p className="eb-note">{l.note}</p>
                </div>
              </CardLink>
            ))}
          </div>
          <div className="eb-players">
            {PLAYERS.map((p) => (
              <CardLink key={p.team} slug={slugs[norm(p.name)]} className="eb-player">
                <img src={p.photo} alt={p.name} loading="lazy" />
                <div className="eb-player-body"><Plate>{p.team}</Plate><h3>{p.name}</h3><p className="eb-badge-row"><span className="eb-badge">LEAD</span> {p.group}</p></div>
              </CardLink>
            ))}
          </div>
        </div>
      </section>

      <Steps n={1} />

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
                  <SwipeRow count={g.members.length}>{g.members.map((m) => <Member key={m._id} m={m} />)}</SwipeRow>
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

import { useApi } from '../lib/hooks.js';
import { useSite } from '../lib/site.jsx';
import { Link } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import { img } from '../lib/format.js';
import { BtnLink, Head, JoinLink, Plate, Sky, Steps, Titlebar } from './ui.jsx';
import { JoinSection, TEAMS, teamCounts, eventWhen } from './parts.jsx';

const ABOUT = 'We are the AWS Student Builder Group chapter at SZABIST Islamabad: a student-led community that helps classmates learn technology by building with it.\n\nThrough hands-on workshops, talks and hackathons, we help students explore cloud, AI and software development, learn from each other and leave with projects they can show. Our events are open to SZABIST students of every degree and experience level.';

const DOING = [
  ['WORKSHOP.EXE', 'Workshops & bootcamps', 'Hands-on sessions on cloud, AI and web development led by students and industry mentors.'],
  ['HACKATHON.EXE', 'Hackathons & competitions', 'Build real projects in teams, get feedback from judges and win recognition.'],
  ['COMMUNITY.EXE', 'A community that helps', 'Study groups, career talks and peers who answer questions at any hour.'],
];

function Hero() {
  const { settings } = useSite();
  const cta = settings.homepage?.hero?.primaryCta;
  const primary = cta?.text ? cta : { text: 'Browse events →', url: '/events' };
  return (
    <section className="eb-hero" aria-labelledby="hero-title">
      <Sky seed={11} stars={70} clouds={[[14, 1.2, 80, -20], [30, 0.9, 110, -60], [44, 1, 95, -85]]} shooting />
      <div className="eb-wrap eb-hero-grid">
        <div>
          <Plate lg>AWS STUDENT BUILDER GROUP · SZABIST ISLAMABAD</Plate>
          <h1 id="hero-title" className="eb-h1">Build on<br />the cloud,<br />at scale.</h1>
          <p className="eb-lead">Workshops, hackathons and a community of students building real skills in cloud, AI and software.</p>
          <div className="eb-actions">
            <BtnLink to={primary.url || '/events'}>{primary.text}</BtnLink>
            <JoinLink kind="ghost">Join the community</JoinLink>
          </div>
          <ul className="eb-chips" aria-label="What we run">
            <li>WORKSHOPS</li><li>HACKATHONS</li><li>MENTORSHIP</li><li>CLOUD &amp; AI</li>
          </ul>
        </div>
        <div className="eb-terminal-wrap">
          <div className="eb-terminal" aria-hidden="true">
            <Titlebar label="builder@szabist: ~/cloud" mono />
            <pre className="eb-term-body"><b>$</b> aws sts get-caller-identity{'\n'}{'{'}{'\n'}  "Community": "AWS SBG SZABIST",{'\n'}  "Role": "Builder"{'\n'}{'}'}{'\n'}<b>$</b> git clone szabist/workshops{'\n'}<s>Cloning into 'workshops'... done.</s>{'\n'}<b>$</b> ./deploy --teams all{'\n'}<b>[ok]</b> operations  <b>[ok]</b> media  <b>[ok]</b> events{'\n'}<b>[ok]</b> technical   <b>[ok]</b> outreach</pre>
            <ul className="eb-term-tags"><li>EC2</li><li>LAMBDA</li><li>DYNAMODB</li><li>S3</li></ul>
          </div>
          <img className="eb-hero-chip" src="/eb/chip.svg" alt="" width="140" height="140" />
        </div>
      </div>
      <div className="eb-hero-band" aria-hidden="true" />
    </section>
  );
}

/** One line under the hero with the next published event, or a note that one is being planned */
function NextBar() {
  const { settings } = useSite();
  const slug = settings.homepage?.featuredEvent?.slug;
  const pinned = useApi(`/public/events/${slug}`, undefined, { skip: !slug });
  const { data, loading: upLoading } = useApi('/public/events', { phase: 'upcoming', page: 1, limit: 1 });
  // an event pinned in the admin panel comes first, until it has finished
  const ev = (pinned.data && pinned.data.phase !== 'completed' ? pinned.data : null) || data?.items?.[0];
  const loading = slug ? pinned.loading : upLoading;
  return (
    <div className="eb-next-bar">
      <div className="eb-wrap eb-next-row">
        <Plate fill>NEXT EVENT</Plate>
        {ev ? (
          <>
            <p className="eb-next-title">{ev.title}</p>
            <p className="eb-next-note">{eventWhen(ev)}</p>
            <BtnLink to={`/events/${ev.slug}`} kind="ghost" sm>View event →</BtnLink>
          </>
        ) : (
          <>
            <p className="eb-next-title">{loading ? 'Loading…' : 'Something is being planned'}</p>
            {!loading && <p className="eb-next-note">Join the community to hear first.</p>}
            <BtnLink to="/events" kind="ghost" sm>All events →</BtnLink>
          </>
        )}
      </div>
    </div>
  );
}

// the last team list, so coming back to Home shows the numbers straight away
let teamCache = null;

/** A number that counts up from 0 to its value each time it scrolls into view on a fresh visit */
function CountUp({ value }) {
  const ref = useRef(null);
  const target = Number(value) || 0;
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [shown, setShown] = useState(reduce ? target : 0);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || reduce) return undefined;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { rootMargin: '0px 0px -40px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [reduce]);
  useEffect(() => {
    if (reduce) { setShown(target); return undefined; }
    if (!seen || !target) return undefined;
    let raf;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / 1400);
      setShown(Math.round(target * (1 - (1 - t) ** 3)));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [seen, target, reduce]);
  return <span ref={ref} aria-label={String(target)}>{shown}</span>;
}

/** Numbers count up; words like "Hands-on" stay as they are */
const statValue = (v) => (/^\d+$/.test(String(v).trim()) ? <CountUp value={String(v).trim()} /> : v);

export default function Home() {
  const { settings } = useSite();
  const { data, error, reload } = useApi('/public/team');
  if (data) teamCache = data;
  const team = data || teamCache;
  // a cold server can fail the first time: try once more
  const retried = useRef(false);
  useEffect(() => {
    if (error && !retried.current) { retried.current = true; const t = setTimeout(reload, 1500); return () => clearTimeout(t); }
    return undefined;
  }, [error, reload]);
  const counts = teamCounts(team);
  const failed = error && retried.current && !team;
  const about = settings.homepage?.about || {};
  const aboutParas = (about.body?.trim() || ABOUT).split(/\n\s*\n/);
  // numbers set in the admin panel win; otherwise the live team numbers
  const facts = settings.homepage?.stats?.length
    ? settings.homepage.stats.slice(0, 4).map((st) => [st.value, st.label])
    : [[failed ? '—' : String(counts.total || 0), 'core team members'], [failed ? '—' : String(counts.teams || 0), 'teams running the chapter'], ['Hands-on', 'workshops, talks and hackathons'], ['All', 'SZABIST students welcome']];
  const highlights = (settings.homepage?.highlights || []).filter((e) => e?.slug);
  const past = useApi('/public/events', { phase: 'completed', page: 1, limit: 6 });
  const recent = [...highlights, ...(past.data?.items || []).filter((e) => !highlights.some((h) => h.slug === e.slug))].slice(0, 3);
  const doing = settings.homepage?.whatWeDo?.length
    ? settings.homepage.whatWeDo.slice(0, 3).map((w, i) => [DOING[i]?.[0] || 'BUILD.EXE', w.title, w.description || ''])
    : DOING;

  return (
    <>
      <Hero />
      <NextBar />

      <section className="eb-section eb-dark" aria-labelledby="about-title">
        <div className="eb-wrap eb-about-grid">
          <div>
            <Plate lg>ABOUT THE CHAPTER</Plate>
            <h2 id="about-title" className="eb-h2" data-r>{about.title?.trim() ? about.title.trim().replace(/\.?$/, '.') : 'Who we are.'}</h2>
            {aboutParas.map((para, i) => <p key={i} className={i ? 'eb-about-text' : 'eb-about-lead'} data-r>{para}</p>)}
          </div>
          <dl className="eb-stats">
            {facts.map(([value, text]) => (
              <div key={text} data-r><dt className={/^\d/.test(String(value)) || value === '—' ? undefined : 'eb-word'}>{statValue(value)}</dt><dd>{text}</dd></div>
            ))}
          </dl>
        </div>
      </section>

      <Steps n={1} />

      <section className="eb-section" aria-labelledby="doing-title">
        <div className="eb-wrap">
          <Head id="doing-title" plate="WHAT WE DO" title="What we do." intro="Three ways the chapter helps you learn by building." />
          <div className="eb-grid-3">
            {doing.map(([bar, title, text]) => (
              <article key={title} className="eb-window" data-r>
                <Titlebar label={bar} />
                <div className="eb-window-body"><h3>{title}</h3><p>{text}</p></div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <Steps n={2} />

      <section className="eb-section eb-dark" aria-labelledby="teams-title">
        <div className="eb-wrap">
          <Head id="teams-title" plate="THE TEAMS" title="Five teams, one community." intro="Every event is built by students working across these teams." action={<BtnLink to="/team" kind="ghost">Meet the team →</BtnLink>} />
          <div className="eb-tiles">
            {TEAMS.map(([key, name, text]) => (
              <Link key={key} className="eb-tile" to={`/team#team-${key}`} data-r>
                <p className="eb-tag">{counts[key] ? `${counts[key]} ${counts[key] === 1 ? 'MEMBER' : 'MEMBERS'}` : 'TEAM'}</p>
                <h3>{name}</h3>
                <p>{text}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <Steps n={1} />

      {recent.length > 0 && (
        <section className="eb-section" aria-labelledby="recent-title">
          <div className="eb-wrap">
            <Head id="recent-title" plate="HIGH SCORES" title="Recent events." intro="A few of the stages the chapter has already cleared." action={<BtnLink to="/events" kind="ghost">All events →</BtnLink>} />
            <ol className="eb-log">
              {recent.map((ev) => {
                const poster = ev.poster?.url || ev.banner?.url;
                return (
                  <li key={ev.slug} data-r>
                    <Link to={`/events/${ev.slug}`}>
                      <div className="eb-thumb">{poster && <img referrerPolicy="no-referrer" src={img(poster, 300)} alt="" loading="lazy" />}</div>
                      <div><h3>{ev.title}</h3><p>{eventWhen(ev)}</p></div>
                      <span className="eb-status">CLEARED</span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>
      )}

      <section className={`eb-section${recent.length ? ' eb-tight' : ''}`} aria-labelledby="more-title">
        <div className="eb-wrap">
          <Head id="more-title" plate="CONTINUE?" title="Pick a stage." intro="Every tab up top has its own page." />
          <div className="eb-grid-3">
            {[
              ['EVENTS.EXE', 'Events', 'Upcoming workshops and hackathons, and everything we have run so far.', '/events', 'Browse events →'],
              ['SPONSORS.EXE', 'Sponsors & partners', 'Organizations that make our events possible, and how to join them.', '/sponsors', 'See sponsors →'],
              ['CONTACT.EXE', 'Contact', 'Questions, sponsorship, speaking or judging? Send the chapter a message.', '/contact', 'Get in touch →'],
            ].map(([bar, title, text, to, cta]) => (
              <article key={to} className="eb-window" data-r>
                <Titlebar label={bar} />
                <div className="eb-window-body"><h3>{title}</h3><p>{text}</p><BtnLink to={to} sm>{cta}</BtnLink></div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <Steps n={3} />
      <JoinSection />
    </>
  );
}

import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useApi } from '../lib/hooks.js';
import { useSite } from '../lib/site.jsx';
import { img } from '../lib/format.js';
import { Avatar, ICONS, Section } from './shared.jsx';
import { Skeleton } from '../components/ui.jsx';
import { CountUp, Reveal, Tilt } from './fx.jsx';
import { ContactContent, SponsorsContent } from './Pages.jsx';
import { introPlaying } from './Intro.jsx';
import HomeEvents, { HOME_EVENTS_PAGE_SIZE } from './HomeEvents.jsx';
import { HomeHero } from './HomeHero.jsx';
import HomeTeams from './HomeTeams.jsx';

// Someone with two roles (one entry per team) is still one person: count names, not entries
const personKey = (m) => String(m.name || m._id).toLowerCase().replace(/\s+/g, ' ').trim();
const countPeople = (groups) => new Set(groups.flatMap((g) => g.members.map(personKey))).size;

const DEFAULT_CARDS = [
  { title: 'Workshops & bootcamps', description: 'Hands-on sessions on cloud, AI and web development led by students and industry mentors.', icon: 'code' },
  { title: 'Hackathons & competitions', description: 'Build real projects in teams, get feedback from judges and win recognition.', icon: 'trophy' },
  { title: 'A community that helps', description: 'Study groups, career talks and peers who answer questions at any hour.', icon: 'users' },
];

const ABOUT_DEFAULT = 'We are the AWS Student Builder Group chapter at SZABIST Islamabad: a student-led community that helps classmates learn technology by building with it.\n\nThrough hands-on workshops, talks and hackathons, we help students explore cloud, AI and software development, learn from each other and leave with projects they can show. Our events are open to SZABIST students of every degree and experience level.';
const LEADERSHIP = ['leadership', 'lead', 'vice_president', 'executive'];

/** Four quick facts beside the About text; the team numbers come from the live Team data. */
function AboutFacts() {
  const { data } = useApi('/public/team');
  const groups = data?.groups || [];
  const members = countPeople(groups);
  const teams = groups.filter((g) => !LEADERSHIP.includes(g.category) && g.members.length).length;
  const facts = [
    [members ? <CountUp value={members} /> : '—', 'core team members'],
    [teams ? <CountUp value={teams} /> : '—', 'teams running the chapter'],
    ['Hands-on', 'workshops, talks and hackathons'],
    ['All', 'SZABIST students welcome'],
  ];
  return (
    <dl className="grid auto-rows-fr grid-cols-2 gap-3">
      {facts.map(([value, label]) => (
        <div key={label} className="flex h-full flex-col justify-start rounded-xl border border-[#A78BFA]/20 bg-[#0c1830]/50 p-4 [.theme-day_&]:border-azure/20 [.theme-day_&]:bg-white/70">
          <dt className="sr-only">{label}</dt>
          <dd className="font-display text-2xl font-bold leading-tight text-[#A78BFA] sm:text-3xl [.theme-day_&]:text-azure">{value}</dd>
          <dd className="mt-1 text-sm text-ink-500">{label}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Home page team section: a heading per group (Leadership, then each team in the Team page's order), its members under it. */
function HomeTeam() {
  const { data, loading } = useApi('/public/team');
  const groups = data?.groups || [];
  const total = countPeople(groups);
  const teams = groups.filter((g) => !LEADERSHIP.includes(g.category)).length;
  if (loading) return <Skeleton className="h-64 w-full" />;
  if (!groups.length) return null;
  return (
    <>
      <div className="space-y-9">
        {groups.map((g) => {
          const leadership = LEADERSHIP.includes(g.category);
          return (
            <section key={g.category} aria-labelledby={`home-team-${g.category}`}>
              <div className="mb-3 flex items-end justify-between gap-3 border-b border-slate-200 pb-2">
                <h3 id={`home-team-${g.category}`} className="font-display text-xl font-bold text-ink">{g.label}</h3>
                {!leadership && <span className="text-xs font-semibold text-ink-500">{g.members.length} {g.members.length === 1 ? 'member' : 'members'}</span>}
              </div>
              <ul className={`grid gap-3 sm:gap-4 ${leadership ? 'grid-cols-2 sm:max-w-md' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'}`}>
                {g.members.map((m, i) => (
                  <li key={`${m._id}-${g.category}`} className="h-full"><Reveal delay={(i % 5) * 0.05} className="h-full">
                    <Link to={`/user/${m.slug}`} className={`team-teaser group flex h-full flex-col overflow-hidden rounded-xl border bg-white transition-colors ${leadership ? 'team-card--lead border-[#E2B33C]' : 'border-slate-200 hover:border-azure/50'}`}>
                      <div className="aspect-square w-full overflow-hidden">
                        <Avatar name={m.name} photo={m.photo} className="!h-full !w-full !rounded-none object-cover object-top transition-transform duration-300 group-hover:scale-105" sizes="240px" />
                      </div>
                      <div className="team-card-info flex flex-1 flex-col p-3 text-left">
                        <p className="font-display text-[15px] font-semibold leading-snug text-ink group-hover:text-azure">{m.name}</p>
                        <p className="mt-0.5 text-xs font-semibold text-azure">{m.designation}</p>
                      </div>
                    </Link>
                  </Reveal></li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
        <Link to="/team" className="btn btn-primary">Meet all {total} members<ArrowRight className="h-4 w-4" /></Link>
        <p className="text-sm text-ink-500">{total} students across {teams} teams run the chapter.</p>
      </div>
    </>
  );
}

export default function Home() {
  const { settings: s, loading } = useSite();
  const h = s.homepage || {};
  // The hero plays title -> text & buttons -> card. The title waits for site settings, so every step is timed
  // from the moment the settings arrive (never earlier than the intro opening); the card can't jump ahead.
  const mountedAt = useRef(performance.now());
  const startAt = useRef(null);
  if (!loading && startAt.current === null) {
    const elapsed = (performance.now() - mountedAt.current) / 1000;
    startAt.current = Math.max(0, (introPlaying() ? 1.25 : 0.05) - elapsed);
  }
  const heroDelay = startAt.current ?? 0;
  const hero = h.hero || {};
  const upcoming = useApi('/public/events', { phase: 'upcoming', limit: HOME_EVENTS_PAGE_SIZE });
  const past = useApi('/public/events', { phase: 'completed', limit: HOME_EVENTS_PAGE_SIZE });

  const pinned = useApi(`/public/events/${h.featuredEvent?.slug}`, undefined, { skip: !h.featuredEvent?.slug });
  const featuredFull = (h.featuredEvent && pinned.data?.phase !== 'completed' ? pinned.data : null) || upcoming.data?.items?.[0] || null;
  const cards = h.whatWeDo?.length ? h.whatWeDo : DEFAULT_CARDS;
  const primary = hero.primaryCta?.text ? hero.primaryCta : { text: 'Browse events', url: '/events' };
  const Cta = ({ c, cls }) => (c.url?.startsWith('http') ? <a href={c.url} target="_blank" rel="noreferrer" className={cls}>{c.text}</a> : <Link to={c.url || '/'} className={cls}>{c.text}</Link>);

  return (
    <>
      <HomeHero s={s} hero={hero} loading={loading} delay={heroDelay} next={featuredFull} nextLoading={h.featuredEvent ? pinned.loading : upcoming.loading} past={past} cta={<Cta c={primary} cls="aw-btn" />} />

      {h.stats?.length > 0 && (
        <div className="border-b border-slate-200 bg-white">
          <dl className="container-x grid grid-cols-2 gap-6 py-8 sm:grid-cols-4">
            {h.stats.map((st) => <div key={st.label}><dt className="order-2 text-sm text-ink-500">{st.label}</dt><dd className="font-display text-3xl font-bold text-azure"><CountUp value={st.value} /></dd></div>)}
          </dl>
        </div>
      )}


      <section aria-labelledby="about-heading" className="py-10 sm:py-12">
        <div className="container-x">
          <div className="rounded-2xl border border-[#A78BFA]/30 bg-[#0c1830]/60 p-6 sm:p-8 [.theme-day_&]:border-azure/25 [.theme-day_&]:bg-white/60">
            <Reveal className="mb-3 sm:mb-4">
              <h2 id="about-heading" className="font-display text-3xl font-bold sm:text-4xl">{h.about?.title || 'Who we are'}</h2>
            </Reveal>
            <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-10">
              <div className="prose-plain max-w-2xl space-y-4 text-lg leading-relaxed text-ink-700">
                {(h.about?.body || ABOUT_DEFAULT).split(/\n\s*\n/).map((para, i) => <p key={i}>{para}</p>)}
              </div>
              {h.about?.image?.url
                ? <img src={img(h.about.image.url, 900)} alt="" loading="lazy" className="w-full rounded-xl object-cover" />
                : <AboutFacts />}
            </div>
          </div>
        </div>
      </section>

      <Section title="What we do" className="bg-white">
        <div className="grid gap-x-10 gap-y-8 md:grid-cols-3">
          {cards.map((c, i) => { const Icon = ICONS[c.icon] || ICONS.code; return (
            <Reveal key={c.title} delay={i * 0.12} className="group h-full"><Tilt className="h-full rounded-2xl" max={8}><div className="card glow h-full rounded-2xl p-6">
              <Icon className="h-7 w-7 text-azure transition-transform duration-300 group-hover:-translate-y-1 group-hover:rotate-6" aria-hidden /><h3 className="mt-3 font-display text-xl font-bold">{c.title}</h3><p className="mt-2 text-ink-500">{c.description}</p>
            </div></Tilt></Reveal>); })}
        </div>
      </Section>

      <Section id="teams" title="Five teams, one community" intro="Every event is built by students working across these teams.">
        <HomeTeams />
      </Section>

      <HomeEvents upcoming={upcoming} past={past} highlights={(h.highlights || []).filter((event) => event?.slug)} />

      <Section id="team" title="Our team" intro="The students who run AWS SBG SZABIST." className="bg-white">
        <HomeTeam />
      </Section>

      <Section id="sponsors" title="Sponsors & partners" intro="Organizations that make our events possible.">
        <SponsorsContent showDirectory={false} tickerAction={(
          <Link to="/sponsors" className="inline-flex items-center gap-1 text-sm font-semibold text-azure">
            All partners <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        )} />
      </Section>

      <Section id="contact" title="Contact us" intro="Questions, sponsorship, speaking or judging? Get in touch with the chapter.">
        <ContactContent />
      </Section>
    </>
  );
}

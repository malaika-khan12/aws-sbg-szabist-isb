import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Award, Handshake, Rocket, Users } from 'lucide-react';
import { useApi } from '../lib/hooks.js';
import { edgeColour, img } from '../lib/format.js';
import { Skeleton } from '../components/ui.jsx';
import { Reveal } from './fx.jsx';
import SponsorTicker, { OPEN_SLOTS } from './SponsorTicker.jsx';

/* Sponsors and partners. With sponsors added in the admin panel it shows grouped logo walls; with none it shows
   why to partner, a preview of how logos will be laid out, and a way to get in touch. Never dressed up as real companies. */

const BENEFITS = [
  { Icon: Users, title: 'Reach student builders', text: 'Put your name in front of motivated students learning cloud, AI and software.' },
  { Icon: Award, title: 'Be seen at our events', text: 'Logo and thanks on our workshops, hackathons and talks, online and on campus.' },
  { Icon: Handshake, title: 'Meet future talent', text: 'Mentor teams, judge projects and get to know the people you may hire next.' },
];

// Categories grouped into three rows of increasing density
const GROUPS = [
  { key: 'lead', title: 'Lead partners', cats: ['title', 'gold'], cols: 'sm:grid-cols-2', tall: true },
  { key: 'support', title: 'Supporting partners', cats: ['silver', 'bronze'], cols: 'sm:grid-cols-2 lg:grid-cols-3', tall: false },
  { key: 'community', title: 'Community & media partners', cats: ['community', 'media', 'partner'], cols: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4', tall: false },
];

function Logo({ s, tall }) {
  const [failed, setFailed] = useState(false);
  const [fill, setFill] = useState(null);
  const src = s.logo?.url || s.icon?.url;
  const box = `aw-sp-logo ${tall ? 'h-36 sm:h-44' : 'h-28'}`;
  return (
    <div className={box} style={s.logoFill && fill ? { background: fill } : undefined}>
      {src && !failed ? (
        <img src={img(src, 600)} alt={`${s.name} logo`} loading="lazy" decoding="async" onError={() => setFailed(true)}
          crossOrigin={s.logoFill ? 'anonymous' : undefined} onLoad={s.logoFill ? (e) => edgeColour(e.currentTarget, setFill) : undefined} />
      ) : <span className="px-3 text-center font-display text-lg font-bold">{s.name}</span>}
    </div>
  );
}

function SponsorCard({ s, tall }) {
  const host = s.website?.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
  const body = (
    <>
      <Logo s={s} tall={tall} />
      <div className="px-1 pt-3">
        <h3 className="truncate font-display text-base font-bold">{s.name}</h3>
        {tall && s.description && <p className="aw-sp-text mt-1 line-clamp-2 text-sm leading-6">{s.description}</p>}
        {host && <span className="aw-sp-site mt-1.5 inline-flex items-center gap-1 text-xs font-semibold">{host}<ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" /></span>}
      </div>
    </>
  );
  return s.website
    ? <a href={s.website} target="_blank" rel="noopener noreferrer" className="aw-sp-card" aria-label={`${s.name} (opens their website)`}>{body}</a>
    : <div className="aw-sp-card">{body}</div>;
}

export default function Partners({ compact = false }) {
  const { data, loading, error } = useApi('/public/sponsors');
  const sponsors = data?.items || [];
  const has = sponsors.length > 0 && !error;

  return (
    <div className="space-y-10">
      {(!has || !compact) && (
        <div className="grid gap-4 md:grid-cols-3">
          {BENEFITS.map(({ Icon, title, text }, i) => (
            <Reveal key={title} delay={i * 0.08} className="h-full">
              <div className="aw-sp-benefit">
                <span className="aw-sp-icon"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                <h3 className="mt-4 font-display text-lg font-bold">{title}</h3>
                <p className="aw-sp-text mt-1.5 text-[15px] leading-relaxed">{text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      )}

      {loading ? <Skeleton className="h-[120px] w-full" /> : (
        <SponsorTicker sponsors={has ? sponsors : OPEN_SLOTS} open={!has} action={<Link to="/contact?type=sponsor" className="aw-btn aw-btn-sm">Become a partner</Link>} />
      )}

      {has && !compact && (
        <div className="space-y-9">
          {GROUPS.map((g) => {
            const list = sponsors.filter((s) => g.cats.includes(s.category || 'partner'));
            if (!list.length) return null;
            return (
              <section key={g.key}>
                <p className="aw-sp-label">{g.title}</p>
                <div className={`mt-3 grid gap-4 ${g.cols}`}>
                  {list.map((s) => <SponsorCard key={s._id} s={s} tall={g.tall} />)}
                </div>
              </section>
            );
          })}
        </div>
      )}

      <div className="aw-sp-cta">
        <div className="relative max-w-xl">
          <span className="aw-sp-icon aw-sp-icon-lg"><Rocket className="h-6 w-6" aria-hidden="true" /></span>
          <h3 className="mt-4 font-display text-2xl font-extrabold sm:text-[1.7rem]">Partner with AWS SBG SZABIST</h3>
          <p className="aw-sp-text mt-2 text-base leading-relaxed">Sponsor an event, offer credits or prizes, host a session, or help in another way. Tell us what you have in mind and we will get back to you.</p>
        </div>
        <div className="relative flex flex-wrap gap-3">
          <Link to="/contact?type=sponsor" className="aw-btn">Become a partner</Link>
          <Link to="/events" className="aw-btn aw-btn-ghost">See our events</Link>
        </div>
      </div>
    </div>
  );
}

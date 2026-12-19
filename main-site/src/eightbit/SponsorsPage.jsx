import { useState } from 'react';
import { useApi } from '../lib/hooks.js';
import { edgeColour, img } from '../lib/format.js';
import { BtnLink, PageHero, Plate, Steps, Titlebar } from './ui.jsx';

const PERKS = [
  ['+ REACH', 'Reach student builders', 'Put your name in front of motivated students learning cloud, AI and software.'],
  ['+ VISIBILITY', 'Be seen at our events', 'Logo and thanks on our workshops, hackathons and talks, online and on campus.'],
  ['+ TALENT', 'Meet future talent', 'Mentor teams, judge projects and get to know the people you may hire next.'],
];

const GROUPS = [
  ['Lead partners', ['title', 'gold']],
  ['Supporting partners', ['silver', 'bronze']],
  ['Community & media partners', ['community', 'media', 'partner']],
];

// The logo fills its tile. A logo with a coloured background (white, for most) gets a tile of that same colour,
// read from the logo's edge, so the logo covers the whole box. Others sit on the dark tile.
function Logo({ s, w = 600 }) {
  const [failed, setFailed] = useState(false);
  const [fill, setFill] = useState(null);
  const [plain, setPlain] = useState(!!s.logoBg); // the server wouldn't let us read the pixels: show the logo anyway
  const src = s.logo?.url || s.icon?.url;
  return (
    <span className="eb-logo-fill" style={s.logoBg ? { background: s.logoBg } : fill ? { background: fill } : s.logoFill && src && !failed ? { background: '#fff' } : undefined}>
      {src && !failed
        ? <img referrerPolicy="no-referrer" crossOrigin={s.logoFill && !plain ? 'anonymous' : undefined} src={img(src, w)} alt={`${s.name} logo`} loading="lazy" decoding="async"
            onLoad={s.logoFill && !plain ? (e) => edgeColour(e.currentTarget, setFill) : undefined} onError={() => (s.logoFill && !plain ? setPlain(true) : setFailed(true))} />
        : <b>{s.name}</b>}
    </span>
  );
}

/** Logos slide past in a loop; with no sponsors yet the lane shows open spots instead */
function Lane({ sponsors }) {
  const tiles = sponsors.length ? sponsors : Array.from({ length: 6 }, (_, i) => ({ _id: `open-${i}`, open: true }));
  const row = [...tiles];
  while (row.length < 6) row.push(...tiles);
  return (
    <div className="eb-lane" aria-label={sponsors.length ? 'Sponsor logos' : 'Open partner spots'}>
      <ul className="eb-lane-track">
        {[...row, ...row].map((s, i) => (
          <li key={`${s._id}-${i}`} className={s.open ? undefined : 'eb-logo'} aria-hidden={i >= row.length || undefined}>
            {s.open ? <><b>YOUR LOGO HERE</b><span>Open spot</span></> : <Logo s={s} w={400} />}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Card({ s }) {
  const host = s.website?.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
  const body = (
    <>
      <div className="eb-sp-logo"><Logo s={s} /></div>
      <div><h4>{s.name}</h4>{s.description && <p>{s.description}</p>}{host && <p>{host} ↗</p>}</div>
    </>
  );
  return s.website
    ? <a className="eb-sp-card" href={s.website} target="_blank" rel="noopener noreferrer" aria-label={`${s.name} (opens their website)`} data-r>{body}</a>
    : <article className="eb-sp-card" data-r>{body}</article>;
}

export default function SponsorsPage() {
  const { data } = useApi('/public/sponsors');
  const sponsors = data?.items || [];
  const known = GROUPS.flatMap(([, cats]) => cats);
  const groups = GROUPS.map(([title, cats], i) => [title, sponsors.filter((s) => cats.includes(s.category) || (i === 2 && !known.includes(s.category)))]).filter(([, list]) => list.length);

  return (
    <>
      <PageHero plate="SPONSORS & PARTNERS" title="Power up the chapter." intro="Organizations that make our events possible, and the ways you can join them." />

      <section className="eb-section eb-dark eb-tight" aria-labelledby="why-title">
        <div className="eb-wrap">
          <h2 id="why-title" className="sr-only">Why partner with us</h2>
          <div className="eb-grid-3">
            {PERKS.map(([bar, title, text]) => (
              <article key={bar} className="eb-window" data-r>
                <Titlebar label={bar} />
                <div className="eb-window-body"><h3>{title}</h3><p>{text}</p></div>
              </article>
            ))}
          </div>

          <div className="eb-strip" data-r>
            <div className="eb-strip-head">
              <div>
                <h3>{sponsors.length ? 'Thanks to our partners.' : 'Partner spots are open.'}</h3>
                <p>{sponsors.length ? 'There is room for more. Put your organisation in front of SZABIST\u2019s tech community.' : "Put your organisation in front of SZABIST's tech community."}</p>
              </div>
              <BtnLink to="/contact?type=sponsor" sm>Become a partner →</BtnLink>
            </div>
            <Lane sponsors={sponsors} />
          </div>
        </div>
      </section>

      <Steps n={1} />

      <section className="eb-section" aria-labelledby="partners-title">
        <div className="eb-wrap">
          {groups.length ? (
            <>
              <Plate lg>THE PARTY</Plate>
              <h2 id="partners-title" className="eb-h2" data-r>Our sponsors.</h2>
              {groups.map(([title, list]) => (
                <div key={title} className="eb-sp-group">
                  <p className="eb-plate">{title.toUpperCase()}</p>
                  <div className="eb-sp-grid">{list.map((s) => <Card key={s._id} s={s} />)}</div>
                </div>
              ))}
            </>
          ) : <h2 id="partners-title" className="sr-only">Partner with us</h2>}

          <article className="eb-window eb-partner" data-r>
            <Titlebar label="PARTNER.EXE" />
            <div className="eb-partner-body">
              <div>
                <h3>Partner with AWS SBG SZABIST</h3>
                <p>Sponsor an event, offer credits or prizes, host a session, or help in another way. Tell us what you have in mind and we will get back to you.</p>
              </div>
              <div className="eb-actions">
                <BtnLink to="/contact?type=sponsor">Become a partner →</BtnLink>
                <BtnLink to="/events" kind="ghost">See our events</BtnLink>
              </div>
            </div>
          </article>
        </div>
      </section>
    </>
  );
}

import { useLayoutEffect, useRef, useState } from 'react';
import { useInView, useReducedMotion } from 'framer-motion';
import { edgeColour, img, initials } from '../lib/format.js';

const ACCENTS = ['#A78BFA', '#FF9900', '#8B5CF6', '#C4B5FD', '#FDBA74'];
const PIXELS_PER_SECOND = 46;

export const SPONSOR_PREVIEW = import.meta.env.VITE_SPONSOR_PREVIEW === 'true' ? [
  { _id: 'preview-northwind', name: 'Northwind Labs', category: 'gold' },
  { _id: 'preview-fabrikam', name: 'Fabrikam', category: 'silver' },
  { _id: 'preview-tailspin', name: 'Tailspin Toys', category: 'silver' },
  { _id: 'preview-adventure', name: 'Adventure Works', category: 'community' },
  { _id: 'preview-contoso', name: 'Contoso Cloud', category: 'partner' },
] : [];

// Shown while no sponsors are listed, so the strip is always there and invites partners
// instead of disappearing. Never dressed up as real companies.
export const OPEN_SLOTS = ['title', 'gold', 'silver', 'community', 'media'].map((category) => ({
  _id: `open-${category}`, name: 'Your logo here', category, open: true,
}));

function SponsorTile({ sponsor, accent }) {
  const [logoFailed, setLogoFailed] = useState(false);
  const [fill, setFill] = useState(null); // edge colour of a logo with its own coloured background
  const logo = !logoFailed && (sponsor.icon?.url || sponsor.logo?.url); // the icon has no name in it; the name sits beside it
  // Every sponsor with a logo: the whole logo (its own name included) fills the tile, no name beside it.
  // Loaded at 800px so it stays sharp on high-density screens. A logo with a coloured background
  // ("Logo fills its tile" in admin) sits on that colour instead of white.
  if (sponsor.logo?.url && !logoFailed) {
    return (
      <div className="sponsor-ticker-tile" data-full="true" style={{ '--sponsor-accent': accent, ...(fill ? { background: fill } : {}) }}>
        <img src={img(sponsor.logo.url, 800)} alt={sponsor.name} loading="lazy" decoding="async"
          crossOrigin={sponsor.logoFill ? 'anonymous' : undefined}
          onLoad={sponsor.logoFill ? (e) => edgeColour(e.currentTarget, setFill) : undefined}
          onError={() => setLogoFailed(true)} />
      </div>
    );
  }
  return (
    <div className="sponsor-ticker-tile" data-open={Boolean(sponsor.open)} style={{ '--sponsor-accent': accent }}>
      <div className="sponsor-ticker-mark" data-logo={Boolean(logo)}>
        {logo ? <img src={img(logo, 200)} alt="" loading="lazy" decoding="async" onError={() => setLogoFailed(true)} /> : sponsor.open ? '+' : initials(sponsor.name)}
      </div>
      <div className="sponsor-ticker-copy">
        <strong>{sponsor.name}</strong>
        {sponsor.open && <span>Open spot</span>}{/* no tiers (gold, silver...) on the website */}
      </div>
    </div>
  );
}

export default function SponsorTicker({ sponsors, sample, open, action }) {
  const viewport = useRef(null);
  const firstCycle = useRef(null);
  const reduce = useReducedMotion();
  const visible = useInView(viewport);
  const [geometry, setGeometry] = useState(null);

  useLayoutEffect(() => {
    const rail = viewport.current;
    const cycle = firstCycle.current;
    if (!rail || !cycle) return undefined;

    function measure() {
      const width = cycle.getBoundingClientRect().width;
      if (!width || !rail.clientWidth) return;
      const repeats = Math.max(1, Math.ceil(rail.clientWidth / width));
      const duration = width * repeats / PIXELS_PER_SECOND;
      setGeometry((current) => current?.repeats === repeats && current.duration === duration ? current : { repeats, duration });
    }

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(rail);
    observer.observe(cycle);
    return () => observer.disconnect();
  }, [sponsors.length]);

  const moving = !reduce && Boolean(geometry);
  const cycles = Array.from({ length: moving ? geometry.repeats : 1 }, (_, index) => index);
  const bands = moving ? [0, 1] : [0];
  return (
    <div className="sponsor-ticker" aria-label="Sponsor strip">
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="text-sm text-ink-500">{open ? 'Partner spots are open. Put your organisation in front of SZABIST’s tech community.' : sample ? 'Sponsor strip preview · sample names' : 'Backed by organisations who build'}</p>
        {action && <div className="ml-auto flex shrink-0">{action}</div>}
      </div>
      <div ref={viewport} className="sponsor-ticker-viewport" data-moving={moving} role="region" aria-label="Sponsor cards" tabIndex={0}>
        <ul className="sr-only" aria-label={open ? 'Open partner spots' : sample ? 'Sample sponsors' : 'Sponsors in the strip'}>
          {sponsors.map((sponsor) => <li key={sponsor._id}>{sponsor.name}</li>)}
        </ul>
        <div className="sponsor-ticker-track" aria-hidden="true" data-paused={!visible} style={{ animationDuration: geometry ? `${geometry.duration}s` : undefined }}>
          {bands.map((band) => (
            <div key={band} className="sponsor-ticker-band">
              {cycles.map((cycle) => (
                <div key={cycle} className="sponsor-ticker-cycle" ref={band === 0 && cycle === 0 ? firstCycle : null}>
                  {sponsors.map((sponsor, index) => <SponsorTile key={sponsor._id} sponsor={sponsor} accent={ACCENTS[index % ACCENTS.length]} />)}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

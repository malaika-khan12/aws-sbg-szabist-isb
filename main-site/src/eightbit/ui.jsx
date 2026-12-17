import { useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useSite } from '../lib/site.jsx';

export const still = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function seeded(seed) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Pixel night sky: twinkling stars, drifting pixel clouds and (in the home hero) a shooting star. */
export function Sky({ seed = 7, stars = 40, clouds = [[18, 1.2, 80, -30], [36, 0.9, 100, -70]], shooting = false, spread = 62 }) {
  const items = useMemo(() => {
    const rand = seeded(seed);
    return Array.from({ length: stars }, () => {
      const r = rand();
      return {
        cls: `eb-star${r > 0.82 ? ' eb-purple' : ''}${r < 0.12 ? ' eb-big' : ''}`,
        left: `${(rand() * 100).toFixed(2)}%`, top: `${(rand() * spread).toFixed(2)}%`,
        d: `${(2 + rand() * 3).toFixed(2)}s`, delay: `${(-rand() * 5).toFixed(2)}s`,
      };
    });
  }, [seed, stars, spread]);
  return (
    <div className="eb-sky" aria-hidden="true">
      {shooting && <span className="eb-shooting" />}
      {items.map((s, i) => <i key={i} className={s.cls} style={{ left: s.left, top: s.top, '--d': s.d, '--delay': s.delay }} />)}
      {clouds.map(([top, scale, time, delay], i) => <i key={`c${i}`} className="eb-cloud" style={{ top: `${top}%`, '--s': scale, '--t': `${time}s`, '--delay': `${delay}s` }} />)}
    </div>
  );
}

export const Plate = ({ children, lg, fill, className = '' }) => (
  <p className={`eb-plate${lg ? ' eb-plate-lg' : ''}${fill ? ' eb-plate-fill' : ''} ${className}`}>{children}</p>
);

export const Titlebar = ({ label, mono }) => (
  <div className="eb-titlebar"><i /><i /><i />{label && <span className={mono ? 'eb-mono' : undefined}>{label}</span>}</div>
);

export const Steps = ({ n = 1 }) => <div className={`eb-steps eb-steps-${n}`} aria-hidden="true" />;

/** Section heading block: orange plate, big heading, intro line */
export function Head({ plate, title, intro, action, id }) {
  const block = (
    <div>
      <Plate lg>{plate}</Plate>
      <h2 id={id} className="eb-h2" data-r>{title}</h2>
      {intro && <p className="eb-intro" data-r>{intro}</p>}
    </div>
  );
  return action ? <div className="eb-head-row">{block}<div data-r>{action}</div></div> : block;
}

/** Top of the Events, Team, Sponsors and Contact pages: night sky over the pixel hills */
export function PageHero({ plate, title, intro, children }) {
  return (
    <section className="eb-pagehero" aria-labelledby="page-title">
      <Sky seed={title.length + 3} stars={44} />
      <div className="eb-wrap">
        <Plate lg>{plate}</Plate>
        <h1 id="page-title" className="eb-h1">{title}</h1>
        {intro && <p className="eb-lead">{intro}</p>}
        {children}
      </div>
      <div className="eb-pagehero-band" aria-hidden="true" />
    </section>
  );
}

/** A button-styled link: internal paths use the router, others open in a new tab */
export function BtnLink({ to, children, kind = 'primary', sm, className = '', ...rest }) {
  const cls = `eb-btn eb-btn-${kind}${sm ? ' eb-btn-sm' : ''} ${className}`;
  if (/^https?:|^mailto:/.test(to)) return <a href={to} className={cls} target={to.startsWith('http') ? '_blank' : undefined} rel="noreferrer" {...rest}>{children}</a>;
  return <Link to={to} className={cls} {...rest}>{children}</Link>;
}

/** "Join community" opens the WhatsApp community set in the admin panel; with none set it leads to the Contact page. */
export function JoinLink({ children = 'Join community', ...rest }) {
  const { settings } = useSite();
  return <BtnLink to={settings.communityUrl || '/contact'} {...rest}>{children}</BtnLink>;
}

/** Pieces marked data-r fade up as they scroll into view; buttons push in and spring back when pressed. */
export function useEightBitMotion(key) {
  useEffect(() => {
    const onClick = (e) => {
      const btn = e.target.closest?.('.eb-btn');
      if (!btn || still()) return;
      btn.classList.remove('eb-pushed');
      void btn.offsetWidth;
      btn.classList.add('eb-pushed');
    };
    const onEnd = (e) => { if (e.target.classList?.contains('eb-pushed')) e.target.classList.remove('eb-pushed'); };
    document.addEventListener('click', onClick);
    document.addEventListener('animationend', onEnd);
    return () => { document.removeEventListener('click', onClick); document.removeEventListener('animationend', onEnd); };
  }, []);

  useEffect(() => {
    if (still() || !('IntersectionObserver' in window)) return undefined;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('eb-in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    let raf = 0;
    const scan = () => {
      raf = 0;
      document.querySelectorAll('[data-r]:not(.eb-reveal)').forEach((el) => {
        const siblings = [...el.parentElement.children].filter((c) => c.hasAttribute('data-r'));
        el.style.setProperty('--stagger', `${Math.min(Math.max(0, siblings.indexOf(el)) * 80, 400)}ms`);
        el.classList.add('eb-reveal');
        // already on screen when it arrives: show it without waiting for a scroll
        io.observe(el);
      });
    };
    scan();
    const mo = new MutationObserver(() => { if (!raf) raf = requestAnimationFrame(scan); });
    mo.observe(document.getElementById('main') || document.body, { childList: true, subtree: true });
    return () => { mo.disconnect(); io.disconnect(); cancelAnimationFrame(raf); };
  }, [key]);
}

export function Initials({ name, className = '' }) {
  const i = (name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  return <span className={`eb-initials ${className}`} aria-label={name}>{i}</span>;
}

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import Lenis from 'lenis';
import { setBrowserChrome } from '../lib/chrome.js';
import { useSite } from '../lib/site.jsx';
import { headerHeight, scrollToElement } from '../lib/scroll.js';
import { JoinLink, Sky, still, useEightBitMotion } from './ui.jsx';
import Intro8, { shouldPlayIntro8 } from './Intro8.jsx';

const TABS = [['/', 'Home'], ['/events', 'Events'], ['/team', 'Team'], ['/sponsors', 'Sponsors'], ['/contact', 'Contact']];

/** Which tab the smile sits under: member pages belong to Team, event pages to Events. Other pages show no smile. */
function tabFor(pathname) {
  if (pathname === '/') return 0;
  if (pathname.startsWith('/events')) return 1;
  if (pathname.startsWith('/team') || pathname.startsWith('/user/')) return 2;
  if (pathname.startsWith('/sponsors')) return 3;
  if (pathname.startsWith('/contact')) return 4;
  return -1;
}

function box(tab) {
  const pad = parseFloat(getComputedStyle(tab).paddingLeft) || 0;
  return { left: tab.offsetLeft + pad, width: tab.offsetWidth - pad * 2, top: tab.offsetTop + tab.offsetHeight - 13 };
}

/** The AWS smile under the open tab. Moving to another page stretches it across both tabs, then it settles on the new one. */
function useSmile(linksRef, smileRef, index) {
  const shown = useRef(-1);
  const timer = useRef(0);

  useLayoutEffect(() => {
    const links = linksRef.current;
    const smile = smileRef.current;
    if (!links || !smile) return undefined;
    const tabs = [...links.querySelectorAll('a[data-tab]')];
    const place = (b, animate) => {
      if (!animate) smile.style.transition = 'none';
      smile.style.left = `${b.left}px`;
      smile.style.width = `${b.width}px`;
      smile.style.top = `${b.top}px`;
      if (!animate) { void smile.offsetWidth; smile.style.transition = ''; }
    };
    clearTimeout(timer.current);
    if (index < 0 || !tabs[index]) { smile.classList.remove('eb-ready'); shown.current = -1; return undefined; }
    const to = box(tabs[index]);
    const from = shown.current >= 0 && tabs[shown.current] ? box(tabs[shown.current]) : null;
    if (!from || shown.current === index || still() || !smile.classList.contains('eb-ready')) {
      place(to, false);
    } else {
      const left = Math.min(from.left, to.left);
      const right = Math.max(from.left + from.width, to.left + to.width);
      place({ left, width: right - left, top: to.top }, true);
      timer.current = setTimeout(() => place(box(tabs[index]), true), 380);
    }
    smile.classList.add('eb-ready');
    shown.current = index;

    // keep it under the tab when the window size changes
    const settle = () => { clearTimeout(timer.current); if (tabs[index]) place(box(tabs[index]), false); };
    window.addEventListener('resize', settle);
    return () => window.removeEventListener('resize', settle);
  }, [index, linksRef, smileRef]);

  // once the fonts load the tabs change width, so put the smile back under its tab (first load only, so it never cuts a slide short)
  useEffect(() => {
    let live = true;
    document.fonts?.ready.then(() => {
      const tabs = [...(linksRef.current?.querySelectorAll('a[data-tab]') || [])];
      const smile = smileRef.current;
      const i = shown.current;
      if (!live || !smile || i < 0 || !tabs[i]) return;
      const b = box(tabs[i]);
      smile.style.transition = 'none';
      Object.assign(smile.style, { left: `${b.left}px`, width: `${b.width}px`, top: `${b.top}px` });
      void smile.offsetWidth;
      smile.style.transition = '';
    });
    return () => { live = false; };
  }, [linksRef, smileRef]);

  useEffect(() => () => clearTimeout(timer.current), []);
}

const CHROME = { day: '#F7F2FF', night: '#1D0650' };
const isDay = () => document.documentElement.classList.contains('eb-day');

/** Day or night. The page starts in whatever the head script chose (a saved choice, or the device's own setting). */
function useTheme() {
  const [day, setDay] = useState(isDay);
  useEffect(() => { // with no saved choice, keep following the device if it switches
    let saved = null;
    try { saved = localStorage.getItem('eb-theme'); } catch { /* storage blocked */ }
    const mq = window.matchMedia?.('(prefers-color-scheme: light)');
    if (saved || !mq) return undefined;
    const onChange = (e) => { document.documentElement.classList.toggle('eb-day', e.matches); setDay(e.matches); };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  useEffect(() => { setBrowserChrome(day ? CHROME.day : CHROME.night); }, [day]);
  const toggle = () => {
    const next = !isDay();
    const apply = () => {
      document.documentElement.classList.toggle('eb-day', next);
      flushSync(() => setDay(next));
    };
    try { localStorage.setItem('eb-theme', next ? 'day' : 'night'); } catch { /* storage blocked */ }
    // a pixel wipe from the top where the browser supports it, otherwise a plain swap
    if (document.startViewTransition && !still()) document.startViewTransition(apply);
    else apply();
  };
  return [day, toggle];
}

const SUN = ['X..X..X', '..XXX..', '.XXXXX.', 'XXXXXXX', '.XXXXX.', '..XXX..', 'X..X..X'];
const MOON = ['..XXX..', '.XX....', 'XX.....', 'XX.....', 'XX.....', '.XX..X.', '..XXX..'];
function Pixels({ rows, color }) {
  const d = rows.flatMap((r, y) => [...r].map((c, x) => (c === 'X' ? `M${x} ${y}h1v1h-1z` : ''))).join('');
  return <svg viewBox="0 0 7 7" aria-hidden="true" shapeRendering="crispEdges"><path d={d} fill={color} /></svg>;
}

/** Square retro button: a pixel moon by night, a pixel sun by day. */
function ThemeButton({ day, onToggle, className = '' }) {
  return (
    <button type="button" className={`eb-theme ${className}`} onClick={onToggle} aria-pressed={day}
      aria-label={day ? 'Switch to dark mode' : 'Switch to light mode'} title={day ? 'Dark mode' : 'Light mode'}>
      <span key={day ? 'sun' : 'moon'} className="eb-theme-icon">
        {day ? <Pixels rows={SUN} color="#FF9900" /> : <Pixels rows={MOON} color="#FFB547" />}
      </span>
    </button>
  );
}

function Header({ pathname, day, onToggle }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const linksRef = useRef(null);
  const smileRef = useRef(null);
  const btnRef = useRef(null);
  const index = tabFor(pathname);
  useSmile(linksRef, smileRef, index);

  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') { setOpen(false); btnRef.current?.focus(); } };
    const onDown = (e) => { if (!linksRef.current?.contains(e.target) && !btnRef.current?.contains(e.target)) setOpen(false); };
    window.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => { window.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onDown); };
  }, [open]);

  return (
    <header className={`eb-nav eb-solid${scrolled ? ' eb-scrolled' : ''}`}>
      <div className="eb-wrap eb-nav-row">
        <Link className="eb-brand" to="/">
          <img src="/eb/sbg.svg" alt="" width="44" height="44" />
          <span><b>AWS Student Builder Group</b> <i>SZABIST Islamabad</i></span>
        </Link>
        <button ref={btnRef} type="button" className="eb-menu-btn" aria-expanded={open} aria-controls="eb-nav-links" onClick={() => setOpen((o) => !o)}>
          {open ? 'Close' : 'Menu'}
        </button>
        <nav id="eb-nav-links" ref={linksRef} className={`eb-nav-links${open ? ' eb-open' : ''}`} aria-label="Main">
          {TABS.map(([to, label], i) => (
            <NavLink key={to} to={to} data-tab={i} end={to === '/'} className={i === index ? 'eb-active' : undefined} aria-current={i === index ? 'page' : undefined}>
              {label}
            </NavLink>
          ))}
          <span ref={smileRef} className="eb-smile" aria-hidden="true">
            <svg className="eb-curve" viewBox="0 0 100 14" preserveAspectRatio="none"><path d="M2 3 Q50 17 98 3" fill="none" stroke="#FF9900" strokeWidth="3.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" /></svg>
            <svg className="eb-head" viewBox="0 0 12 12"><path d="M2 5.5 L10.5 2 L9 10.5" fill="none" stroke="#FF9900" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </span>
          <ThemeButton day={day} onToggle={onToggle} className="eb-theme-desk" />
          <JoinLink sm className="eb-nav-join" />
        </nav>
        <ThemeButton day={day} onToggle={onToggle} className="eb-theme-phone" />
      </div>
    </header>
  );
}

function Footer() {
  const { settings } = useSite();
  const g = settings.general || {};
  const f = settings.homepage?.footer || {};
  const university = (g.universityName?.trim() || 'SZABIST').replace(/^SZABIST$/i, 'SZABIST Islamabad');
  const extra = (f.links || []).filter(({ text, url }) => text?.trim() && url?.trim());
  const email = g.contactEmail?.trim();
  return (
    <footer className="eb-footer">
      <div className="eb-wrap eb-footer-row">
        <div className="eb-logos">
          {/* SZABIST logo stays in its own colours on a light plate */}
          <span className="eb-szabist"><img src="/eb/szabist.png" alt="SZABIST" width="150" height="44" /></span>
          <img className="eb-aws-logo" src="/eb/aws-white.png" alt="AWS" width="80" height="48" />
        </div>
        <nav className="eb-footer-links" aria-label="Footer">
          <Link to="/events">Events</Link>
          <Link to="/team">Team</Link>
          <Link to="/sponsors">Sponsors</Link>
          <Link to="/contact">Contact</Link>
          <Link to="/apply">Join the core team</Link>
          <Link to="/verify">Check a certificate</Link>
          {extra.map((l) => {
            const url = l.url.trim();
            return <a key={l._id || `${l.text}-${url}`} href={url} target={url.startsWith('http') ? '_blank' : undefined} rel="noreferrer">{l.text}</a>;
          })}
          {email && <a href={`mailto:${email}`}>{email}</a>}
        </nav>
      </div>
      <div className="eb-wrap">
        <p className="eb-brand-line">{f.text || `${g.chapterName || 'AWS Student Builder Group'} at ${university}.`}</p>
        <p className="eb-disclaimer">© {new Date().getFullYear()} {g.chapterName || 'AWS SBG SZABIST'}.</p>
      </div>
      <img className="eb-banner" src="/eb/sbg-banner.png" alt="AWS Student Builder Group" width="1440" height="160" />
    </footer>
  );
}

export default function EightBitLayout() {
  const { settings } = useSite();
  const { pathname } = useLocation();
  const [day, toggleTheme] = useTheme();
  useEightBitMotion(pathname);
  const [splash, setSplash] = useState(() => shouldPlayIntro8(pathname));

  // Browser tab shows the page: "Team · AWS SBG SZABIST". The homepage keeps the site title.
  useEffect(() => {
    if (pathname.startsWith('/user/') || pathname.startsWith('/ticket/')) return; // these pages set their own title (a name)
    const site = settings.seo?.metaTitle || settings.general?.websiteName || 'AWS SBG SZABIST';
    const names = { '/events': 'Events', '/team': 'Team', '/sponsors': 'Sponsors', '/contact': 'Contact', '/apply': 'Join the core team' };
    const page = names[pathname] || (pathname.startsWith('/events/') ? 'Event' : pathname.startsWith('/verify') ? 'Check a certificate' : pathname === '/' ? null : 'Page not found');
    document.title = page ? `${page} · ${site}` : site;
  }, [pathname, settings]);

  useLayoutEffect(() => {
    document.body.classList.add('eb-body');
    return () => document.body.classList.remove('eb-body');
  }, []);

  useEffect(() => { // gentle smooth scrolling, off for people who ask for less motion
    if (still()) return undefined;
    const lenis = new Lenis({ lerp: 0.12, smoothWheel: true });
    window.__mlsaLenis = lenis;
    let raf = requestAnimationFrame(function loop(t) { lenis.raf(t); raf = requestAnimationFrame(loop); });
    return () => { cancelAnimationFrame(raf); if (window.__mlsaLenis === lenis) delete window.__mlsaLenis; lenis.destroy(); };
  }, []);
  useEffect(() => { window.__mlsaLenis?.scrollTo(0, { immediate: true }); window.scrollTo(0, 0); }, [pathname]);

  // In-page links (#something) glide to the spot without putting the anchor in the address
  useEffect(() => {
    const onClick = (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = e.target.closest?.('a[href^="#"]');
      const target = link && document.getElementById(decodeURIComponent(link.getAttribute('href').slice(1)));
      if (!target) return;
      e.preventDefault();
      if (target.id === 'main') { target.focus({ preventScroll: true }); return; }
      scrollToElement(target, { offset: headerHeight() + 16 });
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  const inner = tabFor(pathname) === -1 || /^\/(events|user)\/./.test(pathname);
  return (
    <div className="eb-site">
      {splash && <Intro8 onDone={() => setSplash(false)} />}
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:bg-white focus:px-3 focus:py-2 focus:text-black">Skip to content</a>
      {/* one sky behind every page: stars twinkle and clouds drift while the content scrolls over it */}
      <div className="eb-site-sky" aria-hidden="true"><Sky seed={5} stars={48} spread={96} clouds={[[14, 1.1, 90, -20], [46, 0.9, 110, -60], [78, 1, 100, -40]]} /></div>
      <Header pathname={pathname} day={day} onToggle={toggleTheme} />
      <main id="main" tabIndex={-1} className="outline-none">
        {/* a fresh wrapper per page, so each page glides in when you switch tabs */}
        <div key={pathname} className="eb-page">
          {inner ? <div className={`eb-inner immersive ${day ? 'theme-day' : 'theme-night'}`}><Outlet /></div> : <Outlet />}
        </div>
      </main>
      <Footer />
    </div>
  );
}

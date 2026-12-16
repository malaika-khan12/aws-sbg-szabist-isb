import { setBrowserChrome } from '../lib/chrome.js';
import { Suspense, lazy, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import Lenis from 'lenis';
import { motion, useReducedMotion } from 'framer-motion';
import { Aurora, ScrollProgress } from './fx.jsx';
import Intro, { shouldPlayIntro } from './Intro.jsx';
import { useSite } from '../lib/site.jsx';
import { headerHeight, scrollToElement } from '../lib/scroll.js';
import { Logo, Socials, WhatsAppJoinButton } from './shared.jsx';
import { useFx } from '../three/quality.jsx';
import { useTheme } from '../three/theme.jsx';
import ThemeToggle from './ThemeToggle.jsx';
import { store } from '../three/store.js';

const Experience = lazy(() => import('../three/Experience.jsx'));

const LINKS =[['/', 'Home', true], ['/events', 'Events'], ['/team', 'Team'], ['/sponsors', 'Sponsors'], ['/contact', 'Contact']];

function MainNav({ pathname }) {
  const navRef = useRef(null);
  const indicatorRef = useRef(null);
  const lastTransform = useRef('');

  useLayoutEffect(() => {
    const nav = navRef.current;
    const indicator = indicatorRef.current;
    const active = nav.querySelector('[aria-current="page"]');
    if (!active) {
      indicator.dataset.positioned = 'false';
      return undefined;
    }

    const position = (slide) => {
      const bounds = active.getBoundingClientRect();
      if (!bounds.width) {
        indicator.dataset.positioned = 'false';
        return;
      }

      const x = bounds.left - nav.getBoundingClientRect().left;
      const transform = `translate3d(${x}px, 0, 0) scaleX(${bounds.width / 100})`;
      const positioned = indicator.dataset.positioned === 'true';
      if (positioned && lastTransform.current === transform) return;

      indicator.dataset.slide = String(slide && positioned);
      indicator.style.transform = transform;
      indicator.dataset.positioned = 'true';
      lastTransform.current = transform;
    };

    position(true);
    const observer = new ResizeObserver(() => position(false));
    observer.observe(nav);
    nav.querySelectorAll('a').forEach((link) => observer.observe(link));
    return () => observer.disconnect();
  }, [pathname]);

  return (
    <nav ref={navRef} className="relative hidden items-center gap-1 lg:flex" aria-label="Main">
      <span ref={indicatorRef} aria-hidden="true" className="main-nav-indicator hdr-bar" />
      {LINKS.map(([to, label, end]) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => `hdr-link relative px-3 py-2 text-sm font-semibold ${isActive ? 'hdr-link-on' : ''}`}>
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

function SiteHeader() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => { setOpen(false); }, [pathname]);
  // see-through over the hero; a quiet backing appears once the page scrolls
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <header className="site-header hdr sticky top-0 z-40" data-scrolled={scrolled || open}>
      {/* Instagram's icon is drawn with its own colour gradient (top bar on phones, hero on larger screens). Kept outside
          any hidden block so every screen size can use it. */}
      <svg width="0" height="0" className="absolute" aria-hidden="true"><defs><linearGradient id="ig-brand" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stopColor="#FEDA75" /><stop offset="30%" stopColor="#FA7E1E" /><stop offset="55%" stopColor="#D62976" /><stop offset="80%" stopColor="#962FBF" /><stop offset="100%" stopColor="#4F5BD5" /></linearGradient></defs></svg>
      {/* A little wider than the page content, so the logo and title sit closer to the left edge on wide screens */}
      <div className="container-x flex h-16 max-w-7xl items-center justify-between gap-4">
        <Logo glow /> {/* the beam runs around the badge on every page */}
        <MainNav pathname={pathname} />
        <div className="flex items-center gap-3">
          <span className="hdr-rule hidden h-5 w-px lg:block" aria-hidden />
          {/* Phones: the social icons sit in the bar, and the day/night switch moves into the menu */}
          <div className="hdr-socials sm:hidden">
            <Socials className="hdr-social grid h-9 w-9 place-items-center rounded-full" />
          </div>
          <div className="hidden sm:block"><ThemeToggle /></div>
          <WhatsAppJoinButton className="hdr-cta hidden sm:inline-flex">Join community</WhatsAppJoinButton>
          <button className="rounded-md p-2 lg:hidden" onClick={() => setOpen((o) => !o)} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="mobile-menu">
            <span className="mnav-icon relative block h-5 w-5" data-open={open}>
              <Menu className="mnav-icon-menu absolute inset-0 h-5 w-5" />
              <X className="mnav-icon-x absolute inset-0 h-5 w-5" />
            </span>
          </button>
        </div>
      </div>
      {/* Phones: the team bar docks here while the team sections are on screen, so it rides with the header instead of pinning on its own (which shakes on iPhone) */}
      <div id="header-slot" className="lg:hidden" />
      <div className="mnav-scrim absolute inset-x-0 top-full h-[100dvh] bg-black/40 lg:hidden" data-open={open} aria-hidden="true" onClick={() => setOpen(false)} />
      <nav id="mobile-menu" aria-label="Mobile" data-open={open} className="mnav absolute inset-x-0 top-full border-b border-slate-200 bg-paper px-4 py-3 lg:hidden">
        {LINKS.map(([to, l, end], i) => (
          <NavLink key={to} to={to} end={end} style={{ '--i': i }} className={({ isActive }) => `mnav-item hdr-mlink flex items-center gap-3 rounded-lg px-3 py-3 font-semibold ${isActive ? 'hdr-link-on' : ''}`}><span className="hdr-sq" aria-hidden />{l}</NavLink>
        ))}
        <div className="mnav-item mt-1 flex items-center justify-between rounded-lg px-3 py-2.5 sm:hidden" style={{ '--i': LINKS.length }}>
          <span className="hdr-mlink font-semibold">Appearance</span><ThemeToggle />
        </div>
        <div className="mnav-item" style={{ '--i': LINKS.length + 1 }}><WhatsAppJoinButton className="hdr-cta mt-3 flex w-full">Join community</WhatsAppJoinButton></div>
      </nav>
    </header>
  );
}

export default function PublicLayout() {
  const { settings } = useSite();
  const { pathname } = useLocation();
  const reduce = useReducedMotion();
  // No opening scene on member or ticket pages: people arrive from a QR code and should see the page at once
  const [splash, setSplash] = useState(() => !pathname.startsWith('/user/') && !pathname.startsWith('/ticket/') && shouldPlayIntro());
  const { fx } = useFx();
  const { theme } = useTheme();

  // Browser tab shows the page: "Team · AWS SBG SZABIST". The homepage keeps the site title.
  useEffect(() => {
    if (pathname.startsWith('/user/') || pathname.startsWith('/ticket/')) return; // these pages set their own title (a name)
    const site = settings.seo?.metaTitle || settings.general?.websiteName || 'AWS SBG SZABIST';
    const names = { '/events': 'Events', '/team': 'Team', '/sponsors': 'Sponsors', '/contact': 'Contact', '/apply': 'Join the core team' };
    const page = names[pathname] || (pathname.startsWith('/events/') ? 'Event' : pathname.startsWith('/verify') ? 'Check a certificate' : pathname === '/' ? null : 'Page not found');
    document.title = page ? `${page} · ${site}` : site;
  }, [pathname, settings]);
  const introOpen = () => { store.readyAt = performance.now() / 1000; };
  useEffect(() => { if (!splash && !store.readyAt) store.readyAt = performance.now() / 1000; }, [splash]);
  useLayoutEffect(() => {
    const b = document.body;
    b.classList.add('immersive-bg', `theme-${theme}`); b.classList.remove(theme === 'day' ? 'theme-night' : 'theme-day');
    setBrowserChrome(theme === 'day' ? '#EAF3FD' : '#0E0524');
    return () => b.classList.remove('immersive-bg', 'theme-day', 'theme-night');
  }, [theme]);
  useEffect(() => { // inertial smooth scrolling
    if (fx === 'off' || splash) return undefined; // no scrolling under the opening scene
    const lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
    window.__mlsaLenis = lenis; // lets in-page links glide with the same smooth scroller
    let raf = requestAnimationFrame(function loop(t) { lenis.raf(t); raf = requestAnimationFrame(loop); });
    return () => { cancelAnimationFrame(raf); if (window.__mlsaLenis === lenis) delete window.__mlsaLenis; lenis.destroy(); };
  }, [fx, splash]);
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  // Section links (#events, #team...) scroll within the page without adding the anchor to the address,
  // so a reload or a shared link still opens at the top.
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
  }, [reduce]);
  const g = settings.general || {};
  const f = settings.homepage?.footer || {};
  const footerUniversity = (g.universityName?.trim() || 'SZABIST').replace(/^SZABIST$/i, 'SZABIST Islamabad');
  const footerLinks = (f.links || []).filter(({ text, url }) => text?.trim() && url?.trim());
  const footerEmail = g.contactEmail?.trim();
  const hasMoreLinks = footerLinks.length > 0 || Boolean(footerEmail);

  return (
    <div className={`immersive theme-${theme} relative z-10 flex min-h-screen flex-col`} data-fx={fx}>
      {splash && <Intro onOpen={introOpen} onDone={() => setSplash(false)} />}
      {fx === 'off' ? <Aurora /> : <Suspense fallback={null}><Experience /></Suspense>}
      <ScrollProgress />
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">Skip to content</a>
      <SiteHeader />

      <main id="main" tabIndex={-1} className="relative z-[1] flex-1 outline-none"><motion.div key={pathname} initial={reduce ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}><Outlet /></motion.div></main>

      <footer className="relative z-[1] bg-ink text-slate-300">
        <div className={`container-x grid gap-8 py-12 ${hasMoreLinks ? 'md:grid-cols-[1.4fr_1fr_1fr]' : 'md:grid-cols-[1.4fr_1fr]'}`}>
          <div className="space-y-3">
            <Logo light />
            <p className="max-w-sm text-sm">{f.text || `${g.chapterName || 'AWS Student Builder Group'} at ${footerUniversity}.`}</p>
            <Socials />
          </div>
          <div>
            <p className="mb-3 font-display font-semibold text-white">Explore</p>
            <ul className="space-y-2 text-sm">
              {LINKS.slice(1).map(([to, label]) => (
                <li key={to}>
                  {pathname === '/'
                    ? <a className="hover:text-white" href={`#${to.slice(1)}`}>{label}</a>
                    : <Link className="hover:text-white" to={to}>{label}</Link>}
                </li>
              ))}
              <li><Link className="hover:text-white" to="/apply">Join the core team</Link></li>
              <li><Link className="hover:text-white" to="/verify">Check a certificate</Link></li>
            </ul>
          </div>
          {hasMoreLinks && (
            <div>
              <p className="mb-3 font-display font-semibold text-white">More</p>
              <ul className="space-y-2 text-sm">
                {footerLinks.map((link) => {
                  const url = link.url.trim();
                  return <li key={link._id || `${link.text}-${url}`}><a className="hover:text-white" href={url} target={url.startsWith('http') ? '_blank' : undefined} rel="noreferrer">{link.text}</a></li>;
                })}
                {footerEmail && <li><a className="hover:text-white" href={`mailto:${footerEmail}`}>{footerEmail}</a></li>}
              </ul>
            </div>
          )}
        </div>
        <div className="border-t border-white/10 py-4 text-center text-xs text-slate-500">© {new Date().getFullYear()} {g.chapterName || 'AWS SBG SZABIST'}. Not an official AWS website. AWS and the AWS logo are trademarks of Amazon.com, Inc.</div>
      </footer>
    </div>
  );
}

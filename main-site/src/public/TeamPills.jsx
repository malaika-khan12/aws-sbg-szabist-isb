import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { headerHeight, scrollToElement } from '../lib/scroll.js';

export const teamSectionId = (category) => `team-${category}`;
// Pills use short names so they fit on one line; the section headings keep the full ones.
const PILL_NAMES = { 'Vice President & Executive': 'VP & Executive', 'Graphic Design & Content': 'Design & Content' };
const shortLabel = (label) => PILL_NAMES[label] || label.replace(/\s+team$/i, '');

/**
 * A pinned row of team pills. Tapping one glides the page to that team; while the visitor scrolls,
 * the highlight slides to whichever team they're reading.
 */
export default function TeamPills({ groups, inHeader = false }) {
  const reduce = useReducedMotion();
  const pillId = useId();
  const barRef = useRef(null);
  const railRef = useRef(null);
  const steering = useRef(false); // true from a tap until the visitor scrolls on their own
  const [active, setActive] = useState(groups[0]?.category);
  // Phones: the bar sits in the page like any other block. Once it scrolls under the header, a copy docks just
  // below the header (inside it, so it rides with the header instead of pinning on its own, which shakes on
  // iPhone), and only while the team sections are on screen. Leaving them, on any page, hides it again.
  const [slot, setSlot] = useState(null);
  // inHeader (the Team page): on phones the bar is part of the header the whole time, nothing in the page.
  const [docked, setDocked] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)');
    // Only phones move the bar into the header; on wider screens the in-page bar must stay visible
    const pick = () => { setSlot(mq.matches ? document.getElementById('header-slot') : null); setDocked(inHeader && mq.matches); };
    pick(); mq.addEventListener('change', pick);
    return () => mq.removeEventListener('change', pick);
  }, [inHeader]);
  const dockRailRef = useRef(null);

  // With the bar inside the header, the header's height already includes it
  const offset = useCallback(() => headerHeight() + (slot && inHeader ? 0 : barRef.current?.getBoundingClientRect().height || 0) + 16, [slot, inHeader]);

  // Follow the scroll position (skipped while a tap is steering the page, so the highlight
  // doesn't flicker through every team on the way).
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      if (slot && !inHeader && barRef.current) {
        const headerBottom = document.querySelector('header.sticky')?.getBoundingClientRect().bottom ?? headerHeight();
        const bar = barRef.current.getBoundingClientRect();
        const last = groups[groups.length - 1];
        const lastEl = last && document.getElementById(teamSectionId(last.category));
        const dock = bar.top <= headerBottom + 8 && !!lastEl && lastEl.getBoundingClientRect().bottom > headerBottom + bar.height + 24;
        setDocked((prev) => (prev === dock ? prev : dock));
      }
      if (steering.current) return;
      const line = offset() + 8;
      let current = groups[0]?.category;
      for (const g of groups) {
        const el = document.getElementById(teamSectionId(g.category));
        if (el && el.getBoundingClientRect().top <= line) current = g.category;
      }
      // At the very bottom the last team can't scroll up to the line, so count it as reached
      // once its heading is on screen.
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      const last = groups[groups.length - 1];
      const lastEl = last && document.getElementById(teamSectionId(last.category));
      if (atBottom && lastEl && lastEl.getBoundingClientRect().top < window.innerHeight * 0.75) current = last.category;
      setActive((prev) => (prev === current ? prev : current));
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    // The visitor taking over (wheel, touch, keys) hands the highlight back to the scroll position.
    const release = () => { if (steering.current) { steering.current = false; onScroll(); } };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    ['wheel', 'touchstart', 'keydown'].forEach((e) => window.addEventListener(e, release, { passive: true }));
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll);
      ['wheel', 'touchstart', 'keydown'].forEach((e) => window.removeEventListener(e, release));
    };
  }, [groups, offset, slot, inHeader]);

  // Keep the active pill in view inside the row on narrow screens.
  useEffect(() => {
    [railRef.current, dockRailRef.current].forEach((rail) => {
      const pill = rail?.querySelector(`[data-team="${active}"]`);
      if (!rail || !pill || rail.scrollWidth <= rail.clientWidth) return;
      const left = pill.offsetLeft - (rail.clientWidth - pill.offsetWidth) / 2;
      rail.scrollTo({ left: Math.max(0, left), behavior: reduce ? 'auto' : 'smooth' });
    });
  }, [active, reduce, docked]);

  const go = (category) => {
    const el = document.getElementById(teamSectionId(category));
    if (!el) return;
    setActive(category);
    steering.current = true;
    scrollToElement(el, { offset: offset() });
  };

  if (groups.length < 2) return null;
  const rail = (ref, id) => (
    <div ref={ref} className="team-pills-rail">
      {groups.map((g) => {
        const on = g.category === active;
        return (
          <button key={g.category} type="button" data-team={g.category} onClick={() => go(g.category)}
            aria-current={on ? 'true' : undefined}
            className={`team-pill relative shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold lg:px-2.5 ${on ? 'text-white' : 'text-ink-500 hover:text-ink'}`}>
            {on && (
              <motion.span layoutId={id} aria-hidden="true" className="absolute inset-0 rounded-full bg-azure"
                transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 520, damping: 42, mass: 0.8 }} />
            )}
            <span className="relative whitespace-nowrap">{shortLabel(g.label)}<span className="team-pill-count">{g.members.length}</span></span>
          </button>
        );
      })}
    </div>
  );
  return (
    <>
      {!(slot && inHeader) && (
        // While the copy is docked, the in-page bar keeps its space but is hidden, so the two never show at once
        <nav ref={barRef} aria-label="Jump to a team" aria-hidden={docked || undefined} style={docked ? { visibility: 'hidden' } : undefined}
          className={slot ? 'team-pills -mx-1 mb-5' : 'team-pills sticky top-16 z-20 -mx-1 mb-5'}>
          {rail(railRef, `team-pill-${pillId}`)}
        </nav>
      )}
      {slot && createPortal(
        <div className={inHeader ? 'team-dock team-dock--fixed' : 'team-dock'} data-on={docked} aria-hidden={!docked} {...(!docked && { inert: '' })}>
          <nav aria-label="Jump to a team" className="team-pills team-pills--header">{rail(dockRailRef, `team-pill-dock-${pillId}`)}</nav>
        </div>,
        slot,
      )}
    </>
  );
}

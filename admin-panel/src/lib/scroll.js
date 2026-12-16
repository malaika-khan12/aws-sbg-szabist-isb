// Smoothly scrolls the page to an element. Uses the site's Lenis smooth scroller when it's running
// (so the glide matches normal scrolling), otherwise the browser's own smooth scroll.
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const prefersReducedMotion = () => {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
};

export function scrollToElement(el, { offset = 0, onDone } = {}) {
  if (!el) return;
  const target = Math.max(0, el.getBoundingClientRect().top + window.scrollY - offset);
  const distance = Math.abs(target - window.scrollY);
  if (prefersReducedMotion() || distance < 2) {
    window.scrollTo(0, target);
    onDone?.();
    return;
  }
  // Longer trips take a little longer, within limits, so short hops stay snappy.
  const duration = Math.min(1.3, 0.55 + distance / 3200);
  const lenis = window.__mlsaLenis;
  if (lenis) {
    lenis.scrollTo(target, { duration, easing: easeInOutCubic, lock: true, force: true, onComplete: () => onDone?.() });
    return;
  }
  window.scrollTo({ top: target, behavior: 'smooth' });
  let last = -1; let still = 0;
  const watch = () => {
    const y = Math.round(window.scrollY);
    still = y === last ? still + 1 : 0; last = y;
    if (still > 3 || Math.abs(y - target) < 2) onDone?.(); else requestAnimationFrame(watch);
  };
  requestAnimationFrame(watch);
}

/** Height of the sticky site header, for scroll offsets. */
export const headerHeight = () => document.querySelector('header.sticky')?.getBoundingClientRect().height || 64;

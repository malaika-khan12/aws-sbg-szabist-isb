import { useEffect, useRef, useState } from 'react';

/**
 * A team's member cards. On phones it's a sideways-swipe row (cards snap into place and the next one peeks in),
 * with a slim bar underneath showing where you are. From tablet width up it's the normal grid (styles in index.css).
 */
export default function TeamRow({ children, count }) {
  const rowRef = useRef(null);
  const thumbRef = useRef(null);
  const [scrollable, setScrollable] = useState(false);

  useEffect(() => {
    const row = rowRef.current;
    const thumb = thumbRef.current;
    if (!row) return undefined;
    let frame = 0;
    const update = () => {
      frame = 0;
      const overflow = row.scrollWidth - row.clientWidth;
      setScrollable((v) => (v === overflow > 4 ? v : overflow > 4));
      if (!thumb || overflow <= 4) return;
      const visible = row.clientWidth / row.scrollWidth;
      const progress = row.scrollLeft / overflow;
      // transform only, so the bar follows the swipe without layout work
      thumb.style.transform = `translateX(${progress * (1 - visible) * 100 / visible}%) scaleX(1)`;
      const width = `${visible * 100}%`;
      if (thumb.style.width !== width) thumb.style.width = width;
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    row.addEventListener('scroll', onScroll, { passive: true });
    const ro = new ResizeObserver(onScroll);
    ro.observe(row);
    return () => { cancelAnimationFrame(frame); row.removeEventListener('scroll', onScroll); ro.disconnect(); };
  }, [count]);

  return (
    <>
      <div ref={rowRef} className="team-row grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3" role="list">
        {children}
      </div>
      <div className="team-row-track sm:hidden" aria-hidden="true" style={{ visibility: scrollable ? 'visible' : 'hidden' }}>
        <span ref={thumbRef} className="team-row-thumb" />
      </div>
    </>
  );
}

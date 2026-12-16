import { useEffect, useRef, useState } from 'react';
import { animate, motion, useInView, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion';
import { cx } from '../lib/format.js';

const EASE = [0.22, 1, 0.36, 1];
const COLORS = ['#5B21B6', '#7C3AED', '#8B5CF6', '#FF9900'];

/* ---------- scroll reveal ---------- */

/* ---------- scroll reveal: content always remains visible ---------- */
export function Reveal({
  children,
  delay = 0,
  y = 28,
  className
}) {
  const reduce = useReducedMotion();

  // Reduced motion: render content immediately without animation
  if (reduce) {
    return (
      <div className={cx('relative ', className)}>
        {children}
      </div>
    );
  }

  return (
    <motion.div
      className={cx('relative ', className)}

      // IMPORTANT: Never hide content on initial render
      initial={false}

      // Animate only when entering the viewport
      whileInView={{
        opacity: 1,
        y: 0
      }}

      viewport={{
        once: true,
        amount: 0.05
      }}

      transition={{
        duration: 0.65,
        delay,
        ease: EASE
      }}
    >
      {children}
    </motion.div>
  );
}

/* ---------- 3D tilt card with moving glare ---------- */
const GLARE_RADIUS = 128;

export function Tilt({ children, className, max = 9, glare = true }) {
  const reduce = useReducedMotion();
  const glareRef = useRef(null);
  const x = useMotionValue(0.5);
  const y = useMotionValue(0.5);
  const sx = useSpring(x, { stiffness: 220, damping: 22 });
  const sy = useSpring(y, { stiffness: 220, damping: 22 });
  const rotateY = useTransform(sx, [0, 1], [-max, max]);
  const rotateX = useTransform(sy, [0, 1], [max, -max]);
  const [hover, setHover] = useState(false);
  // Its own GPU layer only while tilting (and while it springs back), not for every card all the time
  const [lifted, setLifted] = useState(false);
  const settle = useRef(0);
  useEffect(() => () => clearTimeout(settle.current), []);
  if (reduce) return <div className={cx('relative ', className)}>{children}</div>;

  const move = (e) => {
    if (e.pointerType === 'touch') return;
    const card = e.currentTarget;
    const bounds = card.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const cursorX = (e.clientX - bounds.left) / bounds.width;
    const cursorY = (e.clientY - bounds.top) / bounds.height;
    x.set(cursorX);
    y.set(cursorY);

    if (glareRef.current) {
      const width = card.clientWidth;
      const height = card.clientHeight;
      const left = cursorX * width;
      const top = cursorY * height;
      // Match the previous gradient's falloff without repainting its center on every move.
      const radius = 0.55 * Math.hypot(Math.max(left, width - left), Math.max(top, height - top));
      glareRef.current.style.transform = `translate3d(${left - GLARE_RADIUS}px, ${top - GLARE_RADIUS}px, 0) scale(${radius / GLARE_RADIUS})`;
    }
  };

  const enter = (e) => {
    if (e.pointerType === 'touch') return;
    move(e);
    clearTimeout(settle.current); setLifted(true);
    setHover(true);
  };

  const leave = () => {
    x.set(0.5);
    y.set(0.5);
    setHover(false);
    clearTimeout(settle.current); settle.current = setTimeout(() => setLifted(false), 600);
  };

  return (
    <motion.div className={cx('relative', lifted && 'will-change-transform', className)} style={{ rotateX, rotateY, transformPerspective: 900 }}
      onPointerMove={move} onPointerEnter={enter} onPointerLeave={leave} onPointerCancel={leave}>
      {children}
      {glare && (
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] mix-blend-soft-light transition-opacity"
          style={{ opacity: hover && glare ? 1 : 0, transitionDuration: hover ? '75ms' : '160ms' }}>
          <div ref={glareRef} className="absolute left-0 top-0" style={{
            width: GLARE_RADIUS * 2,
            height: GLARE_RADIUS * 2,
            background: 'radial-gradient(circle closest-side, rgba(255,255,255,.45), transparent)',
          }} />
        </div>
      )}
    </motion.div>
  );
}

/* ---------- headline: words slide up one by one ---------- */
export function SplitWords({ text, className, delay = 0, as: Tag = 'span' }) {
  const reduce = useReducedMotion();
  const words = String(text).split(' ');
  // Each word rises out of a mask. The mask only cuts along the bottom (where the word comes from), and it is
  // removed once the words land: a mask around the whole word would also cut the glow behind the letters into
  // visible boxes.
  const [landed, setLanded] = useState(false);
  if (reduce) return <Tag className={cx('relative ', className)}>{text}</Tag>;
  return (
    <Tag className={cx('relative ', className)} aria-label={text}>
      {words.map((w, i) => (
        <span key={i} className="inline-block pb-[0.12em] align-bottom" style={landed ? undefined : { clipPath: 'inset(-1em -1em 0 -1em)' }} aria-hidden="true">
          <motion.span className="inline-block" initial={{ y: '115%' }} animate={{ y: 0 }} transition={{ duration: 0.75, delay: delay + i * 0.05, ease: EASE }}
            onAnimationComplete={i === words.length - 1 ? () => setLanded(true) : undefined}>{w}&nbsp;</motion.span>
        </span>
      ))}
    </Tag>
  );
}

/* ---------- numbers count up when scrolled into view ---------- */
export function CountUp({ value, className }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-40px' });
  const reduce = useReducedMotion();
  const m = String(value).match(/^(\D*?)(\d[\d,.]*)(.*)$/);
  const [text, setText] = useState(m && !reduce ? `${m[1]}0${m[3]}` : String(value));
  useEffect(() => {
    if (!m || reduce || !inView) return undefined;
    const target = parseFloat(m[2].replace(/,/g, ''));
    const comma = m[2].includes(',');
    const dec = (m[2].split('.')[1] || '').length;
    const c = animate(0, target, {
      duration: 1.6, ease: 'easeOut',
      onUpdate: (v) => { const n = dec ? v.toFixed(dec) : Math.round(v); setText(`${m[1]}${comma ? Number(n).toLocaleString('en-US') : n}${m[3]}`); },
    });
    return () => c.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView]);
  return <span ref={ref} className={cx('relative ', className)}>{text}</span>;
}

/* ---------- thin brand-coloured scroll progress bar ---------- */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 25 });
  return <motion.div aria-hidden style={{ scaleX }} className="fixed left-0 right-0 top-0 z-[60] h-0.5 origin-left bg-gradient-to-r from-[#5B21B6] via-[#FF9900] to-[#8B5CF6]" />;
}

/* ---------- slow drifting colour blobs behind the whole site ---------- */
export const Aurora = () => (
  <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
    <div className="absolute -left-40 top-20 h-[30rem] w-[30rem] rounded-full bg-[#8B5CF6]/20 blur-3xl animate-[blob_24s_ease-in-out_infinite]" />
    <div className="absolute right-[-10rem] top-[40%] h-[28rem] w-[28rem] rounded-full bg-[#FF9900]/20 blur-3xl animate-[blob_30s_ease-in-out_infinite_reverse]" />
    <div className="absolute bottom-[-8rem] left-[30%] h-[26rem] w-[26rem] rounded-full bg-[#7C3AED]/15 blur-3xl animate-[blob_27s_ease-in-out_infinite]" />
  </div>
);

/* ---------- infinite logo strip ---------- */
export function Marquee({ children, className }) {
  const reduce = useReducedMotion();
  return (
    <div className={cx('overflow-hidden', className)} style={{ WebkitMaskImage: 'linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent)', maskImage: 'linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent)' }}>
      <div className={cx('flex w-max', !reduce && 'animate-marquee')}>{children}{!reduce && children}</div>
    </div>
  );
}

/* ---------- first-visit splash: squares assemble into the AWS SBG mark, then the curtain lifts ---------- */
const OFFS = [[-150, -150], [150, -150], [-150, 150], [150, 150]];
export function Splash({ ready, onDone }) {
  const [minDone, setMin] = useState(false);
  useEffect(() => {
    const a = setTimeout(() => setMin(true), 1700);
    const b = setTimeout(onDone, 4200); // never block the site for long
    document.body.style.overflow = 'hidden';
    return () => { clearTimeout(a); clearTimeout(b); document.body.style.overflow = ''; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (minDone && ready) onDone(); }, [minDone, ready]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <motion.div className="fixed inset-0 z-[100] grid place-items-center bg-[#0E0524] grid-bg" initial={{ y: 0 }} exit={{ y: '-100%' }} transition={{ duration: 0.85, ease: [0.76, 0, 0.24, 1] }} role="status" aria-label="Loading">
      <div className="flex flex-col items-center gap-6">
        <div className="grid grid-cols-2 gap-1.5">
          {COLORS.map((c, i) => (
            <motion.i key={c} className="block h-14 w-14" style={{ background: c }}
              initial={{ x: OFFS[i][0], y: OFFS[i][1], opacity: 0, rotate: i % 2 ? 120 : -120, scale: 0.2 }} animate={{ x: 0, y: 0, opacity: 1, rotate: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 110, damping: 13, delay: 0.1 + i * 0.12 }} />
          ))}
        </div>
        <motion.p className="font-display text-2xl font-extrabold tracking-tight text-white" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9, duration: 0.5 }}>AWS SBG SZABIST</motion.p>
        <div className="h-0.5 w-40 overflow-hidden rounded bg-white/10"><motion.div className="h-full bg-signal" initial={{ x: '-100%' }} animate={{ x: '0%' }} transition={{ duration: 1.6, ease: 'easeInOut' }} /></div>
      </div>
    </motion.div>
  );
}

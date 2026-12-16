import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { img } from '../lib/format.js';

const PREVIEW = 5; // one large photo and four small ones; the rest open in the viewer

const tile = 'group relative block h-full w-full overflow-hidden rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azure';
const photo = 'h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]';

/**
 * An event's photos. Five or fewer show as a plain grid. More than five show as a short mosaic (one large photo and
 * four small ones), and the last tile says how many more there are, so the page stays the same height however many
 * photos an event has. The first five photos in the admin gallery are the preview.
 * Tapping any photo opens it full screen: swipe, use the arrows (← → on a keyboard) or the thumbnails to move between
 * photos, and tap outside, the ×, or press Esc to close. The page behind doesn't scroll while it's open.
 */
export default function Gallery({ images, title }) {
  const [open, setOpen] = useState(-1);
  const n = images.length;
  const more = n - PREVIEW;
  return (
    <>
      {n <= PREVIEW ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {images.map((g, i) => (
            <button key={g.publicId || g.url} type="button" onClick={() => setOpen(i)} aria-label={`Open photo ${i + 1} of ${n}`} className={tile}>
              <img src={img(g.url, 500)} alt="" loading="lazy" className={`aspect-square ${photo}`} />
            </button>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
          {images.slice(0, PREVIEW).map((g, i) => {
            const first = i === 0; const last = i === PREVIEW - 1;
            return (
              <button key={g.publicId || g.url} type="button" onClick={() => setOpen(i)}
                aria-label={last ? `Open photo ${i + 1} of ${n}, ${more} more after it` : `Open photo ${i + 1} of ${n}`}
                className={`${tile} ${first ? 'col-span-2 sm:row-span-2' : ''}`}>
                <img src={img(g.url, first ? 1000 : 500)} alt="" loading="lazy" className={`${first ? 'aspect-[4/3] sm:aspect-auto' : 'aspect-square'} ${photo}`} />
                {last && (
                  <span aria-hidden className="absolute inset-0 grid place-content-center bg-[rgba(3,7,18,.62)] text-center text-white transition-colors group-hover:bg-[rgba(3,7,18,.5)]">
                    <span className="font-display text-2xl font-bold tabular-nums sm:text-3xl">+{more}</span>
                    <span className="text-xs font-semibold text-white/80 sm:text-sm">View all {n}</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
      <AnimatePresence>{open >= 0 && <Viewer images={images} start={open} title={title} onClose={() => setOpen(-1)} />}</AnimatePresence>
    </>
  );
}

function Viewer({ images, start, title, onClose }) {
  const [i, setI] = useState(start);
  const [dir, setDir] = useState(0);
  const reduce = useReducedMotion();
  const closeRef = useRef(null);
  const n = images.length;
  const go = useCallback((d) => { setDir(d); setI((x) => (x + d + n) % n); }, [n]);
  const jump = (j) => { if (j !== i) { setDir(j > i ? 1 : -1); setI(j); } };
  const strip = useRef(null);

  // Keep the current photo's thumbnail in view in the strip
  useEffect(() => {
    strip.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: reduce ? 'auto' : 'smooth' });
  }, [i, reduce]);

  useEffect(() => {
    const prevFocus = document.activeElement;
    closeRef.current?.focus();
    const key = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
    };
    document.addEventListener('keydown', key);
    const html = document.documentElement; const prev = html.style.overflow; html.style.overflow = 'hidden';
    window.__mlsaLenis?.stop?.();
    return () => { document.removeEventListener('keydown', key); html.style.overflow = prev; window.__mlsaLenis?.start?.(); prevFocus?.focus?.(); };
  }, [go, onClose]);

  // Load the next and previous photos ahead so moving between them is instant
  useEffect(() => { [1, -1].forEach((d) => { const im = new Image(); im.src = img(images[(i + d + n) % n].url, 1600); }); }, [i, images, n]);

  const g = images[i];
  const slide = reduce ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : { initial: (d) => ({ opacity: 0, x: d * 60 }), animate: { opacity: 1, x: 0 }, exit: (d) => ({ opacity: 0, x: d * -60 }) };

  return createPortal(
    <motion.div role="dialog" aria-modal="true" aria-label={`${title ? `${title}: ` : ''}photo ${i + 1} of ${n}`}
      className="fixed inset-0 z-[100] flex flex-col bg-[rgba(3,7,18,.94)] text-white backdrop-blur-sm"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="flex items-center justify-between px-4 py-3 sm:px-6">
        <p className="text-sm font-semibold tabular-nums text-white/80" aria-live="polite">{i + 1} / {n}</p>
        <button ref={closeRef} type="button" onClick={onClose} aria-label="Close photos" className="grid h-11 w-11 place-items-center rounded-full hover:bg-white/10"><X className="h-6 w-6" /></button>
      </div>
      <div className={`relative flex min-h-0 flex-1 items-center justify-center px-2 sm:px-16 ${n > 1 ? 'pb-3' : 'pb-6'}`} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <AnimatePresence initial={false} custom={dir} mode="popLayout">
          <motion.img key={g.publicId || g.url} src={img(g.url, 1600)} alt={`Photo ${i + 1} of ${n}`} custom={dir} {...slide}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            drag={n > 1 && !reduce ? 'x' : false} dragConstraints={{ left: 0, right: 0 }} dragElastic={0.6}
            onDragEnd={(_, info) => { if (info.offset.x < -60 || info.velocity.x < -400) go(1); else if (info.offset.x > 60 || info.velocity.x > 400) go(-1); }}
            className="max-h-full max-w-full select-none rounded-lg object-contain shadow-2xl" draggable={false} />
        </AnimatePresence>
        {n > 1 && (
          <>
            <button type="button" onClick={() => go(-1)} aria-label="Previous photo" className="absolute left-2 top-1/2 hidden h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 hover:bg-white/20 sm:grid"><ChevronLeft className="h-7 w-7" /></button>
            <button type="button" onClick={() => go(1)} aria-label="Next photo" className="absolute right-2 top-1/2 hidden h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 hover:bg-white/20 sm:grid"><ChevronRight className="h-7 w-7" /></button>
          </>
        )}
      </div>
      {/* Thumbnails: jump straight to any photo instead of swiping through them one by one */}
      {n > 1 && (
        <div ref={strip} className="shrink-0 overflow-x-auto px-4 pb-4 pt-1 [scrollbar-width:none] sm:px-6 [&::-webkit-scrollbar]:hidden" aria-label="All photos">
          {/* Centred when the thumbnails fit; when they don't, the row starts at the left so none are cut off */}
          <div className="mx-auto flex w-max gap-2 p-0.5">
          {images.map((t, j) => (
            <button key={t.publicId || t.url} type="button" onClick={() => jump(j)} aria-label={`Show photo ${j + 1}`} aria-current={j === i}
              className={`relative h-14 w-14 shrink-0 overflow-hidden rounded-md transition-opacity sm:h-16 sm:w-16 ${j === i ? 'opacity-100 ring-2 ring-white ring-offset-2 ring-offset-[rgb(3,7,18)]' : 'opacity-45 hover:opacity-80'}`}>
              <img src={img(t.url, 160)} alt="" loading="lazy" className="h-full w-full object-cover" draggable={false} />
            </button>
          ))}
          </div>
        </div>
      )}
    </motion.div>,
    document.body,
  );
}

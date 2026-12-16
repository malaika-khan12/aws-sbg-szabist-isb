import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, Minus, Plus, RotateCcw, X } from 'lucide-react';
import { Button } from './ui.jsx';

const MAX_ZOOM = 4;
const OUT = 2000; // largest side of the saved square, in pixels (the original's own pixels up to this, never enlarged)

/**
 * Square crop for a photo: drag to move it, zoom with the slider (or the mouse wheel / trackpad).
 * onSave receives the cropped square as a WebP File. No filters, only framing.
 */
export default function PhotoEditor({ src, initial, onClose, onSave }) {
  const [img, setImg] = useState(null); // { el, w, h, objectUrl }
  const [error, setError] = useState('');
  const [zoom, setZoom] = useState(1);
  const [off, setOff] = useState({ x: 0, y: 0 }); // image centre relative to the frame centre, in screen px
  const [saving, setSaving] = useState(false);
  const [size] = useState(() => Math.min(320, (typeof window !== 'undefined' ? window.innerWidth : 400) - 64));
  const drag = useRef(null);

  // Load the picture as a blob so it can be drawn and exported (a cross-site <img> would taint the canvas).
  useEffect(() => {
    let url; let cancelled = false;
    (async () => {
      try {
        const res = await fetch(src, { mode: 'cors' });
        if (!res.ok) throw new Error();
        url = URL.createObjectURL(await res.blob());
        const el = new Image();
        el.src = url;
        await el.decode();
        if (cancelled) return;
        setImg({ el, w: el.naturalWidth, h: el.naturalHeight, url });
        // Reopen at the framing saved last time (stored as fractions of the frame, so the frame's size doesn't matter)
        if (initial?.z) { setZoom(Math.min(MAX_ZOOM, Math.max(1, initial.z))); setOff({ x: (initial.x || 0) * size, y: (initial.y || 0) * size }); }
      } catch {
        if (!cancelled) setError("This photo can't be edited here. Download it, then use Replace to upload it again.");
      }
    })();
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); };
  }, [src]); // eslint-disable-line react-hooks/exhaustive-deps

  // Escape closes only this editor, not the form underneath it.
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); onClose(); } };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const scale = img ? (size / Math.min(img.w, img.h)) * zoom : 1;
  const clamp = useCallback((o, z) => {
    if (!img) return o;
    const k = (size / Math.min(img.w, img.h)) * z;
    const mx = Math.max(0, (img.w * k - size) / 2); const my = Math.max(0, (img.h * k - size) / 2);
    return { x: Math.min(mx, Math.max(-mx, o.x)), y: Math.min(my, Math.max(-my, o.y)) };
  }, [img, size]);

  const setZoomKeep = (z) => {
    const nz = Math.min(MAX_ZOOM, Math.max(1, z));
    setOff((o) => clamp({ x: (o.x * nz) / zoom, y: (o.y * nz) / zoom }, nz));
    setZoom(nz);
  };

  const onPointerDown = (e) => {
    if (!img) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, o: off };
  };
  const onPointerMove = (e) => {
    const d = drag.current; if (!d) return;
    setOff(clamp({ x: d.o.x + e.clientX - d.x, y: d.o.y + e.clientY - d.y }, zoom));
  };
  const onPointerUp = () => { drag.current = null; };
  const onWheel = (e) => { if (img) setZoomKeep(zoom * Math.exp(-e.deltaY * 0.0015)); };

  const save = async () => {
    if (!img) return;
    setSaving(true);
    try {
      const out = Math.max(200, Math.min(OUT, Math.round(Math.min(img.w, img.h) / zoom))); // the crop's real pixels: never enlarged
      const r = out / size;
      const c = document.createElement('canvas'); c.width = out; c.height = out;
      const ctx = c.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      const w = img.w * scale * r; const h = img.h * scale * r;
      ctx.drawImage(img.el, (out - w) / 2 + off.x * r, (out - h) / 2 + off.y * r, w, h);
      const blob = await new Promise((res) => c.toBlob(res, 'image/webp', 0.95)); // high quality, compressed once
      if (!blob) throw new Error('Could not save the photo');
      const file = new File([blob], 'photo.webp', { type: 'image/webp' });
      file.keepAsIs = true; // already sized: the upload helper must not re-compress it
      await onSave(file, { z: Math.round(zoom * 1000) / 1000, x: Math.round((off.x / size) * 1e4) / 1e4, y: Math.round((off.y / size) * 1e4) / 1e4 });
    } catch (err) { setError(err?.message || 'Could not save the photo'); setSaving(false); }
  };

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/60 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && !saving && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Edit photo" className="w-full rounded-t-2xl bg-white shadow-2xl sm:max-w-md sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="font-display text-lg font-bold">Edit photo</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"><X className="h-5 w-5" /></button>
        </div>
        <div className="flex flex-col items-center gap-4 px-5 py-5">
          <div
            className="relative cursor-grab touch-none select-none overflow-hidden rounded-xl bg-slate-900 active:cursor-grabbing"
            style={{ width: size, height: size }}
            onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} onWheel={onWheel}
          >
            {img && (
              <img src={img.url} alt="" draggable={false} className="pointer-events-none absolute left-1/2 top-1/2 max-w-none"
                style={{ width: img.w * scale, height: img.h * scale, transform: `translate(calc(-50% + ${off.x}px), calc(-50% + ${off.y}px))` }} />
            )}
            {!img && !error && <div className="absolute inset-0 grid place-items-center"><Loader2 className="h-6 w-6 animate-spin text-white/70" /></div>}
            {/* Guide: the round crop used on profile pages */}
            {img && <div aria-hidden className="pointer-events-none absolute inset-0 rounded-full" style={{ boxShadow: '0 0 0 1.5px rgba(255,255,255,.75), 0 0 0 999px rgba(0,0,0,.4)' }} />}
          </div>
          {error && <p className="text-center text-sm text-red-600">{error}</p>}
          <div className="flex w-full items-center gap-3" style={{ maxWidth: size }}>
            <button type="button" aria-label="Zoom out" className="rounded-md p-1 text-slate-500 hover:bg-slate-100" onClick={() => setZoomKeep(zoom - 0.25)} disabled={!img}><Minus className="h-4 w-4" /></button>
            <input type="range" aria-label="Zoom" min={1} max={MAX_ZOOM} step={0.01} value={zoom} disabled={!img} onChange={(e) => setZoomKeep(Number(e.target.value))} className="flex-1 accent-azure" />
            <button type="button" aria-label="Zoom in" className="rounded-md p-1 text-slate-500 hover:bg-slate-100" onClick={() => setZoomKeep(zoom + 0.25)} disabled={!img}><Plus className="h-4 w-4" /></button>
          </div>
          <p className="text-xs text-slate-500">Drag the photo to move it. Everything inside the square is kept.</p>
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-slate-200 px-5 py-3">
          <Button type="button" variant="ghost" size="sm" onClick={() => { setZoom(1); setOff({ x: 0, y: 0 }); }} disabled={!img || saving}><RotateCcw className="h-3.5 w-3.5" />Reset</Button>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
            <Button type="button" onClick={save} loading={saving} disabled={!img}>Save photo</Button>
          </div>
        </div>
      </div>
    </div>,
    document.querySelector('.admin-shell') || document.body, // inside the admin shell, so its dark theme applies
  );
}

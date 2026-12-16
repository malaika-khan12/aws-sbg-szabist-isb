import { useCallback, useEffect, useRef, useState } from 'react';
import { img } from '../lib/format.js';
import { CARD_SITE } from './site.js';

/* Card drawing code loads only on pages that show a card. The Portrait card carries ~1.5 MB of artwork; the Wide
   card needs only a little, so it is a separate, much smaller download. */
const loaders = {};
const once = (key, load) => {
  loaders[key] ||= load().then(async (m) => { await m.loadCardFont(); return m; }).catch((e) => { loaders[key] = null; throw e; });
  return loaders[key];
};
export const loadPortrait = () => once('portrait', () => import('./render.js'));
export const loadWide = () => once('wide', async () => ({ ...(await import('./common.js')), ...(await import('./wide.js')) }));

const photoCache = new Map();
/** Card photos: Team page photos at a sensible size, as data the card SVG can embed. */
function cardPhoto(r, url) {
  if (!url) return Promise.resolve(null);
  const src = new URL(img(url, 800), window.location.origin).href;
  if (!photoCache.has(src)) photoCache.set(src, r.loadPhoto(src).catch((e) => { photoCache.delete(src); throw e; }));
  return photoCache.get(src);
}

const svgUrl = (svg) => URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));

/** The card's drawings: Wide is one image; Portrait is front and back (with the QR code). */
function cardSvgs(r, input, layout, photo) {
  const member = { name: input.name, role: input.role, category: input.category, linkedin: input.linkedin, github: input.github };
  return layout === 'wide'
    ? [r.wideCardSvg(member, photo, input.crop)]
    : [r.cardFrontSvg(member, photo, input.crop), r.cardBackSvg(member, r.profileUrl(CARD_SITE, input.slug))];
}

/** The downloadable image: Portrait is one JPG with the back on the left and the front on the right; Wide is the card. */
async function sheet(r, svgs) {
  const sides = svgs.length > 1 ? [svgs[1], svgs[0]] : svgs;
  for (const scale of [2, 1.5, 1]) { // phones with little memory fall back to a smaller image
    try { return await r.renderSheet(sides, { scale, type: 'image/jpeg', quality: 0.96 }); } catch (e) { if (scale === 1) throw e; }
  }
  return null;
}

/** One member's card as a JPG Blob, without showing it (bulk downloads). input: as for useCard. */
export async function cardFile(input, layout = 'portrait') {
  const r = await (layout === 'wide' ? loadWide() : loadPortrait());
  const photo = await cardPhoto(r, input.photoUrl).catch(() => null);
  return sheet(r, cardSvgs(r, input, layout, photo));
}

/**
 * Draws a member's card. input: { name, role, category, slug, photoUrl, crop, site, linkedin, github } (null while loading).
 * layout: 'portrait' (front + back with QR) or 'wide' (front only).
 * screenOnly: show a screen-size copy instead of the full-resolution drawing (public pages); no download.
 * Returns { front, back, error, download(filename) }.
 */
export function useCard(input, { layout = 'portrait', screenOnly = false } = {}) {
  const [state, setState] = useState({ front: null, back: null, error: null });
  const latest = useRef({}); // drawing of the card on screen, for download()
  const shown = useRef({}); // blob URLs on screen, released when replaced or unmounted
  const key = input && JSON.stringify([input, layout, screenOnly]);

  useEffect(() => () => { Object.values(shown.current).forEach((u) => u && URL.revokeObjectURL(u)); }, []);

  useEffect(() => {
    if (!input) return undefined;
    let stale = false;
    (async () => {
      try {
        const r = await (layout === 'wide' ? loadWide() : loadPortrait());
        const photo = await cardPhoto(r, input.photoUrl).catch(() => null); // no photo: the artwork's placeholder shows
        if (stale) return;
        const svgs = cardSvgs(r, input, layout, photo);
        const urls = screenOnly
          ? (await Promise.all(svgs.map((s) => r.renderPreview(s, layout === 'wide' ? 960 : 720)))).map((b) => URL.createObjectURL(b))
          : svgs.map(svgUrl);
        if (stale) { urls.forEach((u) => URL.revokeObjectURL(u)); return; }
        const old = shown.current;
        shown.current = { front: urls[0], back: urls[1] || null };
        latest.current = screenOnly ? {} : { svgs, r };
        setState({ ...shown.current, layout, error: null });
        setTimeout(() => Object.values(old).forEach((u) => u && URL.revokeObjectURL(u)), 1000); // once the new images show
      } catch (error) {
        if (!stale) setState((s) => ({ ...s, error }));
      }
    })();
    return () => { stale = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  /** Portrait: one JPG, back on the left and front on the right. Wide: the card on its own. */
  const download = useCallback(async (filename) => {
    const { svgs, r } = latest.current;
    if (!r) throw new Error('The card is still loading.');
    const blob = await sheet(r, svgs);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }, []);

  // While switching layout, show nothing rather than the other layout's picture
  const current = state.layout === layout ? state : { front: null, back: null, error: state.error };
  return { front: current.front, back: current.back, error: current.error, download };
}

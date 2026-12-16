/* Shared by both card layouts: the embedded Montserrat font, text fitting, the member photo, and turning a card SVG
   into an image. Cards are self-contained SVG; fonts and images are embedded as data URLs because an SVG drawn as
   an image can't load anything from outside itself. */
import fontLatinUrl from './fonts/montserrat-latin.woff2?url';
import fontLatinExtUrl from './fonts/montserrat-latin-ext.woff2?url';

export const FAMILY = 'AWS SBG Card Montserrat';
export const FONT = `'${FAMILY}',Montserrat,Arial,sans-serif`;

/** Our team groups -> the studio's eight team designs. President and VP & Executive share the AWS SBG SZABIST design. */
export const CARD_TEAMS = {
  technical: 'Technical',
  outreach: 'Outreach',
  event_management: 'Events & Operations',
  marketing: 'Marketing',
  social_media: 'Social Media',
  sponsorship: 'Sponsorship',
  creative: 'Design & Content',
  lead: 'AWS SBG SZABIST',
  vice_president: 'AWS SBG SZABIST',
};
export const cardTeam = (category) => CARD_TEAMS[category] || 'AWS SBG SZABIST';

export const xml = (v) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));

const FONT_FILES = [
  [fontLatinUrl, 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2212,U+FEFF,U+FFFD'],
  [fontLatinExtUrl, 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1E00-1E9F,U+2C60-2C7F,U+A720-A7FF'],
];
let fontFaces = ''; // @font-face rules with the font bytes inlined, filled in by loadCardFont()

/** Loads the card font once: into the page (to measure text) and as inline data (for the card SVG). Call before drawing. */
let fontReady;
export function loadCardFont() {
  fontReady ||= Promise.all(FONT_FILES.map(async ([url, unicodeRange]) => {
    const bytes = await (await fetch(url)).arrayBuffer();
    const face = new FontFace(FAMILY, bytes, { weight: '100 900', unicodeRange });
    document.fonts.add(face);
    await face.load();
    let bin = '';
    const view = new Uint8Array(bytes);
    for (let i = 0; i < view.length; i += 0x8000) bin += String.fromCharCode(...view.subarray(i, i + 0x8000));
    return `@font-face{font-family:'${FAMILY}';font-weight:100 900;src:url(data:font/woff2;base64,${btoa(bin)}) format('woff2');unicode-range:${unicodeRange}}`;
  })).then((rules) => { fontFaces = rules.join(''); }).catch((e) => { fontReady = null; throw e; });
  return fontReady;
}

let measureCtx;
/** Width of a line of text in the card font. */
export function measure(value, weight, size) {
  measureCtx ||= document.createElement('canvas').getContext('2d');
  measureCtx.font = `${weight} ${size}px "${FAMILY}"`;
  return measureCtx.measureText(value).width;
}

/** Largest size from `base` down to `min` that fits on one line within `max` px; shrinks further only if it must. */
export function fitSize(value, weight, base, min, max) {
  let size = base;
  while (size > min && measure(value, weight, size) > max) size -= 1;
  const w = measure(value, weight, size);
  if (w > max) size = Math.max(8, Math.floor(size * max / w));
  return size;
}

/** Word-wraps text into lines no wider than `max`. Returns null if a single word is wider than `max`. */
export function wrap(value, weight, size, max) {
  const lines = [];
  let line = '';
  for (const word of String(value).trim().split(/\s+/).filter(Boolean)) {
    if (measure(word, weight, size) > max) return null;
    const next = line ? `${line} ${word}` : word;
    if (measure(next, weight, size) > max) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** <text> in the card font. Positions are the centre of the line unless anchor/baseline say otherwise. */
export const text = (value, x, y, size, weight, fill, extra = '', anchor = 'middle') =>
  `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}" dominant-baseline="central" ${extra}>${xml(value)}</text>`;

/** Nested artwork SVGs carry their own size; place them at the card origin. */
export const place = (svg, x = 0, y = 0) => svg.replace('<svg xmlns=', `<svg x="${x}" y="${y}" xmlns=`);

/** The outer card: font, rounded corners, then the content. */
export const frame = (w, h, radius, inner, label) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${xml(label)}">`
  + `<defs><style>${fontFaces}</style><clipPath id="mlsa-card-shape"><rect width="${w}" height="${h}" rx="${radius}"/></clipPath></defs>`
  + `<g clip-path="url(#mlsa-card-shape)">${inner}</g></svg>`;

export const DEFAULT_CROP = { zoom: 1, x: 0, y: 0, brightness: 0, contrast: 0, saturation: 0 };

/** The photo scaled to cover the frame, then zoomed and moved. x/y: -1 shows the left/top edge, 1 the right/bottom. */
export function photoLayer({ data, width, height }, [fx, fy, fw, fh], radius, crop) {
  const c = { ...DEFAULT_CROP, ...crop };
  const s = Math.max(fw / width, fh / height) * Math.min(4, Math.max(1, c.zoom));
  const dw = width * s;
  const dh = height * s;
  const left = fx - (dw - fw) * (Math.max(-1, Math.min(1, c.x)) + 1) / 2;
  const top = fy - (dh - fh) * (Math.max(-1, Math.min(1, c.y)) + 1) / 2;
  const b = 1 + c.brightness / 100;
  const k = 1 + c.contrast / 100;
  const sat = 1 + c.saturation / 100;
  const tuned = c.brightness || c.contrast || c.saturation;
  const fn = (ch) => `<feFunc${ch} type="linear" slope="${(b * k).toFixed(4)}" intercept="${(0.5 * (1 - k)).toFixed(4)}"/>`;
  return `<clipPath id="mlsa-photo"><rect x="${fx}" y="${fy}" width="${fw}" height="${fh}" rx="${radius}"/></clipPath>`
    + (tuned ? `<filter id="mlsa-photo-fx" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="${sat.toFixed(3)}"/><feComponentTransfer>${fn('R')}${fn('G')}${fn('B')}</feComponentTransfer></filter>` : '')
    + `<g clip-path="url(#mlsa-photo)"><image href="${xml(data)}" x="${left.toFixed(2)}" y="${top.toFixed(2)}" width="${dw.toFixed(2)}" height="${dh.toFixed(2)}" preserveAspectRatio="none"${tuned ? ' filter="url(#mlsa-photo-fx)"' : ''}/></g>`;
}

/** Any image URL -> data URL, so it can live inside the card SVG. */
export async function toDataUrl(url) {
  const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
  if (!res.ok) throw new Error(`Could not load the photo (${res.status})`);
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

/** Loads a photo for the card: { data (data URL), width, height }. */
export async function loadPhoto(url) {
  const data = await toDataUrl(url);
  const im = new Image();
  im.src = data;
  await im.decode();
  return { data, width: im.naturalWidth, height: im.naturalHeight };
}

async function svgToImage(svg) {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const im = new Image();
    im.src = url;
    await im.decode();
    return im;
  } finally {
    URL.revokeObjectURL(url);
  }
}

const toBlob = async (canvas, type, quality) => {
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, type, quality));
  canvas.width = 1; canvas.height = 1; // release the memory straight away (matters on phones)
  if (!blob) throw new Error('Could not create the image. Please try again.');
  return blob;
};

/** A screen-size copy of a card. Public pages show this instead of the full-resolution drawing. */
export async function renderPreview(svg, width = 720) {
  const im = await svgToImage(svg);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = Math.round(width * im.naturalHeight / im.naturalWidth);
  canvas.getContext('2d').drawImage(im, 0, 0, canvas.width, canvas.height);
  return toBlob(canvas, 'image/png');
}

/** Several card sides side by side in one image (one side = a single card), with a clear gap between them. */
export async function renderSheet(svgs, { scale = 2, type = 'image/jpeg', quality = 0.92, gap = 64 } = {}) {
  const images = await Promise.all(svgs.map(svgToImage));
  const w = Math.round(images[0].naturalWidth * scale);
  const h = Math.round(images[0].naturalHeight * scale);
  const g = Math.round(gap * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w * images.length + g * (images.length - 1);
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (type === 'image/jpeg') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
  images.forEach((im, i) => ctx.drawImage(im, i * (w + g), 0, w, h));
  return toBlob(canvas, type, quality);
}

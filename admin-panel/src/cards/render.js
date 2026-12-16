/* Portrait membership card (1080 x 1700): team artwork from the AWS SBG Card Studio, the member's photo, live
   name / team / role text, and a QR code on the back that opens the member's profile page. */
import { paletteFor, portraitArtwork, portraitGeometry, PORTRAIT_SCALE } from './art/card-artwork.js';
import qrcode from './vendor/qrcode.js';
import { cardTeam, fitSize, frame as cardFrame, measure, photoLayer, place, renderSheet, text } from './common.js';

export { loadCardFont, loadPhoto, renderPreview, renderSheet, DEFAULT_CROP, CARD_TEAMS, cardTeam } from './common.js';

export const CARD_W = 1080;
export const CARD_H = 1700;
const frame = (inner, label) => cardFrame(CARD_W, CARD_H, 28, inner, label);

/**
 * Portrait front. member: { name, role, category }; photo: from loadPhoto() (or null for the artwork's placeholder);
 * crop: zoom / position / colour adjustments. Call loadCardFont() first so long names are fitted with the real font.
 */
export function cardFrontSvg({ name, role, category, team = cardTeam(category) }, photo, crop) {
  const p = paletteFor(team, 'dark');
  const eighth = p.index === 7;
  const g = portraitGeometry(team);
  const [px, py, pw, ph] = g.photo;
  const nameSize = fitSize(name, 700, eighth ? 90 : 80, 27, 820); // long names still shrink to fit
  const roleSize = fitSize(role || '', 600, eighth ? 60 : 50, 18, 760);
  // Team label: centred on its pill (x 537 of 1080). The pill's icon sits at its left, so the label stays between
  // x 330 and 819: short names are exactly centred; long ones keep their size and move right just enough to clear the icon.
  const PILL = { mid: 537, from: 330, to: 819 };
  const teamSize = fitSize(team, 700, eighth ? 56 : 54, 20, eighth ? 470 : PILL.to - PILL.from);
  const teamW = measure(team, 700, teamSize);
  const teamX = Math.min(Math.max(PILL.mid, PILL.from + teamW / 2), PILL.to - teamW / 2);
  const teamAt = eighth ? [CARD_W / 2, 710 * PORTRAIT_SCALE] : [teamX, (735 + 22.259259) * PORTRAIT_SCALE];

  const parts = [
    place(portraitArtwork(team, 'dark', 'front')),
    photo ? photoLayer(photo, [px, py, pw, ph], eighth ? 88 : 80, crop) : '',
    text(name, g.name[0], g.name[1], nameSize, 700, eighth ? '#500012' : '#122137'),
    text(team, teamAt[0], teamAt[1], teamSize, 700, p.text),
    role ? text(role, g.role[0], g.role[1] + (eighth ? 0 : 8), roleSize, 600, p.text) : '', // a little below the pill
  ];
  return frame(parts.join(''), `Membership card of ${name}`);
}

/** The address the QR code opens: <site>/user/<slug>. */
export function profileUrl(site, slug) {
  const base = new URL(site);
  if (!['https:', 'http:'].includes(base.protocol)) throw new Error('The site address must start with https://');
  return `${base.origin}/user/${encodeURIComponent(slug)}`;
}

function qrPath(url) {
  const qr = qrcode(0, 'M');
  qr.addData(url, 'Byte');
  qr.make();
  const n = qr.getModuleCount();
  let d = '';
  for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) if (qr.isDark(y, x)) d += `M${x + 4},${y + 4}h1v1h-1z`;
  return { d, modules: n + 8 }; // 4-module white quiet zone on every side
}

/** Portrait back: team artwork with a QR code that opens the member's profile page. */
export function cardBackSvg({ name, category, team = cardTeam(category) }, url) {
  const p = paletteFor(team, 'dark');
  const [cx, cy] = portraitGeometry(team).qr;
  const size = 520; // a little larger than before (was 460, 480 on Leadership) so phones pick it up easily
  const { d, modules } = qrPath(url);
  const x = cx - size / 2;
  const y = cy - size / 2;
  return frame(
    place(portraitArtwork(team, 'dark', 'back'))
    + `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${p.index === 7 ? 0 : 20}" fill="#FFFFFF"/>`
    // the code's own 4-module white border is the margin, so it fills the white square; pure black for the most contrast
    + `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 ${modules} ${modules}" shape-rendering="crispEdges"><path d="${d}" fill="#000000"/></svg>`,
    `Scan to verify ${name}`,
  );
}

/** One image: back on the left, front on the right (as in the studio), with a clear gap between them. */
export const renderPair = (frontSvg, backSvg, opts) => renderSheet([backSvg, frontSvg], opts);

/* AWS Student Builder Group card artwork, drawn entirely in code (no images): a dark purple card with an orange accent,
   the chip mark and the chapter name. Used by the portrait card (1080 x 1700) and the header of the wide card. */
import { paletteFor, iconSvg, xml } from './team.js';

export const PORTRAIT_SCALE = 1080 / 638;
export const PORTRAIT_GAP = 1700 / PORTRAIT_SCALE - 982;
const W = 1080;
const H = 1700;

/** The chapter's chip mark at x, y, size (a placeholder until the official logo is added; same drawing as /brand/chapter-badge.svg). */
export function chipMark(x, y, size, p = { accent: '#8B5CF6', light: '#C4B5FD', base: '#0E0524' }) {
  return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 48 48"><rect x="12" y="12" width="24" height="24" rx="5" fill="${p.accent}"/><rect x="18" y="18" width="12" height="12" rx="2.5" fill="${p.base}"/><g stroke="${p.light}" stroke-width="3" stroke-linecap="round"><path d="M18 6v6M24 6v6M30 6v6M18 36v6M24 36v6M30 36v6M6 18h6M6 24h6M6 30h6M36 18h6M36 24h6M36 30h6"/></g></svg>`;
}

/** Where the live parts go on the portrait card, in card pixels. */
export function portraitGeometry() {
  return { photo: [240, 380, 600, 640], name: [540, 1160], role: [540, 1385], qr: [540, 820] };
}

const header = (p) => `${chipMark(96, 70, 150, p)}<rect x="272" y="84" width="4" height="122" rx="2" fill="${p.light}"/>`
  + `<text x="298" y="138" font-family="Montserrat,Arial,sans-serif" font-size="46" font-weight="700" fill="${p.text}">AWS Student</text>`
  + `<text x="298" y="190" font-family="Montserrat,Arial,sans-serif" font-size="46" font-weight="700" fill="${p.text}">Builder Group</text>`
  + `<text x="298" y="236" font-family="Montserrat,Arial,sans-serif" font-size="30" font-weight="700" letter-spacing="3" fill="${p.head}">SZABIST ISLAMABAD</text>`;

const footer = (p) => `<path d="M0 1560C240 1630 520 1600 760 1566C900 1546 1010 1548 1080 1566V1700H0Z" fill="url(#ribbon)" opacity=".9"/>`
  + `<text x="540" y="1640" text-anchor="middle" font-family="Montserrat,Arial,sans-serif" font-size="30" font-weight="600" fill="${p.text}">AWS SBG SZABIST Islamabad</text>`;

export function portraitArtwork(team, theme = 'dark', side = 'front') {
  const p = paletteFor(team);
  const defs = `<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#1B0F3B"/><stop offset=".55" stop-color="${p.base}"/><stop offset="1" stop-color="#05010F"/></linearGradient>`
    + `<radialGradient id="glow" cx=".85" cy=".15" r=".8"><stop stop-color="${p.pillA}" stop-opacity=".55"/><stop offset="1" stop-color="${p.base}" stop-opacity="0"/></radialGradient>`
    + `<linearGradient id="ribbon" x1="0" y1="0" x2="1" y2="0"><stop stop-color="${p.pillA}"/><stop offset=".6" stop-color="${p.accent}"/><stop offset="1" stop-color="${p.head}"/></linearGradient>`
    + `<linearGradient id="pill"><stop stop-color="${p.pillA}"/><stop offset="1" stop-color="${p.pillB}"/></linearGradient>`
    + `<linearGradient id="paper" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#FFFFFF"/><stop offset="1" stop-color="#EDE9FE"/></linearGradient>`
    + `<linearGradient id="silhouette" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#C4B5FD"/><stop offset="1" stop-color="#8B7BC9"/></linearGradient></defs>`;
  const base = `<rect width="${W}" height="${H}" fill="url(#bg)"/><rect width="${W}" height="${H}" fill="url(#glow)"/>`
    + `<g fill="none" stroke="${p.accent}" stroke-opacity=".35" stroke-width="3"><path d="M0 330H120L170 280H420"/><path d="M1080 1090H960L910 1140H700"/><circle cx="420" cy="280" r="9"/><circle cx="700" cy="1140" r="9"/></g>`
    + `<path d="M0 0H360L300 14H0Z" fill="url(#ribbon)"/>`;
  if (side === 'back') {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${defs}${base}${header(p)}`
      + `<text x="540" y="1180" text-anchor="middle" font-family="Montserrat,Arial,sans-serif" font-size="44" font-weight="700" fill="${p.text}">Scan to verify membership</text>`
      + `<text x="540" y="1240" text-anchor="middle" font-family="Montserrat,Arial,sans-serif" font-size="30" font-weight="500" fill="${p.muted}">Opens this member's profile page</text>${footer(p)}</svg>`;
  }
  const [px, py, pw, ph] = portraitGeometry().photo;
  const cx = px + pw / 2;
  const icon = iconSvg(p.icon[0], p.text).replace('<svg ', '<svg x="292" y="1253" width="56" height="56" ');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${defs}${base}${header(p)}`
    + `<rect x="${px - 6}" y="${py - 6}" width="${pw + 12}" height="${ph + 12}" rx="80" fill="url(#paper)" stroke="#fff" stroke-width="10"/>`
    + `<g fill="url(#silhouette)"><circle cx="${cx}" cy="${py + 250}" r="105"/><path d="M${cx - 220} ${py + 590}Q${cx - 205} ${py + 395} ${cx} ${py + 395}Q${cx + 205} ${py + 395} ${cx + 220} ${py + 590}Q${cx + 220} ${py + 600} ${cx + 210} ${py + 600}H${cx - 210}Q${cx - 220} ${py + 600} ${cx - 220} ${py + 590}Z"/></g>`
    + `<rect x="130" y="1080" width="820" height="148" rx="40" fill="#FFFFFF" opacity=".96"/>`
    + `<rect x="267" y="1231" width="540" height="100" rx="50" fill="url(#pill)" stroke="${p.pillBorder}" stroke-width="4"/>${icon}`
    + `${footer(p)}</svg>`;
}

export { xml };

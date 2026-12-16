/* Wide membership card (1080 x 1012): the AWS SBG Card Studio's "Social Cards" layout in the member's team colours,
   drawn as self-contained SVG. Positions follow the studio's card-design.css. Needs only small artwork, so pages
   that show Wide cards stay light. */
import { paletteFor, iconSvg } from './art/team.js';
import { wideLayoutSvg } from './art/wide-layout.js';
import { shield, building } from './art/base-assets.js';
import { eighthMedalIcon } from './art/eighth-icon.js';
import { cardTeam, fitSize, frame, measure, photoLayer, place, text, wrap } from './common.js';

export const WIDE_W = 1080;
export const WIDE_H = 1012;

const LINKEDIN = '<path d="M416 32H31.9C14.3 32 0 46.5 0 64.3v383.4C0 465.5 14.3 480 31.9 480H416c17.6 0 32-14.5 32-32.3V64.3c0-17.8-14.4-32.3-32-32.3zM135.4 416H69V202.2h66.5V416zm-33.2-243c-21.3 0-38.5-17.3-38.5-38.5S80.9 96 102.2 96c21.2 0 38.5 17.3 38.5 38.5 0 21.3-17.2 38.5-38.5 38.5zm282.1 243h-66.4V312c0-24.8-.5-56.7-34.5-56.7-34.6 0-39.9 27-39.9 54.9V416h-66.4V202.2h63.7v29.2h.9c8.9-16.8 30.6-34.5 62.9-34.5 67.2 0 79.7 44.3 79.7 101.9V416z"/>';
const GITHUB = '<path d="M165.9 397.4c0 2-2.3 3.6-5.2 3.6-3.3.3-5.6-1.3-5.6-3.6 0-2 2.3-3.6 5.2-3.6 3-.3 5.6 1.3 5.6 3.6zm-31.1-4.5c-.7 2 1.3 4.3 4.3 4.9 2.6 1 5.6 0 6.2-2s-1.3-4.3-4.3-5.2c-2.6-.7-5.5.3-6.2 2.3zm44.2-1.7c-2.9.7-4.9 2.6-4.6 4.9.3 2 2.9 3.3 5.9 2.6 2.9-.7 4.9-2.6 4.6-4.6-.3-1.9-3-3.2-5.9-2.9zM244.8 8C106.1 8 0 113.3 0 252c0 110.9 69.8 205.8 169.5 239.2 12.8 2.3 17.3-5.6 17.3-12.1 0-6.2-.3-40.4-.3-61.4 0 0-70 15-84.7-29.8 0 0-11.4-29.1-27.8-36.6 0 0-22.9-15.7 1.6-15.4 0 0 24.9 2 38.6 25.8 21.9 38.6 58.6 27.5 72.9 20.9 2.3-16 8.8-27.1 16-33.7-55.9-6.2-112.3-14.3-112.3-110.5 0-27.5 7.6-41.3 23.6-58.9-2.6-6.5-11.1-33.3 2.6-67.9 20.9-6.5 69 27 69 27 20-5.6 41.5-8.5 62.8-8.5s42.8 2.9 62.8 8.5c0 0 48.1-33.6 69-27 13.7 34.7 5.2 61.4 2.6 67.9 16 17.7 25.8 31.5 25.8 58.9 0 96.5-58.9 104.2-114.8 110.5 9.2 7.9 17 22.9 17 46.4 0 33.7-.3 75.4-.3 83.6 0 6.5 4.6 14.4 17.3 12.1C428.2 457.8 496 362.9 496 252 496 113.3 383.5 8 244.8 8z"/>';

/** "https://www.linkedin.com/in/ali-khan" -> "ali-khan"; "https://github.com/ali" -> "ali". */
export function handleOf(url, site) {
  try {
    const u = new URL(url);
    if (site === 'linkedin' && /(^|\.)linkedin\.com$/i.test(u.hostname)) return decodeURIComponent(u.pathname.replace(/^\/in\//, '').replace(/^\/|\/$/g, '')).replace(/^@/, '');
    if (site === 'github' && /^(www\.)?github\.com$/i.test(u.hostname)) return u.pathname.split('/').filter(Boolean)[0] || '';
  } catch { /* not a link */ }
  return '';
}

/** Lines of text that fit `max` px within `lines` lines: largest size from base down to min. */
function fitLines(value, weight, base, min, max, lines, lineHeight, maxHeight = Infinity) {
  for (let size = base; size >= min; size -= 1) {
    const l = wrap(value, weight, size, max);
    if (l && l.length <= lines && l.length * size * lineHeight <= maxHeight) return { size, lines: l };
  }
  const size = fitSize(value, weight, min, 8, max); // one very long word: shrink it onto one line
  return { size, lines: [value] };
}

/** Shortens text with an ellipsis so it fits `max` px. */
function clip(value, weight, size, max) {
  if (measure(value, weight, size) <= max) return value;
  let v = value;
  while (v.length > 1 && measure(`${v}…`, weight, size) > max) v = v.slice(0, -1);
  return `${v}…`;
}

/**
 * Wide card. member: { name, role, category, linkedin, github }; photo: from loadPhoto() or null; crop: zoom / position / colours.
 * Call loadCardFont() first.
 */
export function wideCardSvg({ name, role, category, linkedin, github, team = cardTeam(category) }, photo, crop) {
  const p = paletteFor(team, 'dark');
  const eighth = p.index === 7;
  const ink = eighth ? '#fff8ef' : p.text; // headings
  const pillInk = eighth ? '#500012' : p.text;
  const parts = [place(wideLayoutSvg(p))];

  // Header: shield, divider, "AWS Skill Builder / Student Ambassadors", campus
  const shieldH = 148 * 161 / 146;
  const top = 88;
  const mid = top + shieldH / 2;
  parts.push(`<image href="${shield}" x="98" y="${top}" width="148" height="${shieldH.toFixed(2)}"/>`);
  parts.push(`<rect x="264" y="${(mid - 72).toFixed(2)}" width="4" height="144" rx="2" fill="${p.text}"/>`);
  const block = 34 * 1.1 * 2 + 12 + 35 * 1.1;
  const bt = mid - block / 2;
  parts.push(text('AWS Skill Builder', 286, bt + 18.7, 34, 600, ink, '', 'start'));
  parts.push(text('Student Ambassadors', 286, bt + 56.1, 34, 600, ink, '', 'start'));
  parts.push(text('SZABIST ISLAMABAD', 286, bt + 74.8 + 12 + 19.25, 35, 700, p.head, '', 'start'));

  // CORE TEAM, name (up to 2 lines), role (up to 2 lines)
  parts.push(text('CORE TEAM', 112, 310 + 14.3, 26, 700, ink, 'letter-spacing="5"', 'start'));
  const n = fitLines(name, 700, 72, 30, 410, 2, 1.05);
  n.lines.forEach((l, i) => parts.push(text(l, 110, 384 + n.size * 1.05 * (i + 0.5), n.size, 700, ink, '', 'start')));
  if (role) {
    const r = fitLines(role, 600, 32, 18, 430, 2, 1.2, 56);
    r.lines.forEach((l, i) => parts.push(text(l, 113, 553 + r.size * 1.2 * (i + 0.5), r.size, 600, p.muted, '', 'start')));
  }

  // Team pill: icon(s), optional divider, team name
  const icons = eighth ? 1 : p.icon.length;
  const iconW = eighth ? 64 : icons * 42 + (icons - 1) * 8 + (p.sep ? 14 : 0);
  const pillW = Math.max(370, Math.min(440, Math.ceil(measure(team, 700, 36)) + 56 + iconW));
  const x0 = 127;
  const cy = 656;
  const fill = eighth ? ['#fff0d2', '#ebc58f'] : [p.pillA, p.pillB];
  parts.push(`<linearGradient id="mlsa-pill"><stop stop-color="${fill[0]}"/><stop offset="1" stop-color="${fill[1]}"/></linearGradient>`
    + `<rect x="107.5" y="625.5" width="${pillW - 3}" height="61" rx="30.5" fill="url(#mlsa-pill)" stroke="${p.text}" stroke-width="3"/>`);
  const sized = (svg, x, y, w, h) => svg.replace('<svg ', `<svg x="${x}" y="${y}" width="${w}" height="${h}" `);
  if (eighth) parts.push(sized(eighthMedalIcon().replace(/currentColor/g, pillInk), x0, cy - 28, 48, 56));
  else p.icon.forEach((ic, i) => parts.push(sized(iconSvg(ic, pillInk), x0 + i * 50, cy - 21, 42, 42)));
  if (p.sep) parts.push(`<rect x="${x0 + iconW - 2}" y="${cy - (eighth ? 28 : 21)}" width="2" height="${eighth ? 56 : 42}" fill="${pillInk}"/>`);
  const teamMax = Math.min(335, pillW - 42 - 14 - iconW);
  parts.push(text(team, x0 + iconW + 14, cy, fitSize(team, 700, 36, 16, teamMax), 700, pillInk, '', 'start'));

  // Photo (the artwork already draws the frame and an empty-photo silhouette)
  if (photo) parts.push(photoLayer(photo, [588, 318, 372, 390], 59, crop));

  // Footer: rule, organisation, LinkedIn / GitHub handles
  parts.push(`<rect x="72" y="776" width="520" height="3" fill="${p.text}"/>`);
  parts.push(text('AWS SBG SZABIST Islamabad', 72, 816.2, 25, 500, ink, '', 'start'));
  const handles = [['linkedin', handleOf(linkedin, 'linkedin'), LINKEDIN, 448], ['github', handleOf(github, 'github'), GITHUB, 496]].filter(([, h]) => h);
  if (handles.length) {
    const room = 520 - handles.length * 31 - (handles.length > 1 ? 29 : 0); // icons + gaps, and the divider between
    let size = 20;
    while (size > 14 && handles.reduce((w, [, h]) => w + measure(h, 400, size), 0) > room) size -= 1;
    const each = room / handles.length;
    let x = 72;
    handles.forEach(([, h, icon, vw], i) => {
      if (i) { parts.push(`<rect x="${x + 14}" y="${857.5 - 11}" width="1" height="22" fill="${p.muted}"/>`); x += 29; }
      parts.push(`<svg x="${x}" y="${857.5 - 11}" width="22" height="22" viewBox="0 0 ${vw} 512" fill="${p.muted}">${icon}</svg>`);
      const label = clip(h, 400, size, handles.length > 1 ? Math.max(each, room - measure(handles[1 - i][1], 400, size)) : room);
      parts.push(text(label, x + 31, 857.5, size, 400, p.muted, '', 'start'));
      x += 31 + measure(label, 400, size);
    });
  }

  // Campus building line art
  const bh = 375 * 133 / 335;
  parts.push(`<svg x="600" y="756" width="375" height="${bh.toFixed(2)}" viewBox="0 0 335 133"><defs><mask id="mlsa-building"><image href="${building}" width="335" height="133"/></mask></defs><rect width="335" height="133" fill="${eighth ? p.text : '#ffffff'}" mask="url(#mlsa-building)"/></svg>`);

  return frame(WIDE_W, WIDE_H, 0, parts.join(''), `Membership card of ${name}`);
}

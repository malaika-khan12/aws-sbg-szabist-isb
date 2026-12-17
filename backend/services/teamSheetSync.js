import { connectDB } from '../config/db.js';
import { TeamMember } from '../models/TeamMember.js';
import { RetiredSlug } from '../models/RetiredSlug.js';
import { Settings } from '../models/Settings.js';
import { slugify } from '../utils/slug.js';
import { assertSafeUrls } from '../utils/safeUrl.js';

/**
 * Team sign-up form -> Team section.
 *
 * The form's response sheet is read as CSV (GOOGLE_SHEET_TEAM_CSV_URL: the sheet shared as "anyone with the link can
 * view"), once when the API starts and then every few minutes. Columns are found by heading, so the form can word its
 * questions in its own way. Safe to run repeatedly:
 *  - a new person is added (published straight away unless TEAM_SYNC_AUTO_PUBLISH=false);
 *  - a person already on the Team page is only updated when their form response is NEWER than the last edit made in
 *    the admin panel, so changes made by an executive are never overwritten by an old response;
 *  - someone an executive deleted is not added again.
 * The same code also serves the push route (routes/googleSheetsTeam.js).
 */

// Words in the "team" answer (then the position) -> our team keys. The first rule that matches wins.
const RULES = [
  ['operations', /operation|\bops\b|logistic/i],
  ['media', /media|design|content|photo|video|social/i],
  ['events', /event/i],
  ['technical', /tech|develop|cloud|code|engineer/i],
  ['outreach', /outreach|sponsor|marketing|partner|\bpr\b/i],
];
export const categoryFor = (...texts) => {
  for (const t of texts) { const hit = RULES.find(([, re]) => re.test(t || '')); if (hit) return hit[0]; }
  return 'operations';
};

/** Minimal CSV reader: quoted fields, doubled quotes and line breaks inside quotes. */
export function parseCsv(text) {
  const rows = []; let row = []; let cell = ''; let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i += 1; } else if (c === '"') quoted = false; else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i += 1;
      row.push(cell); cell = ''; if (row.some((v) => v.trim())) rows.push(row); row = [];
    } else cell += c;
  }
  row.push(cell); if (row.some((v) => v.trim())) rows.push(row);
  return rows;
}

/** A Drive "open?id=…" or "file/d/…" link -> a picture address the website can show (works once the file is shared by link). */
export function drivePhoto(link) {
  const id = /[?&]id=([\w-]+)/.exec(link || '')?.[1] || /\/d\/([\w-]+)/.exec(link || '')?.[1];
  return id ? `https://drive.google.com/thumbnail?id=${id}&sz=w800` : (/^https:\/\//i.test(link || '') ? link : '');
}

const toDate = (s) => { // 16/12/2026 22:53:38 (day first, Pakistan time)
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?/.exec((s || '').trim());
  return m ? new Date(Date.UTC(+m[3], +m[2] - 1, +m[1], +m[4] - 5, +m[5], +(m[6] || 0))) : null;
};

// Public wording: a lead is just "Lead", everyone else "Core Team Member". Leads are listed first in their team.
// The two chapter leaders go in the "Chapter Leads" section above the teams: team "AWS" + Lead, or a Co-Lead role.
const isCoLead = (text) => /co[\s-]?lead/i.test(text || '');
const placement = (team, designation) => {
  if (isCoLead(designation)) {
    return { category: 'vice_president', designation: 'Co-Lead of AWS', order: 1, secondary: /tech/i.test(designation) ? { category: 'technical', designation: 'Lead of Technical Team' } : undefined };
  }
  if (/^\s*aws\b/i.test(team || '') && isLead(designation)) return { category: 'lead', designation: 'Lead of AWS', order: 0 };
  return null;
};
const isLead = (text) => /\blead\b/i.test(text || '');
const wording = (text) => (isLead(text) ? 'Lead' : 'Core Team Member');

const publishNew = () => process.env.TEAM_SYNC_AUTO_PUBLISH !== 'false';
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Add or update one person. `submittedAt` (a Date) lets an old response lose against a newer admin edit. */
export async function upsertTeamMember(d, submittedAt) {
  const links = { linkedin: d.linkedin || '', github: d.github || '' };
  assertSafeUrls(links);
  const photoUrl = drivePhoto(d.photoUrl);
  const lead = placement(d.team, d.designation);
  const category = lead?.category || categoryFor(d.team, d.designation);
  const existing = await TeamMember.findOne({ name: new RegExp(`^\\s*${escapeRe(d.name)}\\s*$`, 'i') });
  if (existing) {
    if (!submittedAt || submittedAt <= existing.updatedAt) return 'unchanged';
    Object.assign(existing, { category, designation: lead?.designation || wording(d.designation), order: lead ? lead.order : isLead(d.designation) ? 0 : (existing.order || 1), ...(d.bio && { bio: d.bio }), ...(links.linkedin && { linkedin: links.linkedin }), ...(links.github && { github: links.github }) });
    if (lead?.secondary) existing.secondary = lead.secondary;
    if (photoUrl) existing.photo = { url: photoUrl };
    await existing.save();
    return 'updated';
  }
  if (await RetiredSlug.exists({ slug: slugify(d.name) })) return 'deleted-earlier'; // an executive removed them: leave them out
  await TeamMember.create({
    name: d.name, category, designation: lead?.designation || wording(d.designation), order: lead ? lead.order : isLead(d.designation) ? 0 : 1, bio: d.bio || '',
    linkedin: links.linkedin, github: links.github, ...(photoUrl && { photo: { url: photoUrl } }), ...(lead?.secondary && { secondary: lead.secondary }), active: publishNew(),
  });
  return 'created';
}

const find = (headers, words) => { for (const w of words) { const i = headers.findIndex((h) => h.includes(w)); if (i >= 0) return i; } return -1; };

/** Read the sheet and import every response. Returns counts. Throws only if the sheet can't be read. */
export async function syncTeamFromSheet(url = process.env.GOOGLE_SHEET_TEAM_CSV_URL) {
  if (!url) return { skipped: 'GOOGLE_SHEET_TEAM_CSV_URL is not set' };
  await connectDB();
  const settings = await Settings.getMain();
  if (settings.integrations?.sheetSyncPaused) return { skipped: 'sync is paused' };
  const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(20000) });
  const text = await res.text();
  if (!res.ok || /^\s*<(!doctype|html)/i.test(text)) throw new Error('The sheet could not be read. Share it as "Anyone with the link can view".');
  const [head, ...rows] = parseCsv(text.replace(/^\uFEFF/, ''));
  const h = head.map((x) => x.trim().toLowerCase());
  let nameCol = find(h, ['full name', 'your name']); if (nameCol < 0) nameCol = h.indexOf('name');
  const col = { name: nameCol, team: find(h, ['team']), designation: find(h, ['position', 'designation', 'role']), linkedin: find(h, ['linkedin']), github: find(h, ['github']), photo: find(h, ['photo']), time: find(h, ['timestamp']) };
  if (col.name < 0) throw new Error('No "Full Name" column found in the sheet.');
  const out = { created: 0, updated: 0, unchanged: 0, skipped: 0 };
  for (const r of rows) {
    const get = (i) => (i < 0 ? '' : String(r[i] ?? '').trim());
    const name = get(col.name).replace(/\s+/g, ' ');
    if (!name) { out.skipped += 1; continue; }
    try {
      // eslint-disable-next-line no-await-in-loop
      const result = await upsertTeamMember({ name, team: get(col.team), designation: get(col.designation), linkedin: get(col.linkedin), github: get(col.github), photoUrl: get(col.photo) }, toDate(get(col.time)));
      out[result] = (out[result] || 0) + 1;
    } catch (e) { out.skipped += 1; console.warn(`Team sheet sync: skipped "${name}": ${e.message}`); }
  }
  return out;
}

/** Run once shortly after start-up, then every few minutes. A failure is only logged. */
export function startTeamSheetSync() {
  if (!process.env.GOOGLE_SHEET_TEAM_CSV_URL) return;
  const run = async () => {
    try { const r = await syncTeamFromSheet(); if (r.created || r.updated) console.log('Team sheet sync:', JSON.stringify(r)); } catch (e) { console.error('Team sheet sync failed:', e.message); }
  };
  setTimeout(run, 15000).unref?.();
  setInterval(run, Math.max(2, Number(process.env.TEAM_SYNC_MINUTES) || 5) * 60 * 1000).unref?.();
}

/**
 * For hosts that can't run a timer (Vercel): called when the public Team page is requested. At most one check per
 * TEAM_SYNC_MINUTES, and never longer than a few seconds. Errors are only logged.
 */
let lastCheck = 0;
export async function syncTeamIfDue() {
  if (!process.env.GOOGLE_SHEET_TEAM_CSV_URL) return;
  const every = Math.max(2, Number(process.env.TEAM_SYNC_MINUTES) || 5) * 60 * 1000;
  if (Date.now() - lastCheck < every) return;
  lastCheck = Date.now();
  try {
    await Promise.race([syncTeamFromSheet(), new Promise((resolve) => setTimeout(resolve, 8000))]);
  } catch (e) { console.error('Team sheet sync failed:', e.message); }
}

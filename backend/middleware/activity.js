import { AdminActivity } from '../models/AdminActivity.js';
import { Admin } from '../models/Admin.js';
import { Application } from '../models/Application.js';
import { Event } from '../models/Event.js';
import { Media } from '../models/Media.js';
import { Message } from '../models/Message.js';
import { Position } from '../models/Position.js';
import { Registration } from '../models/Registration.js';
import { Settings } from '../models/Settings.js';
import { Sponsor } from '../models/Sponsor.js';
import { TeamMember } from '../models/TeamMember.js';

/* Activity log for Super Admins (Admin users > Activity). Every save, edit or delete that succeeds anywhere in the
   admin panel is recorded here, plus CSV exports and ID card downloads. Nothing is read from the request body except
   a few known fields, and values of anything that looks like a password or key are never stored.
   The entry is written before the response goes out, because on Vercel the function can stop once it has replied. */

const ID = /^[a-f0-9]{24}$/i;

// Which record an id in the address points at: [model, its name field, what to call it in a sentence]
const MODELS = {
  events: [Event, 'title', 'event'],
  registrations: [Registration, 'name', 'registration of'],
  team: [TeamMember, 'name', 'team member'],
  cards: [TeamMember, 'name', 'ID card for'],
  sponsors: [Sponsor, 'name', 'sponsor'],
  messages: [Message, 'name', 'message from'],
  media: [Media, 'filename', 'image'],
  users: [Admin, 'name', 'admin account'],
  'recruitment/positions': [Position, 'title', 'position'],
  'recruitment/applications': [Application, 'name', 'application from'],
};
const PLURAL = { team: 'team members', sponsors: 'sponsors', 'recruitment/positions': 'positions' };
const SECTIONS = ['events', 'registrations', 'team', 'cards', 'sponsors', 'settings', 'recruitment', 'messages', 'media', 'users'];
const SETTINGS_NAMES = { general: 'General', homepage: 'Homepage', community: 'Community', social: 'Social links', seo: 'SEO', recruitment: 'Recruitment', integrations: 'Google Sheet sync' };

// Never shown as a change: bookkeeping, counters and anything secret
const SKIP = new Set(['_id', '__v', 'id', 'createdAt', 'updatedAt', 'lastChange', 'passwordHash', 'tokenVersion', 'lastActiveAt',
  'lastLoginAt', 'resetTokenHash', 'resetTokenExpires', 'counts', 'oldSlugs', 'downloads', 'lastDownloadAt', 'key']);
const SECRET = /password|secret|token|hash|apikey|api_key|privatekey|credential/i;

/** Settings that a request changes: the Settings page, the recruitment open/close switch, the Google Sheet switch. */
function settingsPart(seg, method) {
  if (seg[0] === 'settings' && seg[1] && method === 'PUT') return seg[1];
  if (seg[0] === 'recruitment' && seg[1] === 'status') return 'recruitment';
  if (seg[0] === 'registrations' && seg[1] === 'sheet-sync') return 'integrations';
  return null;
}

/** What a request is about, or null if it isn't recorded (every read except exports). */
function resolve(req) {
  // Lower-cased like Express's own (case-insensitive) routing, so /Events/... can't slip past the log
  const seg = req.path.toLowerCase().split('/').filter(Boolean);
  const section = seg[0];
  if (!SECTIONS.includes(section)) return null;
  const last = seg[seg.length - 1];
  if (req.method === 'GET' && last !== 'export') return null;
  if (!['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return null;
  let key = section; let rest = seg.slice(1);
  if (section === 'recruitment' && ['positions', 'applications'].includes(seg[1])) { key = `recruitment/${seg[1]}`; rest = seg.slice(2); }
  const id = rest.find((s) => ID.test(s)) || null;
  const op = rest.filter((s) => !ID.test(s)).pop() || null; // publish, issue, export, reorder...
  return { section, key, id, op, settings: settingsPart(seg, req.method) };
}

async function snapshot(t) {
  if (t.settings) return (await Settings.findOne({ key: 'main' }).lean())?.[t.settings] || {};
  const m = MODELS[t.key];
  return t.id && m ? m[0].findById(t.id).lean() : null;
}

const isPlain = (v) => !!v && v.constructor === Object;
const isImage = (v) => isPlain(v) && 'url' in v;
const words = (k) => k.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').toLowerCase();
const PROPER = { linkedin: 'LinkedIn', github: 'GitHub', seo: 'SEO', url: 'URL', cta: 'CTA', whatsapp: 'WhatsApp' };
const fieldName = (path) => {
  const s = path.split('.').map((k) => PROPER[k.toLowerCase()] || words(k)).join(' › ');
  return s.charAt(0).toUpperCase() + s.slice(1);
};

function flat(obj, prefix = '', depth = 0, out = {}) {
  for (const [k, v] of Object.entries(obj || {})) {
    if (SKIP.has(k)) continue;
    const path = prefix ? `${prefix}.${k}` : k;
    if (isPlain(v) && !isImage(v) && depth < 2) flat(v, path, depth + 1, out);
    else out[path] = v;
  }
  return out;
}

const cut = (s, n = 160) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
function show(v) {
  if (v === null || v === undefined || v === '') return '(empty)';
  if (v instanceof Date) return v.toLocaleString('en-GB', { timeZone: 'Asia/Karachi', dateStyle: 'medium', timeStyle: 'short' });
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (isImage(v)) return v.url ? 'image set' : '(empty)';
  if (Array.isArray(v)) {
    if (!v.length) return '(empty)';
    return v.every((x) => ['string', 'number'].includes(typeof x)) ? cut(v.join(', ')) : `${v.length} item${v.length === 1 ? '' : 's'}`;
  }
  if (typeof v === 'object' && v._bsontype !== 'ObjectId' && v.constructor?.name !== 'ObjectId') return cut(JSON.stringify(v));
  return cut(String(v));
}
const same = (a, b) => JSON.stringify(isImage(a) ? a.url : a ?? null) === JSON.stringify(isImage(b) ? b.url : b ?? null);

/** Field-by-field differences, at most 25. */
export function diff(before, after) {
  const a = flat(before); const b = flat(after);
  const out = [];
  for (const path of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (same(a[path], b[path])) continue;
    const secret = SECRET.test(path);
    const changedImage = isImage(a[path]) && isImage(b[path]) && a[path].url && b[path].url;
    out.push({
      field: fieldName(path),
      from: secret ? '(hidden)' : show(a[path]),
      to: secret ? '(hidden)' : changedImage ? 'new image' : show(b[path]),
    });
    if (out.length === 25) break;
  }
  return out;
}

/** [action, sentence] for the entry. */
function describe(t, method, name, body) {
  const noun = MODELS[t.key]?.[2] || 'item';
  const n = name ? ` ${name}` : '';
  switch (t.op) {
    case 'publish': return ['published', `Published event${n}`];
    case 'unpublish': return ['unpublished', `Moved event${n} back to draft`];
    case 'mark-upcoming': return ['updated', `Marked event${n} as upcoming`];
    case 'mark-completed': return ['updated', `Marked event${n} as completed`];
    case 'registration': return ['updated', `Changed registration settings for event${n}`];
    case 'issue': return ['issued', `Issued ID card for${n}`];
    case 'revoke': return ['revoked', `Revoked ID card for${n}`];
    case 'issue-all': case 'issue-selected': { const c = body?.issued ?? 0; return ['issued', `Issued ${c} ID card${c === 1 ? '' : 's'}`]; }
    case 'downloads': return ['downloaded', `Downloaded ID card for${n}`];
    case 'reorder': return ['reordered', `Reordered ${PLURAL[t.key] || 'items'}`];
    case 'export': return ['exported', `Exported ${t.key === 'registrations' ? 'registrations' : 'applications'} (CSV)`];
    case 'upload': return ['created', `Uploaded image${n}`];
    case 'replace': return ['updated', `Replaced image${n}`];
    case 'payment': return ['updated', `Changed payment for registration of${n}`];
    case 'confirm-all': return ['updated', `Confirmed all payments for event${n}`];
    case 'sheet-sync': return ['updated', `${body?.paused ? 'Paused' : 'Resumed'} Google Sheet sync`];
    case 'status':
      if (t.key === 'recruitment') return ['updated', 'Changed recruitment status'];
      return ['updated', `Changed status of ${noun}${n}`];
    default: break;
  }
  if (t.settings) return ['updated', `Edited ${SETTINGS_NAMES[t.settings] || words(t.settings)} settings`];
  const action = method === 'POST' ? 'created' : method === 'DELETE' ? 'deleted' : 'updated';
  return [action, `${{ created: 'Added', updated: 'Edited', deleted: 'Deleted' }[action]} ${noun}${n}`];
}

function summaryOf(t, req, body) {
  if (t.op === 'downloads') return req.body?.layout === 'wide' ? 'Wide card' : 'Portrait card';
  if (t.op === 'confirm-all' && typeof body?.updated === 'number') return `${body.updated} payment${body.updated === 1 ? '' : 's'} marked paid`;
  if (t.op === 'issue-selected' && body?.skipped) {
    const s = body.skipped; const parts = [];
    if (s.already) parts.push(`${s.already} already had one`);
    if (s.revoked) parts.push(`${s.revoked} revoked`);
    if (s.hidden) parts.push(`${s.hidden} hidden`);
    return parts.length ? `Skipped: ${parts.join(', ')}` : undefined;
  }
  if (t.key === 'events' && req.method === 'DELETE' && req.query.force === 'true') return 'Deleted with its registrations';
  return undefined;
}

async function write(req, res, t, before, body) {
  const extra = res.locals.activity || {};
  const nameField = MODELS[t.key]?.[1];
  const after = req.method !== 'DELETE' && t.op !== 'downloads' && (t.settings || t.id) ? await snapshot(t) : null;
  const changes = before && after ? diff(before, after) : [];
  // Saved without changing anything (or published something already published): nothing to record
  if (['PUT', 'PATCH'].includes(req.method) && before && after && !changes.length) return;

  let name = extra.item?.name ?? (nameField && (after?.[nameField] ?? before?.[nameField] ?? body?.[nameField])); // an edit shows the new name
  let itemId = t.id || extra.item?.id || (ID.test(String(body?._id || body?.id || '')) ? String(body._id || body.id) : null);
  if (t.op === 'confirm-all' && ID.test(String(req.body?.event || ''))) {
    itemId = req.body.event;
    name = (await Event.findById(itemId).select('title').lean())?.title;
  }
  if (t.settings) itemId = null;
  const [action, title] = describe(t, req.method, name, body);
  await AdminActivity.create({
    by: { id: req.admin._id, name: req.admin.name, email: req.admin.email },
    section: t.section, action, title,
    ...(itemId ? { item: { id: itemId, name: name || undefined } } : {}),
    summary: extra.summary || summaryOf(t, req, body),
    changes,
  });
}

/** Mount after requireAuth on the admin router. */
export function recordActivity(req, res, next) {
  const t = req.admin ? resolve(req) : null;
  if (!t) return next();
  return (async () => {
    let before = null;
    try { before = await snapshot(t); } catch { /* the request still goes ahead; the entry just has no "before" */ }
    let body;
    const json = res.json;
    res.json = function captureJson(b) { body = b; return json.call(this, b); };
    const send = res.send;
    let done = false;
    res.send = function sendAfterLogging(payload) {
      if (done || res.statusCode >= 400) return send.call(this, payload);
      done = true;
      write(req, res, t, before, body)
        .catch((e) => console.error('Activity log failed:', e.message))
        .finally(() => send.call(this, payload));
      return this;
    };
    next();
  })();
}

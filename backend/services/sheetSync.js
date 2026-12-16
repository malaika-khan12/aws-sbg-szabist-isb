import { Registration } from '../models/Registration.js';
import { prettyTicketCode } from './tickets.js';
import { deptName } from './registrations.js';

/**
 * Copies registrations into a Google Sheet, one tab per event, via the Apps Script in
 * scripts/registration-sheet-export.gs (deployed as a web app in that sheet).
 *
 * Settings on the API: SHEET_EXPORT_URL (the web app's /exec address) and SHEET_EXPORT_SECRET (the same value as
 * EXPORT_SECRET in the script's properties). Without both, nothing is sent.
 *
 * A sync never blocks or breaks the site: it waits at most a few seconds and a failure is only logged. The admin's
 * "Sync to sheet" button sends everyone again, which also repairs anything missed.
 */
export const sheetExportConfigured = () => !!(process.env.SHEET_EXPORT_URL && process.env.SHEET_EXPORT_SECRET);

const iso = (d) => (d ? new Date(d).toISOString() : '');

/** One sheet row. `id` is the key the script matches on, so a person's row is updated rather than added again. */
export function toRow(r) {
  return {
    id: String(r._id),
    event: r.event?.title || '',
    registeredAt: iso(r.createdAt),
    name: r.name,
    email: r.email,
    phone: r.phone,
    registrationNumber: r.universityId,
    department: deptName(r.department),
    semester: r.semester,
    skillLevel: r.skillLevel,
    laptop: r.bringingLaptop,
    szabistWifi: r.szabistWifi || '',
    feeDue: r.feeDue || '',
    receipt: r.receipt ? 'Uploaded' : r.paymentMethod === 'Cash' ? 'Cash' : '',
    payment: r.status === 'waitlisted' ? 'Waitlist' : r.paid ? 'Paid' : 'Not verified',
    confirmationEmail: iso(r.mail?.receivedAt),
    ticketEmailed: iso(r.mail?.ticketAt),
    ticketId: r.ticketCode ? prettyTicketCode(r.ticketCode) : '',
    checkedIn: iso(r.checkedInAt),
    emailProblem: r.mail?.error || '',
  };
}

async function post(body) {
  const res = await fetch(process.env.SHEET_EXPORT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret: process.env.SHEET_EXPORT_SECRET, ...body }),
    redirect: 'follow', // Apps Script answers through a redirect to googleusercontent.com
    signal: AbortSignal.timeout(body.rows?.length > 1 ? 25000 : 6000),
  });
  const text = await res.text();
  let out = null;
  try { out = JSON.parse(text); } catch { /* not JSON: an Apps Script error page */ }
  if (!res.ok || !out?.ok) throw new Error(out?.error || `Sheet answered ${res.status}`);
  return out;
}

const loadRows = (filter) => Registration.find(filter).sort({ createdAt: 1 }).populate('event', 'title').lean();

/** Add or update these registrations' rows. Safe to call anywhere: it never throws. */
export async function syncToSheet(ids) {
  if (!sheetExportConfigured()) return;
  try {
    const list = (Array.isArray(ids) ? ids : [ids]).filter(Boolean);
    if (!list.length) return;
    const rows = (await loadRows({ _id: { $in: list } })).map(toRow);
    if (rows.length) await post({ action: 'upsert', rows });
  } catch (err) {
    console.error('Sheet sync failed:', err.message);
  }
}

/** Remove a deleted registration's row. Never throws. */
export async function removeFromSheet(reg) {
  if (!sheetExportConfigured() || !reg) return;
  try {
    const title = reg.event?.title || (await Registration.db.model('Event').findById(reg.event).select('title').lean())?.title || '';
    await post({ action: 'delete', rows: [{ id: String(reg._id), event: title }] });
  } catch (err) {
    console.error('Sheet sync (delete) failed:', err.message);
  }
}

/** Send every registration of one event (or all events), in batches. For the admin's "Sync to sheet" button. */
export async function syncAllToSheet(eventId) {
  if (!sheetExportConfigured()) {
    const e = new Error('The Google Sheet isn’t connected yet: SHEET_EXPORT_URL and SHEET_EXPORT_SECRET need to be set on the server.');
    e.status = 503; throw e;
  }
  const rows = (await loadRows(eventId ? { event: eventId } : {})).map(toRow);
  for (let i = 0; i < rows.length; i += 200) await post({ action: 'upsert', rows: rows.slice(i, i + 200) }); // eslint-disable-line no-await-in-loop
  return { synced: rows.length };
}

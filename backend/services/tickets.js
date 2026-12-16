import crypto from 'node:crypto';
import { Registration } from '../models/Registration.js';
import { AppError } from '../utils/AppError.js';
import { sendMail } from '../utils/mail.js';
import { ticketEmail } from '../utils/emails.js';
import qrcode from '../utils/vendor/qrcode.js';
import { syncToSheet } from './sheetSync.js';
import { attendeeCardFilename, attendeeCardPdf, hasAttendeeCard } from './attendeeCard.js';

// Ticket codes: 12 characters without look-alikes (no I, L, O, U, 0 or 1). About 5 x 10^17 possibilities, so a
// code can't be guessed; it is the ticket's address (/ticket/<code>) and what the QR holds. Shown as XXXX-XXXX-XXXX.
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ';
const newCode = () => Array.from(crypto.randomBytes(12), (b) => ALPHABET[b % ALPHABET.length]).join('');
export const tidyTicketCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export const isTicketCode = (c) => /^[2-9A-HJKMNP-TV-Z]{12}$/.test(c);
export const prettyTicketCode = (c) => c.match(/.{1,4}/g).join('-');

const SITE = () => (process.env.FRONTEND_URL || 'https://www.aws-sbg-szabist.vercel.app').trim().replace(/\/+$/, '');
export const ticketUrl = (code) => `${SITE()}/ticket/${code}`;

/** The registration's ticket code, created the first time it's needed and never changed after. */
export async function ensureTicketCode(id) {
  for (let tries = 0; tries < 5; tries += 1) {
    try {
      // eslint-disable-next-line no-await-in-loop
      const r = await Registration.findOneAndUpdate({ _id: id, ticketCode: { $exists: false } }, { $set: { ticketCode: newCode() } }, { new: true }).select('ticketCode').lean();
      if (r) return r.ticketCode;
      // eslint-disable-next-line no-await-in-loop
      return (await Registration.findById(id).select('ticketCode').lean())?.ticketCode;
    } catch (e) { if (e.code !== 11000) throw e; } // the same code twice: try another
  }
  throw new AppError('Could not create a ticket code. Please try again.', 500);
}

/** The QR as a GIF (the QR library's own encoder), for attaching to the email. */
function qrGif(text) {
  const qr = qrcode(0, 'M');
  qr.addData(text, 'Byte');
  qr.make();
  return Buffer.from(qr.createDataURL(8, 32).split(',')[1], 'base64');
}

/**
 * Emails the participant their ticket, and records the outcome on the registration.
 * Only for a paid, seated registration. Returns { sent: true } or { sent: false, error }.
 */
export async function sendTicket(regId) {
  const reg = await Registration.findById(regId).populate('event', 'title slug date startTime endTime venue');
  if (!reg) throw new AppError('Registration not found', 404);
  if (!reg.paid || reg.status === 'waitlisted') throw new AppError('Tick Paid first: tickets go only to confirmed, paid registrations', 409);
  const code = await ensureTicketCode(reg._id);
  const url = ticketUrl(code);
  try {
    const attachments = [{ filename: 'ticket-qr.gif', content: qrGif(url), cid: 'ticket-qr', contentType: 'image/gif' }];
    // The personalised "I'm attending" card, for events that have one
    const card = hasAttendeeCard(reg.event);
    if (card) attachments.push({ filename: attendeeCardFilename(reg), content: await attendeeCardPdf(reg), contentType: 'application/pdf' });
    const sent = await sendMail({
      to: reg.email,
      ...ticketEmail(reg, reg.event, { ticketId: prettyTicketCode(code), url, attendeeCard: card }),
      attachments,
    });
    if (!sent) throw new Error('Email is not set up on the server');
    await Registration.updateOne({ _id: reg._id }, { $set: { 'mail.ticketAt': new Date() }, $unset: { 'mail.error': 1, 'mail.ticketFailedAt': 1 } });
    await syncToSheet(reg._id);
    return { sent: true };
  } catch (err) {
    const error = String(err.message || err).slice(0, 300);
    await Registration.updateOne({ _id: reg._id }, { $set: { 'mail.error': error, 'mail.ticketFailedAt': new Date() } });
    await syncToSheet(reg._id);
    return { sent: false, error };
  }
}

/**
 * Sends tickets to an event's paid registrations that haven't had one, oldest first, for up to ~20 seconds
 * (a server request can't run for ever). The admin calls it again while `remaining` is above 0.
 * People whose last try failed are left for the Resend button, so one bad address can't stall the queue.
 */
export async function sendPendingTickets(eventId) {
  const due = { event: eventId, paid: true, status: { $ne: 'waitlisted' }, 'mail.ticketAt': { $exists: false }, 'mail.ticketFailedAt': { $exists: false } };
  const started = Date.now();
  let sent = 0; let failed = 0;
  while (Date.now() - started < 20000) {
    // eslint-disable-next-line no-await-in-loop
    const next = await Registration.findOne(due).sort({ createdAt: 1 }).select('_id').lean();
    if (!next) break;
    // eslint-disable-next-line no-await-in-loop
    const r = await sendTicket(next._id);
    if (r.sent) sent += 1; else failed += 1;
  }
  const remaining = await Registration.countDocuments(due);
  return { sent, failed, remaining };
}

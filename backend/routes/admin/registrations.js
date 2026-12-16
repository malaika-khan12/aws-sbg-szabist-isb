import { Router } from 'express';
import { z } from 'zod';
import { Event } from '../../models/Event.js';
import { Registration } from '../../models/Registration.js';
import { PaymentReceipt } from '../../models/PaymentReceipt.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { AppError } from '../../utils/AppError.js';
import { and, escapeRegex, paginate, searchFilter, sortParam, str } from '../../utils/query.js';
import { sendCSV, toCSV } from '../../utils/csv.js';
import { rebalance } from '../../services/registrations.js';
import { isTicketCode, sendPendingTickets, sendTicket, tidyTicketCode } from '../../services/tickets.js';
import { removeFromSheet, sheetExportConfigured, syncAllToSheet, syncToSheet } from '../../services/sheetSync.js';
import { Settings } from '../../models/Settings.js';
import { deptName, normalizeUniversityId, registerParticipant } from '../../services/registrations.js';
import { feeNow, needsReceipt } from '../../models/Event.js';

const router = Router();

// Google Sheet copy of registrations (website -> sheet). Whether it's connected, and "send everyone again".
router.get('/sheet-export', (req, res) => res.json({ configured: sheetExportConfigured() }));
router.post('/sheet-export/sync', asyncHandler(async (req, res) => {
  const { event } = z.object({ event: z.string().regex(/^[a-f0-9]{24}$/i).optional() }).strict().parse(req.body || {});
  try { res.json(await syncAllToSheet(event)); } catch (e) { throw new AppError(e.message, e.status || 502); }
}));

// Pause / resume the Google Sheet sync
router.get('/sheet-sync', asyncHandler(async (req, res) => {
  const s = await Settings.getMain();
  res.json({ paused: !!s.integrations?.sheetSyncPaused });
}));
router.put('/sheet-sync', asyncHandler(async (req, res) => {
  const { paused } = z.object({ paused: z.boolean() }).parse(req.body);
  const s = await Settings.getMain();
  await Settings.updateOne({ _id: s._id }, { $set: { 'integrations.sheetSyncPaused': paused } });
  res.json({ paused });
}));
const ci = (v) => new RegExp(`^${escapeRegex(v)}$`, 'i');

// Stored status tracks seat allocation. Confirmation also requires payment.
function serializeRegistration(registration) {
  const record = registration.toObject ? registration.toObject() : registration;
  return {
    ...record,
    paid: !!record.paid,
    status: record.status === 'waitlisted' ? 'waitlisted' : record.paid ? 'confirmed' : 'unconfirmed',
  };
}

function buildFilter(q) {
  const exact = {};
  const event = str(q.event); if (event) exact.event = event;
  const status = str(q.status);
  if (status === 'confirmed' || status === 'unconfirmed') {
    exact.status = { $ne: 'waitlisted' };
    exact.paid = status === 'confirmed' ? true : { $ne: true };
  } else if (status) exact.status = status;
  const dept = str(q.department); if (dept) exact.department = /^cse?$/i.test(dept) ? { $in: [ci('CS'), ci('CSE')] } : ci(dept); // CS also finds old CSE sign-ups
  const sem = str(q.semester); if (sem) exact.semester = ci(sem);
  return and(exact, searchFilter(q.q, ['name', 'email', 'universityId']));
}
const SORTABLE = ['createdAt', 'name', 'department', 'semester', 'paid'];

router.get('/', asyncHandler(async (req, res) => {
  const sort = sortParam(req.query, SORTABLE, { createdAt: -1 });
  if ('paid' in sort) sort.createdAt = -1; // paid first / unpaid first: newest sign-ups first within each
  const result = await paginate(Registration, buildFilter(req.query), req.query, {
    sort, populate: { path: 'event', select: 'title slug date' },
  });
  res.json({ ...result, items: result.items.map(serializeRegistration) });
}));

/** Totals for the boxes above the list: everyone registered (site form and Google Form) and how many have had their
    payment ticked in the admin. All events, or one with ?event=<id> (then also its capacity and seats left). */
router.get('/summary', asyncHandler(async (req, res) => {
  const id = str(req.query.event);
  const ev = id ? await Event.findById(id).select('title registration counts') : null;
  if (id && !ev) throw new AppError('Event not found', 404);
  const base = { status: { $ne: 'waitlisted' }, ...(ev ? { event: ev._id } : {}) };
  const [registered, paid] = await Promise.all([Registration.countDocuments(base), Registration.countDocuments({ ...base, paid: true })]);
  if (!ev) return res.json({ registered, paid });
  const max = ev.registration.maxParticipants;
  res.json({
    event: { id: ev._id, title: ev.title }, registered, paid, capacity: max || null, confirmed: ev.counts.confirmed, waitlisted: ev.counts.waitlisted,
    seatsLeft: max > 0 ? Math.max(0, max - ev.counts.confirmed) : null,
  });
}));

router.get('/export', asyncHandler(async (req, res) => {
  const rows = await Registration.find(buildFilter(req.query)).sort({ createdAt: 1 }).limit(20000).populate('event', 'title').lean();
  const csv = toCSV(rows, [
    { header: 'Event', value: (r) => r.event?.title }, { header: 'Status', value: (r) => serializeRegistration(r).status },
    { header: 'Payment', value: (r) => r.paid ? 'Paid' : 'Unpaid' },
    { header: 'Name', value: (r) => r.name }, { header: 'Email', value: (r) => r.email },
    { header: 'University ID', value: (r) => r.universityId }, { header: 'Department', value: (r) => deptName(r.department) },
    { header: 'Semester', value: (r) => r.semester }, { header: 'Phone', value: (r) => r.phone },
    { header: 'Bringing a Laptop?', value: (r) => r.bringingLaptop }, { header: 'Laptop on SZABIST internet', value: (r) => r.szabistWifi }, { header: 'Skill level', value: (r) => r.skillLevel },
    { header: 'Fee due', value: (r) => r.feeDue }, { header: 'Receipt', value: (r) => (r.receipt ? 'Uploaded' : r.paymentMethod === 'Cash' ? 'Cash' : '') },
    { header: 'Team name', value: (r) => r.team?.teamName }, { header: 'Team leader', value: (r) => r.team?.leaderName },
    { header: 'Project title', value: (r) => r.team?.projectTitle },
    { header: 'Team members', value: (r) => (r.team?.members || []).map((m) => `${m.name} <${m.email}>`).join('; ') },
    { header: 'Ticket emailed', value: (r) => r.mail?.ticketAt || '' }, { header: 'Checked in', value: (r) => r.checkedInAt || '' },
    { header: 'Registered at', value: (r) => r.createdAt },
  ]);
  const eventName = req.query.event && rows[0]?.event?.title;
  res.locals.activity = { summary: `${rows.length} row${rows.length === 1 ? '' : 's'}${eventName ? ` · ${eventName}` : ''}` };
  sendCSV(res, `registrations-${new Date().toISOString().slice(0, 10)}.csv`, csv);
}));

// The payment receipt a participant uploaded. Admins only, never cached: it can show bank details.
router.get('/:id/receipt', asyncHandler(async (req, res) => {
  const reg = await Registration.findById(req.params.id).select('receipt').lean();
  const file = reg?.receipt && await PaymentReceipt.findById(reg.receipt).lean();
  if (!file) throw new AppError('No receipt for this registration', 404);
  res.set({ 'Content-Type': file.contentType, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
  res.send(Buffer.from(file.data.buffer || file.data));
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const reg = await Registration.findById(req.params.id).populate('event', 'title slug date');
  if (!reg) throw new AppError('Registration not found', 404);
  res.json(serializeRegistration(reg));
}));

// Confirm all payments for one event: every registered person (not the waitlist) is marked paid
router.patch('/payments/confirm-all', asyncHandler(async (req, res) => {
  const { event } = z.object({ event: z.string().regex(/^[a-f0-9]{24}$/i, 'Choose an event') }).strict().parse(req.body);
  if (!(await Event.exists({ _id: event }))) throw new AppError('Event not found', 404);
  const ids = (await Registration.find({ event, status: { $ne: 'waitlisted' }, paid: { $ne: true } }).select('_id').lean()).map((x) => x._id);
  const r = await Registration.updateMany({ _id: { $in: ids } }, { $set: { paid: true } });
  await syncToSheet(ids);
  res.json({ updated: r.modifiedCount }); // the admin then calls /tickets/send-pending to email their tickets
}));

// Ticking Paid sends the ticket email the first time (never twice: Resend is separate). Unticking keeps the ticket's
// address but its page then shows "payment not confirmed", so it no longer gets anyone in.
router.patch('/:id/payment', asyncHandler(async (req, res) => {
  const { paid } = z.object({ paid: z.boolean() }).strict().parse(req.body);
  let reg = await Registration.findByIdAndUpdate(req.params.id, { $set: { paid } }, { new: true, runValidators: true });
  if (!reg) throw new AppError('Registration not found', 404);
  let ticket = null;
  if (paid && reg.status !== 'waitlisted' && !reg.mail?.ticketAt) {
    ticket = await sendTicket(reg._id); // also updates the sheet
    reg = await Registration.findById(reg._id);
  } else await syncToSheet(reg._id);
  res.json({ _id: reg._id, paid: reg.paid, status: serializeRegistration(reg).status, mail: reg.mail, ticketCode: reg.ticketCode, ticket });
}));

// Tickets for everyone paid in one event who hasn't had one yet (after "Confirm all payments"). Call again while remaining > 0.
router.post('/tickets/send-pending', asyncHandler(async (req, res) => {
  const { event } = z.object({ event: z.string().regex(/^[a-f0-9]{24}$/i, 'Choose an event') }).strict().parse(req.body);
  res.json(await sendPendingTickets(event));
}));

// Send (or send again) one person's ticket
router.post('/:id/send-ticket', asyncHandler(async (req, res) => {
  const r = await sendTicket(req.params.id);
  const reg = await Registration.findById(req.params.id).select('mail ticketCode').lean();
  if (!r.sent) throw new AppError(`The ticket email could not be sent: ${r.error}`, 502);
  res.json({ ...r, mail: reg.mail, ticketCode: reg.ticketCode });
}));

// Door check-in: an admin scans the QR, the ticket page calls this. Checking in twice keeps the first time.
router.post('/tickets/:code/check-in', asyncHandler(async (req, res) => {
  const code = tidyTicketCode(req.params.code);
  if (!isTicketCode(code)) throw new AppError('Ticket not found', 404);
  const reg = await Registration.findOne({ ticketCode: code }).select('name paid status checkedInAt');
  if (!reg) throw new AppError('Ticket not found', 404);
  if (!reg.paid || reg.status === 'waitlisted') throw new AppError('This ticket’s payment is not confirmed', 409);
  // One atomic update, so two scans of the same ticket at the same moment can't both let someone in
  const first = await Registration.findOneAndUpdate(
    { _id: reg._id, checkedInAt: null }, { $set: { checkedInAt: new Date(), checkedInBy: req.admin?._id } }, { new: true },
  ).select('checkedInAt');
  if (first) await syncToSheet(reg._id);
  res.locals.activity = { summary: `${reg.name} checked in` };
  res.json({ checkedInAt: first ? first.checkedInAt : reg.checkedInAt, already: !first });
}));

// Correct a participant's details (e.g. a mistyped email). The same rules as the sign-up form: personal email,
// and one sign-up per email and per registration number in each event. The ticket is not re-sent automatically.
const editSchema = z.object({
  name: z.string().transform((x) => x.replace(/\s+/g, ' ').trim()).pipe(z.string().min(2, 'Enter the full name').max(120)),
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(200)
    .refine((e) => !/@szabist-isb\.pk$/i.test(e), 'Use a personal email, not a university (@szabist-isb.pk) email'),
  universityId: z.string().transform(normalizeUniversityId).pipe(z.string().min(3, 'Enter the registration number').max(40)),
  phone: z.string().trim().max(30).default(''),
  department: z.string().trim().max(60).transform(deptName).default(''),
  semester: z.string().trim().max(20).default(''),
  skillLevel: z.enum(['', 'Beginner', 'Intermediate', 'Advanced']).default(''),
  bringingLaptop: z.enum(['', 'Yes', 'No']).default(''),
  szabistWifi: z.enum(['', 'Yes', 'No']).default(''),
}).partial().strict();

// Add someone by hand, e.g. they paid in cash. Marked paid, and their ticket (with the attendee card) is emailed.
const addSchema = z.object({
  event: z.string().regex(/^[a-f0-9]{24}$/i, 'Choose an event'),
  name: z.string().transform((x) => x.replace(/\s+/g, ' ').trim()).pipe(z.string().min(2, 'Enter the full name').max(120)),
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(200)
    .refine((e) => !/@szabist-isb\.pk$/i.test(e), 'Use a personal email, not a university (@szabist-isb.pk) email'),
  universityId: z.string().transform(normalizeUniversityId).pipe(z.string().min(3, 'Enter the registration number').max(40)),
  phone: z.string().trim().max(30).default(''),
  department: z.string().trim().max(60).transform(deptName).default(''),
  semester: z.string().trim().max(20).default(''),
  skillLevel: z.enum(['', 'Beginner', 'Intermediate', 'Advanced']).default(''),
  bringingLaptop: z.enum(['', 'Yes', 'No']).default(''),
  szabistWifi: z.enum(['', 'Yes', 'No']).default(''),
  sendTicket: z.boolean().default(true),
}).strict();

router.post('/', asyncHandler(async (req, res) => {
  const { event, sendTicket: send, ...data } = addSchema.parse(req.body);
  const ev = await Event.findById(event);
  if (!ev) throw new AppError('Event not found', 404);
  const reg = await registerParticipant(ev, {
    ...data, paid: true, paymentMethod: 'Cash', addedBy: req.admin?.name || '', ...(needsReceipt(ev) ? { feeDue: feeNow(ev) } : {}),
  }, { byAdmin: true });
  const ticket = send ? await sendTicket(reg._id) : null; // also updates the sheet
  if (!send) await syncToSheet(reg._id);
  const fresh = await Registration.findById(reg._id).populate('event', 'title slug date');
  res.status(201).json({ ...serializeRegistration(fresh), ticket });
}));

router.put('/:id', asyncHandler(async (req, res) => {
  const data = editSchema.parse(req.body);
  const reg = await Registration.findById(req.params.id);
  if (!reg) throw new AppError('Registration not found', 404);
  const others = { event: reg.event, _id: { $ne: reg._id } };
  if (data.email && data.email !== reg.email && (await Registration.exists({ ...others, email: data.email }))) {
    throw new AppError('Another registration for this event already uses this email', 409);
  }
  if (data.universityId && data.universityId !== reg.universityId && (await Registration.exists({ ...others, universityId: data.universityId }))) {
    throw new AppError('Another registration for this event already uses this registration number', 409);
  }
  const emailChanged = Boolean(data.email && data.email !== reg.email);
  reg.set(data);
  await reg.save();
  await syncToSheet(reg._id);
  const fresh = await Registration.findById(reg._id).populate('event', 'title slug date');
  res.json({ ...serializeRegistration(fresh), emailChanged });
}));

router.patch('/:id/status', asyncHandler(async (req, res) => {
  const { status } = z.object({ status: z.enum(['confirmed', 'waitlisted']) }).parse(req.body);
  const reg = await Registration.findByIdAndUpdate(req.params.id, { status }, { new: true });
  if (!reg) throw new AppError('Registration not found', 404);
  await rebalance(reg.event);
  await syncToSheet(reg._id);
  res.json(serializeRegistration(await Registration.findById(reg._id)));
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const reg = await Registration.findByIdAndDelete(req.params.id);
  if (!reg) throw new AppError('Registration not found', 404);
  if (reg.receipt) await PaymentReceipt.deleteOne({ _id: reg.receipt });
  await removeFromSheet(reg);
  await rebalance(reg.event); // frees the seat, promotes first waitlisted person
  res.json({ deleted: true });
}));

export default router;

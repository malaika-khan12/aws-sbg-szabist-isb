import sharp from 'sharp';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { Event, feeNow, needsReceipt } from '../models/Event.js';
import { PaymentReceipt } from '../models/PaymentReceipt.js';
import multer from 'multer';
import { sendMail } from '../utils/mail.js';
import { registrationReceived } from '../utils/emails.js';
import { syncToSheet } from '../services/sheetSync.js';
import { isTicketCode, prettyTicketCode, tidyTicketCode } from '../services/tickets.js';
import { Registration } from '../models/Registration.js';
import { TeamMember } from '../models/TeamMember.js';
import { Sponsor } from '../models/Sponsor.js';
import { Settings } from '../models/Settings.js';
import { Position } from '../models/Position.js';
import { Application } from '../models/Application.js';
import { Message } from '../models/Message.js';
import { MediaFile } from '../models/MediaFile.js';
import { eventIcs } from '../utils/calendar.js';
import { MESSAGE_TYPES, TEAM_CATEGORIES } from '../config/constants.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import { and, paginate, searchFilter, str } from '../utils/query.js';
import { syncTeamIfDue } from '../services/teamSheetSync.js';
import { deptName, normalizeUniversityId, registerParticipant, serializeEvent } from '../services/registrations.js';

const router = Router();
router.use((req, res, next) => { res.set('Cache-Control', 'no-cache'); next(); }); // admin edits show up immediately

const formLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Too many submissions from this network. Please try again later.' },
});

// Event sign-ups get their own, higher limit: a whole class on campus Wi-Fi shares one network address
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, limit: 150, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Too many sign-ups from this network. Please try again in a few minutes.' },
});

const recruitmentOpen = (s) => !!s.recruitment.open && (!s.recruitment.deadline || s.recruitment.deadline > new Date());

// ---------- Site settings (homepage, community, socials, SEO, footer) ----------
// Images stored in the database (used when Cloudinary isn't connected)
router.get('/media/:id', asyncHandler(async (req, res) => {
  if (!/^[a-f0-9]{24}$/i.test(req.params.id)) throw new AppError('Not found', 404);
  const f = await MediaFile.findById(req.params.id).lean();
  if (!f) throw new AppError('Not found', 404);
  // A stored file never changes under its id, so browsers and Vercel's edge can keep it for a year.
  const headers = { 'Cache-Control': 'public, max-age=31536000, immutable', 'CDN-Cache-Control': 'public, max-age=31536000', 'Cross-Origin-Resource-Policy': 'cross-origin', 'Access-Control-Allow-Origin': '*', 'X-Content-Type-Options': 'nosniff' };
  let body = Buffer.from(f.data.buffer || f.data);
  let type = f.contentType;
  // ?w=300|400|800|1200|1600 returns a smaller WebP copy (images only; SVG and GIF are sent as stored).
  // Add &fmt=jpg for a JPEG copy instead: link previews (WhatsApp, LinkedIn) read JPEG most reliably.
  const w = Number(req.query.w);
  if ([300, 400, 800, 1200, 1600].includes(w) && /^image\/(png|jpe?g|webp)$/.test(type)) {
    try {
      const resized = sharp(body).rotate().resize({ width: w, withoutEnlargement: true });
      if (req.query.fmt === 'jpg') {
        body = await resized.flatten({ background: '#ffffff' }).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
        type = 'image/jpeg';
      } else {
        body = await resized.webp({ quality: 80 }).toBuffer();
        type = 'image/webp';
      }
    } catch { /* fall back to the original */ }
  }
  res.set({ ...headers, 'Content-Type': type });
  res.send(body);
}));

router.get('/settings', asyncHandler(async (req, res) => {
  const s = await Settings.findOne({ key: 'main' })
    .populate('homepage.featuredEvent', 'title slug poster banner date startTime venue category phase')
    .populate('homepage.highlights', 'title slug poster date category recap');
  const doc = (s || (await Settings.getMain())).toObject();
  res.json({ ...doc, communityUrl: doc.community?.whatsappUrl || null, recruitmentOpen: recruitmentOpen(doc) });
}));

// ---------- Events ----------
router.get('/events', asyncHandler(async (req, res) => {
  const exact = { status: 'published' };
  ['phase', 'category'].forEach((f) => { const v = str(req.query[f]); if (v) exact[f] = v; });
  const sort = exact.phase === 'upcoming' ? { date: 1 } : { date: -1 };
  const r = await paginate(Event, and(exact, searchFilter(req.query.q, ['title', 'venue'])), req.query, {
    sort, defLimit: 12, select: '-agenda -gallery -recap -extraInfo -speakers -judges -mentors -winners -organisers',
  });
  res.json({ ...r, items: r.items.map(serializeEvent) });
}));

/** The event as a calendar file. A real download link (not a page-made data: link) so iPhone Safari offers "Add to Calendar". */
router.get('/events/:slug/calendar.ics', asyncHandler(async (req, res) => {
  const ev = await Event.findOne({ slug: req.params.slug, status: 'published' }).select('title slug date startTime endTime venue').lean();
  if (!ev) throw new AppError('Event not found', 404);
  const ics = eventIcs(ev, `https://aws-sbg-szabist.vercel.app/events/${ev.slug}`);
  if (!ics) throw new AppError('This event has no date yet', 404);
  res.set({ 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': `inline; filename="${ev.slug}.ics"`, 'Cache-Control': 'public, max-age=300' });
  res.send(ics);
}));

router.get('/events/:slug', asyncHandler(async (req, res) => {
  const ev = await Event.findOne({ slug: req.params.slug, status: 'published' }).populate('sponsors', 'name logo website category')
    .populate({ path: 'organisers', match: { active: true }, select: 'name slug designation category photo' });
  if (!ev) throw new AppError('Event not found', 404);
  const out = serializeEvent(ev);
  // Organisers: public card details only (photo URL, no storage ids); members who left the team drop out
  out.organisers = (out.organisers || []).filter(Boolean).map((m) => ({ _id: m._id, name: m.name, slug: m.slug, designation: m.designation, category: m.category, photo: m.photo?.url ? { url: m.photo.url } : null }));
  res.json(out);
}));

const person = z.object({ name: z.string().trim().min(1).max(120), email: z.string().trim().email() });
// A person's name and nothing else: it goes into the confirmation email, so no links or messages ride along
const NAME = /^\p{L}[\p{L}\p{M} .'-]{1,79}$/u;
const registerSchema = z.object({
  name: z.string().transform((x) => x.replace(/\s+/g, ' ').trim()).pipe(z.string().regex(NAME, 'Use letters only in your name')), // pasted no-break spaces or tabs become one space
  email: z.string().trim().email().max(200),
  universityId: z.string().transform(normalizeUniversityId).pipe(z.string().min(3).max(40)), // "2512 001" is 2512001
  department: z.string().trim().max(120).optional().default('').transform(deptName), // CS, not CSE
  semester: z.string().trim().max(20).optional().default(''),
  phone: z.string().trim().max(30).optional().default(''),
  team: z.object({
    teamName: z.string().trim().min(2).max(120), leaderName: z.string().trim().max(120).optional(),
    projectTitle: z.string().trim().max(200).optional().default(''), members: z.array(person).max(10).default([]),
  }).optional(),
  skillLevel: z.enum(['Beginner', 'Intermediate', 'Advanced']).optional(),
  bringingLaptop: z.enum(['Yes', 'No']).optional(),
  szabistWifi: z.enum(['Yes', 'No']).optional(),
  consent: z.enum(['true', 'on']).optional(), // "I agree to my details being used for event communication"
  website: z.string().optional(), // honeypot — real users leave this empty
});

// The form checks step 1 (email and registration number) before the visitor fills in the rest and pays.
// To keep it from being used to probe who is attending: both a well-formed email and a registration number are
// required together, and each network gets only 10 checks per 15 minutes (a real visitor needs one or two).
const checkLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many checks from this network. Please try again in a few minutes.' } });
const checkSchema = z.object({
  email: z.string().trim().email().max(200),
  universityId: z.string().max(40).transform(normalizeUniversityId).pipe(z.string().regex(/^\d{4,12}$/)),
});
router.post('/events/:slug/check', checkLimiter, asyncHandler(async (req, res) => {
  const parsed = checkSchema.safeParse(req.body || {});
  if (!parsed.success) throw new AppError('Enter a valid email and registration number', 400);
  const { email, universityId } = parsed.data;
  const ev = await Event.findOne({ slug: req.params.slug, status: 'published' }).select('_id').lean();
  if (!ev) throw new AppError('Event not found', 404);
  const [emailTaken, universityIdTaken] = await Promise.all([
    Registration.exists({ event: ev._id, email: email.toLowerCase() }),
    Registration.exists({ event: ev._id, universityId }),
  ]);
  res.json({ emailTaken: Boolean(emailTaken), universityIdTaken: Boolean(universityIdTaken) });
}));

// The registration form sends multipart (fields + a "receipt" image) when the event has a fee; team events send JSON.
const receiptUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 6 * 1024 * 1024, files: 1, fields: 30 },
  fileFilter: (req, file, cb) => (/^image\/(jpeg|png|webp|heic|heif)$/.test(file.mimetype)
    ? cb(null, true) : cb(new AppError('The receipt must be a photo or screenshot (JPEG, PNG or WebP)', 400))),
}).single('receipt');
const parseReceipt = (req, res, next) => receiptUpload(req, res, (err) => {
  if (err?.code === 'LIMIT_FILE_SIZE') return next(new AppError('The receipt image is too large (6 MB at most)', 400));
  return next(err);
});

/** Re-encode the upload as a plain JPEG: drops anything that isn't image data and keeps each receipt small. */
async function cleanReceipt(file) {
  try {
    const data = await sharp(file.buffer).rotate().resize({ width: 1600, height: 2400, fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' }).jpeg({ quality: 80, mozjpeg: true }).toBuffer();
    return { data, contentType: 'image/jpeg', bytes: data.length };
  } catch {
    throw new AppError('We could not read that receipt image. Try a screenshot in JPEG or PNG.', 400);
  }
}

router.post('/events/:slug/register', registerLimiter, parseReceipt, asyncHandler(async (req, res) => {
  const { website, consent, ...data } = registerSchema.parse(req.body);
  if (website) return res.status(201).json({ ok: true }); // silently drop bots
  const ev = await Event.findOne({ slug: req.params.slug, status: 'published' });
  if (!ev) throw new AppError('Event not found', 404);
  if (consent) data.consentAt = new Date();
  if (!ev.isTeamEvent) { // the registration form sends a Pakistani mobile number as +923XXXXXXXXX
    if (!consent) throw new AppError('Please agree to the privacy note to register', 400);
    if (/@szabist-isb\.pk$/i.test(data.email)) throw new AppError('Use your personal email, not your university (@szabist-isb.pk) email', 400);
    if (data.bringingLaptop !== 'Yes') throw new AppError('A laptop is required for this workshop', 400);
    if (!data.szabistWifi) throw new AppError('Tell us whether your laptop is connected to SZABIST internet', 400);
    data.phone = data.phone.replace(/[\s-]/g, '');
    if (!/^\+923\d{9}$/.test(data.phone)) throw new AppError('Enter a valid mobile number, like 3001234567', 400);
  }
  if (needsReceipt(ev)) data.feeDue = feeNow(ev);
  let receipt = null;
  if (needsReceipt(ev) && !ev.isTeamEvent) {
    if (!req.file) throw new AppError('Upload your payment receipt to register', 400);
    receipt = await PaymentReceipt.create({ event: ev._id, ...(await cleanReceipt(req.file)) });
    data.receipt = receipt._id;
  }
  if (ev.isTeamEvent) {
    if (!data.team) throw new AppError('Team details are required for this event', 400);
    const size = data.team.members.length + 1;
    if (size < ev.teamSize.min || size > ev.teamSize.max) {
      throw new AppError(`Team size must be between ${ev.teamSize.min} and ${ev.teamSize.max} (including the leader)`, 400);
    }
    data.team.leaderName = data.team.leaderName || data.name;
  } else delete data.team;
  let reg;
  try { reg = await registerParticipant(ev, data); } catch (err) {
    if (receipt) await PaymentReceipt.deleteOne({ _id: receipt._id }); // no registration, so no receipt kept
    throw err;
  }
  // "Registration received" email. Awaited so the server doesn't stop before it goes, but a failure never undoes the
  // registration: it is recorded on the registration and shows in the admin.
  let emailed = false;
  try {
    emailed = await sendMail({ to: reg.email, ...registrationReceived(reg, ev, { needsPayment: !!receipt }) });
    await Registration.updateOne({ _id: reg._id }, emailed ? { $set: { 'mail.receivedAt': new Date() }, $unset: { 'mail.error': 1 } } : { $set: { 'mail.error': 'Email is not set up on the server' } });
  } catch (err) {
    console.error('Registration email failed:', err.message);
    await Registration.updateOne({ _id: reg._id }, { $set: { 'mail.error': String(err.message || err).slice(0, 300) } }).catch(() => {});
  }
  await syncToSheet(reg._id); // Google Sheet copy, if connected (never fails the sign-up)
  res.status(201).json({
    ok: true, status: reg.status, emailed,
    message: reg.status === 'waitlisted' ? 'The event is full — you have been added to the waitlist.' : receipt ? 'Registration received. We will check your payment and email you.' : 'You are registered!',
  });
}));

// ---------- Team ----------
router.get('/team', asyncHandler(async (req, res) => {
  await syncTeamIfDue();
  const [members, s] = await Promise.all([
    TeamMember.find({ active: true }).sort({ order: 1, name: 1 }).select('-createdAt -updatedAt -__v -active -lastChange -oldSlugs -card').lean(),
    Settings.getMain(),
  ]);
  // A member with a second place (secondary) also shows in that group, under the title given there, first in its group
  const placed = members.flatMap((m) => {
    const { secondary, ...rest } = m;
    return secondary?.category ? [rest, { ...rest, category: secondary.category, designation: secondary.designation || rest.designation, order: -1 }] : [rest];
  }).sort((a, b) => (a.order - b.order) || a.name.localeCompare(b.name));
  // President and VP & Executive show as one "Leadership" section, President first
  const LEAD = ['lead', 'vice_president'];
  const groups = [
    { category: 'leadership', label: 'Leadership', members: LEAD.flatMap((c) => placed.filter((m) => m.category === c)) },
    ...TEAM_CATEGORIES.filter(([c]) => !LEAD.includes(c))
      .map(([category, label]) => ({ category, label, members: placed.filter((m) => m.category === category) })),
  ].filter((g) => g.members.length);
  res.json({
    groups,
    recruitment: { open: recruitmentOpen(s), announcement: s.recruitment.announcement || '', deadline: s.recruitment.deadline || null,
      closedMessage: recruitmentOpen(s) ? null : 'Recruitment is currently closed. Follow our community channels to hear when it reopens.' },
  });
}));

/** One member's profile and card. Old addresses (e.g. from the earlier card studio) resolve to the current one. */
router.get('/team/:slug', asyncHandler(async (req, res) => {
  const slug = String(req.params.slug).toLowerCase();
  if (!/^[a-z0-9-]{1,90}$/.test(slug)) throw new AppError('Member not found', 404);
  const m = await TeamMember.findOne({ active: true, $or: [{ slug }, { oldSlugs: slug }] })
    .select('name designation category department bio photo linkedin github slug card').lean();
  if (!m) throw new AppError('Member not found', 404);
  const group = ['lead', 'vice_president'].includes(m.category) ? 'Leadership' : (TEAM_CATEGORIES.find(([c]) => c === m.category)?.[1] || '');
  const c = m.card || {};
  // Issued: the card design (the page marks the member verified). Revoked in the admin: only when it was revoked, so the
  // page (the card's QR address) can say so. Never issued: nothing. Card IDs and issue dates stay in the admin.
  const card = c.status === 'active'
    ? { status: 'active', role: c.role || m.designation, photo: (c.photo?.url ? { url: c.photo.url } : m.photo?.url ? { url: m.photo.url } : null), crop: c.crop || {} }
    : c.status === 'revoked' ? { status: 'revoked', revokedAt: c.revokedAt || null } : null;
  const { card: _omit, photo, ...member } = m;
  res.json({ member: { ...member, photo: photo?.url ? { url: photo.url } : null, group }, card }); // image URLs only, no storage ids
}));

// ---------- Certificate check (/verify) ----------
// A participation certificate carries a code; this says whether it's real, and for whom and which event.
const verifyLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 60, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many checks from this network. Please try again in a few minutes.' } });
router.get('/certificates/:code', verifyLimiter, asyncHandler(async (req, res) => {
  const code = String(req.params.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^AWS SBG/, '');
  if (!/^[2-9A-HJKMNP-TV-Z]{8}$/.test(code)) throw new AppError('No certificate has this code', 404);
  const reg = await Registration.findOne({ certCode: code, status: 'confirmed' }).select('name event').populate('event', 'title slug date venue status').lean();
  if (!reg?.event || reg.event.status !== 'published') throw new AppError('No certificate has this code', 404);
  const name = reg.name.trim().replace(/\s+/g, ' ').toLowerCase().replace(/(^|[\s'-])\p{L}/gu, (c) => c.toUpperCase());
  res.json({ code: `${code.slice(0, 4)}-${code.slice(4)}`, type: 'Participation', name, event: { title: reg.event.title, slug: reg.event.slug, date: reg.event.date, venue: reg.event.venue } });
}));

// A ticket, opened from its QR or the email. Shows what the door needs and nothing private (no email or phone).
router.get('/tickets/:code', verifyLimiter, asyncHandler(async (req, res) => {
  const code = tidyTicketCode(req.params.code);
  if (!isTicketCode(code)) throw new AppError('Ticket not found', 404);
  const reg = await Registration.findOne({ ticketCode: code })
    .select('name universityId department semester paid status checkedInAt event')
    .populate('event', 'title slug date startTime endTime venue banner poster status').lean();
  if (!reg?.event || reg.event.status !== 'published') throw new AppError('Ticket not found', 404);
  const { status: _s, ...event } = reg.event;
  res.json({
    ticketId: prettyTicketCode(code), code, name: reg.name, universityId: reg.universityId, department: reg.department, semester: reg.semester,
    valid: !!reg.paid && reg.status !== 'waitlisted', checkedInAt: reg.checkedInAt || null,
    event: { ...event, _id: undefined, banner: event.banner?.url ? { url: event.banner.url } : null, poster: event.poster?.url ? { url: event.poster.url } : null },
  });
}));

// ---------- Sponsors ----------
router.get('/sponsors', asyncHandler(async (req, res) => {
  const cat = str(req.query.category);
  const items = await Sponsor.find({ active: true, ...(cat ? { category: cat } : {}) }).sort({ order: 1, name: 1 }).select('-createdAt -updatedAt -__v -active -lastChange').lean();
  // No tiers: listed by display order, then name (the query's sort)
  res.json({ items });
}));

// ---------- Recruitment ----------
router.get('/recruitment', asyncHandler(async (req, res) => {
  const s = await Settings.getMain();
  const open = recruitmentOpen(s);
  const positions = open ? await Position.find({ active: true }).sort({ order: 1, title: 1 }).select('-createdAt -updatedAt -__v').lean() : [];
  res.json({ open, deadline: s.recruitment.deadline || null, announcement: s.recruitment.announcement || '', positions });
}));

const applySchema = z.object({
  positionId: z.string().min(1),
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(200),
  universityId: z.string().trim().min(3).max(40),
  department: z.string().trim().max(120).optional().default(''),
  semester: z.string().trim().max(20).optional().default(''),
  phone: z.string().trim().max(30).optional().default(''),
  whyJoin: z.string().trim().max(3000).optional().default(''),
  experience: z.string().trim().max(3000).optional().default(''),
  linkedin: z.string().trim().url().max(300).optional().or(z.literal('')),
  github: z.string().trim().url().max(300).optional().or(z.literal('')),
  portfolioUrl: z.string().trim().url().max(300).optional().or(z.literal('')),
  website: z.string().optional(), // honeypot
});

router.post('/recruitment/apply', formLimiter, asyncHandler(async (req, res) => {
  const { website, positionId, ...data } = applySchema.parse(req.body);
  if (website) return res.status(201).json({ ok: true });
  const s = await Settings.getMain();
  if (!recruitmentOpen(s)) throw new AppError('Recruitment is currently closed', 409);
  const position = await Position.findOne({ _id: positionId, active: true });
  if (!position) throw new AppError('This position is not available', 404);
  try {
    await Application.create({ ...data, position: position._id, history: [{ status: 'submitted', by: 'applicant' }] });
  } catch (err) {
    if (err?.code === 11000) throw new AppError('You have already applied for this position', 409);
    throw err;
  }
  res.status(201).json({ ok: true, message: 'Application submitted. Good luck!' });
}));

// ---------- Contact / inquiries ----------
const contactSchema = z.object({
  type: z.enum(MESSAGE_TYPES).default('contact'),
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(200),
  organization: z.string().trim().max(160).optional(),
  subject: z.string().trim().max(200).optional(),
  message: z.string().trim().min(10).max(5000),
  website: z.string().optional(), // honeypot
});

router.post('/contact', formLimiter, asyncHandler(async (req, res) => {
  const { website, ...data } = contactSchema.parse(req.body);
  if (!website) await Message.create(data);
  res.status(201).json({ ok: true, message: 'Thanks! We will get back to you soon.' });
}));

export default router;

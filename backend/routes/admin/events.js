import { Router } from 'express';
import { Event, filledSeats, registrationStatus } from '../../models/Event.js';
import { Registration } from '../../models/Registration.js';
import { PaymentReceipt } from '../../models/PaymentReceipt.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { AppError } from '../../utils/AppError.js';
import { and, paginate, pick, searchFilter, sortParam, str } from '../../utils/query.js';
import { assertSafeUrls } from '../../utils/safeUrl.js';
import { uniqueSlug } from '../../utils/slug.js';
import { rebalance } from '../../services/registrations.js';
import { releaseImages } from '../../services/media.js';

const router = Router();

const FIELDS = [
  'title', 'description', 'category', 'status', 'phase', 'date', 'startTime', 'endTime', 'venue', 'poster', 'banner', 'gallery',
  'agenda', 'speakers', 'judges', 'mentors', 'sponsors', 'organisers', 'extraInfo', 'submissionLink', 'externalLinks', 'winners', 'recap',
  'certificates', 'fee', 'earlyFee', 'earlyUntil', 'paymentInfo', 'isTeamEvent', 'teamSize',
];
const REG_FIELDS = ['enabled', 'opensAt', 'closesAt', 'maxParticipants', 'waitlistEnabled', 'seatsFilled'];

// An emptied early-bird end date clears it (Mongoose can't cast '' to a date)
const fields = (body) => { const d = pick(body, FIELDS); if (d.earlyUntil === '') d.earlyUntil = null; return d; };
const imageIds = (e) => [e.poster?.publicId, e.banner?.publicId, ...(e.gallery || []).map((g) => g.publicId)];
const withState = (e) => {
  const o = e.toObject ? e.toObject() : e;
  const max = o.registration?.maxParticipants || 0;
  return { ...o, registrationStatus: registrationStatus(o), seatsFilled: filledSeats(o), seatsLeft: max > 0 ? Math.max(0, max - filledSeats(o)) : null };
};
const cleanRegistration = (reg = {}) => {
  const r = pick(reg, REG_FIELDS);
  ['opensAt', 'closesAt'].forEach((k) => { if (r[k] === '') r[k] = null; });
  if ('seatsFilled' in r) r.seatsFilled = r.seatsFilled === '' || r.seatsFilled == null ? null : Math.max(0, Math.floor(Number(r.seatsFilled)) || 0);
  return r;
};

router.get('/', asyncHandler(async (req, res) => {
  const exact = {};
  ['status', 'phase', 'category'].forEach((f) => { const v = str(req.query[f]); if (v) exact[f] = v; });
  const result = await paginate(Event, and(exact, searchFilter(req.query.q, ['title', 'venue'])), req.query, {
    sort: sortParam(req.query, ['date', 'createdAt', 'title'], { date: -1 }),
    select: 'title slug category status phase date venue poster registration counts',
  });
  res.json({ ...result, items: result.items.map(withState) });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const ev = await Event.findById(req.params.id).populate('sponsors', 'name logo');
  if (!ev) throw new AppError('Event not found', 404);
  res.json(withState(ev));
}));

router.post('/', asyncHandler(async (req, res) => {
  assertSafeUrls(req.body);
  const data = fields(req.body);
  data.slug = await uniqueSlug(Event, req.body.slug || req.body.title || 'event');
  if (req.body.registration) data.registration = cleanRegistration(req.body.registration);
  const ev = await Event.create(data);
  res.status(201).json(withState(ev));
}));

router.put('/:id', asyncHandler(async (req, res) => {
  assertSafeUrls(req.body);
  const ev = await Event.findById(req.params.id);
  if (!ev) throw new AppError('Event not found', 404);
  const before = imageIds(ev);
  ev.set(fields(req.body));
  if (req.body.slug && req.body.slug !== ev.slug) ev.slug = await uniqueSlug(Event, req.body.slug, ev._id);
  if (req.body.registration) ev.set('registration', { ...ev.registration.toObject(), ...cleanRegistration(req.body.registration) });
  await ev.save();
  await rebalance(ev._id); // capacity may have increased → promote waitlist
  await releaseImages(before.filter((id) => id && !imageIds(ev).includes(id)));
  res.json(withState(await Event.findById(ev._id)));
}));

const setField = (field, value) => asyncHandler(async (req, res) => {
  const ev = await Event.findByIdAndUpdate(req.params.id, { [field]: value }, { new: true });
  if (!ev) throw new AppError('Event not found', 404);
  res.json(withState(ev));
});
router.patch('/:id/publish', setField('status', 'published'));
router.patch('/:id/unpublish', setField('status', 'draft'));
router.patch('/:id/mark-upcoming', setField('phase', 'upcoming'));
router.patch('/:id/mark-completed', setField('phase', 'completed'));

router.patch('/:id/registration', asyncHandler(async (req, res) => {
  const ev = await Event.findById(req.params.id);
  if (!ev) throw new AppError('Event not found', 404);
  ev.set('registration', { ...ev.registration.toObject(), ...cleanRegistration(req.body) });
  await ev.save();
  await rebalance(ev._id);
  res.json(withState(await Event.findById(ev._id)));
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const ev = await Event.findById(req.params.id);
  if (!ev) throw new AppError('Event not found', 404);
  const regs = await Registration.countDocuments({ event: ev._id });
  if (regs > 0 && req.query.force !== 'true') {
    throw new AppError(`This event has ${regs} registration(s). Export them first, then confirm deletion with ?force=true`, 409);
  }
  await Promise.all([Registration.deleteMany({ event: ev._id }), PaymentReceipt.deleteMany({ event: ev._id })]);
  await ev.deleteOne();
  await releaseImages(imageIds(ev));
  res.json({ deleted: true });
}));

export default router;

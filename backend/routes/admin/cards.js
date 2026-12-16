import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { Router } from 'express';
import { z } from 'zod';
import { TeamMember, newCardId } from '../../models/TeamMember.js';
import { TeamLog } from '../../models/TeamLog.js';
import { CardDownload } from '../../models/CardDownload.js';
import { Media } from '../../models/Media.js';
import { Event } from '../../models/Event.js';
import { Registration } from '../../models/Registration.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { AppError } from '../../utils/AppError.js';
import { assertSafeUrls } from '../../utils/safeUrl.js';
import { releaseImages } from '../../services/media.js';

/* Card Studio: design, issue and revoke core team membership cards. Cards are drawn in the browser from this data. */
const router = Router();
const FIELDS = 'name designation category department photo linkedin github slug active order card';

const log = (req, m, from, to) => TeamLog.create({
  action: 'updated', member: { id: m._id, name: m.name },
  by: { id: req.admin._id, name: req.admin.name, email: req.admin.email },
  changes: [{ field: 'Card', from, to }],
});
const find = async (id) => {
  const m = await TeamMember.findById(id);
  if (!m) throw new AppError('Team member not found', 404);
  return m;
};
const stateOf = (m) => (m.card?.status === 'active' ? `issued ${m.card.id}` : m.card?.status === 'revoked' ? `revoked ${m.card.id}` : 'not issued');

// Only people on the Team page: a removed (deleted) or hidden member's card leaves the studio with them
router.get('/', asyncHandler(async (req, res) => {
  const items = await TeamMember.find({ active: { $ne: false } }).sort({ category: 1, order: 1, name: 1 }).select(FIELDS).lean();
  res.json({ items });
}));


// Certificate codes: 8 characters from an alphabet without look-alikes (no I, L, O, U, 0 or 1), shown as XXXX-XXXX
const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ';
const newCode = () => Array.from(crypto.randomBytes(8), (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
async function assignCertCode(id) {
  for (let tries = 0; tries < 5; tries += 1) {
    try {
      const r = await Registration.findOneAndUpdate({ _id: id, certCode: { $exists: false } }, { $set: { certCode: newCode() } }, { new: true }).select('certCode').lean(); // eslint-disable-line no-await-in-loop
      if (r) return r.certCode;
      return (await Registration.findById(id).select('certCode').lean())?.certCode; // eslint-disable-line no-await-in-loop
    } catch (e) { if (e.code !== 11000) throw e; } // a duplicate code: try another
  }
  throw new AppError('Could not create a certificate code. Please try again.', 500);
}

// ---------- Participant cards: an event's registered participants (not the waitlist) ----------
// Only what a card needs (name, Student ID, paid), so Card Studio users don't see emails or phone numbers.
router.get('/participant-events', asyncHandler(async (req, res) => {
  const items = await Event.find({ 'counts.confirmed': { $gt: 0 } }).sort({ date: -1 }).select('title slug date counts').lean();
  res.json({ items: items.map((e) => ({ _id: e._id, title: e.title, slug: e.slug, date: e.date, participants: e.counts?.confirmed || 0 })) });
}));

router.get('/participants', asyncHandler(async (req, res) => {
  const event = String(req.query.event || '');
  if (!mongoose.isValidObjectId(event)) throw new AppError('Choose an event', 400);
  const items = await Registration.find({ event, status: { $ne: 'waitlisted' } }).sort({ name: 1 }).select('name universityId paid certCode').lean();
  // Each participant gets a certificate code the first time their certificate is drawn (printed on it, checked at /verify)
  for (const r of items.filter((x) => !x.certCode)) {
    r.certCode = await assignCertCode(r._id); // eslint-disable-line no-await-in-loop
  }
  res.json({ items });
}));

const image = z.object({ url: z.string().max(500), publicId: z.string().max(200).optional() }).nullable();
const designSchema = z.object({
  role: z.string().trim().max(60).optional(),
  photo: image.optional(),
  crop: z.object({
    zoom: z.number().min(1).max(4), x: z.number().min(-1).max(1), y: z.number().min(-1).max(1),
    brightness: z.number().min(-50).max(50), contrast: z.number().min(-50).max(50), saturation: z.number().min(-100).max(100),
  }).partial().optional(),
}).strict();

/** Save the card design (text on the card, card photo, crop and colour adjustments). Issuing is separate. */
router.put('/:id', asyncHandler(async (req, res) => {
  const data = designSchema.parse(req.body);
  assertSafeUrls(data);
  // A card photo must be an image uploaded to the media library: its stored id is used, not one sent by the browser
  if (data.photo) {
    const media = await Media.findOne({ url: data.photo.url }).lean();
    if (!media) throw new AppError('Upload the card photo here before saving it.', 400);
    data.photo = { url: media.url, publicId: media.publicId };
  }
  const m = await find(req.params.id);
  const oldPhoto = m.card?.photo?.publicId;
  if ('role' in data) m.set('card.role', data.role);
  if ('photo' in data) m.set('card.photo', data.photo || undefined);
  if (data.crop) Object.entries(data.crop).forEach(([k, v]) => m.set(`card.crop.${k}`, v));
  await m.save();
  if (oldPhoto && oldPhoto !== m.card?.photo?.publicId) await releaseImages([oldPhoto]);
  res.json(m);
}));

async function issue(req, m) {
  if (m.card?.status === 'active') return false;
  const before = stateOf(m);
  if (!m.card?.id) m.set('card.id', await newCardId(TeamMember)); // a reserved ID (from the earlier studio) is kept
  if (!m.card?.issuedAt) m.set('card.issuedAt', new Date());
  m.set('card.status', 'active');
  m.set('card.revokedAt', undefined);
  await m.save();
  await log(req, m, before, stateOf(m));
  return true;
}

router.post('/:id/issue', asyncHandler(async (req, res) => {
  const m = await find(req.params.id);
  if (m.active === false) throw new AppError('This member is hidden from the Team page. Show them again before issuing a card.', 409);
  await issue(req, m);
  res.json(m);
}));

/** Revoking: the member's page (the QR address) says when the card was revoked and shows them as unverified. Issuing again reactivates the same ID. */
router.post('/:id/revoke', asyncHandler(async (req, res) => {
  const m = await find(req.params.id);
  if (m.card?.status !== 'active') throw new AppError('This card is not active', 409);
  const before = stateOf(m);
  m.set('card.status', 'revoked');
  m.set('card.revokedAt', new Date());
  await m.save();
  await log(req, m, before, stateOf(m));
  res.json(m);
}));

/** Issue a card to every visible member who has never had one (revoked cards stay revoked). */
router.post('/issue-all', asyncHandler(async (req, res) => {
  const todo = await TeamMember.find({ active: true, $or: [{ 'card.status': { $exists: false } }, { 'card.status': 'none' }] });
  let issued = 0;
  for (const m of todo) {
    // eslint-disable-next-line no-await-in-loop
    if (await issue(req, m)) issued += 1;
  }
  res.json({ issued });
}));

/** Issue cards to the selected members: POST /issue-selected { ids }. Only members without a card get one;
    revoked cards stay revoked (reactivate those one by one) and members hidden from the Team page are skipped. */
router.post('/issue-selected', asyncHandler(async (req, res) => {
  const { ids } = z.object({ ids: z.array(z.string().regex(/^[a-f0-9]{24}$/i)).min(1).max(300) }).parse(req.body);
  const members = await TeamMember.find({ _id: { $in: ids } });
  const skipped = { already: 0, revoked: 0, hidden: 0 };
  let issued = 0;
  for (const m of members) {
    const st = m.card?.status || 'none';
    if (m.active === false) skipped.hidden += 1;
    else if (st === 'active') skipped.already += 1;
    else if (st === 'revoked') skipped.revoked += 1;
    // eslint-disable-next-line no-await-in-loop
    else if (await issue(req, m)) issued += 1;
  }
  res.json({ issued, skipped });
}));

/** Recent card downloads, newest first: GET /downloads?limit=10, or one member's: ?member=<id> */
router.get('/downloads', asyncHandler(async (req, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 100);
  const member = mongoose.isValidObjectId(req.query.member) ? { 'member.id': new mongoose.Types.ObjectId(String(req.query.member)) } : null;
  const [items, total] = await Promise.all([
    CardDownload.find(member || {}).sort({ at: -1 }).limit(limit).lean(),
    member ? CardDownload.countDocuments(member) : CardDownload.estimatedDocumentCount(),
  ]);
  // History is kept, but say when the member has since left the Team page
  const onTeam = new Set((await TeamMember.find({ _id: { $in: items.map((d) => d.member?.id).filter(Boolean) }, active: { $ne: false } }).select('_id').lean()).map((m) => String(m._id)));
  res.json({ items: items.map((d) => ({ ...d, memberRemoved: !onTeam.has(String(d.member?.id)) })), total });
}));

/** Record a download (the image itself is made in the browser). */
router.post('/:id/downloads', asyncHandler(async (req, res) => {
  const { layout } = z.object({ layout: z.enum(['portrait', 'wide']) }).parse(req.body);
  const m = await find(req.params.id);
  const at = new Date();
  await CardDownload.create({
    member: { id: m._id, name: m.name, slug: m.slug }, cardId: m.card?.id, layout,
    by: { id: req.admin._id, name: req.admin.name, email: req.admin.email },
  });
  const doc = await TeamMember.findByIdAndUpdate(m._id, { $inc: { 'card.downloads': 1 }, $set: { 'card.lastDownloadAt': at } }, { new: true, timestamps: false });
  res.status(201).json(doc);
}));

export default router;

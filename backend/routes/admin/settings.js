import { Router } from 'express';
import mongoose from 'mongoose';
import { Event } from '../../models/Event.js';
import { isCloudinaryConfigured } from '../../utils/cloudinary.js';
import { Settings, SETTINGS_SECTIONS } from '../../models/Settings.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { AppError } from '../../utils/AppError.js';
import { assertSafeUrls } from '../../utils/safeUrl.js';
import { releaseImages } from '../../services/media.js';

const router = Router();

// recruitment settings need the recruitment permission; everything else needs "settings"
const need = (section) => (section === 'recruitment' ? 'recruitment' : 'settings');
const imageIdsOf = (s) => [
  s.general?.logo?.publicId, s.general?.favicon?.publicId, s.homepage?.about?.image?.publicId,
  s.community?.qrCode?.publicId, s.seo?.ogImage?.publicId,
];

// Website status card on the settings page
router.get('/status', asyncHandler(async (req, res) => {
  if (!req.admin.hasPermission('settings')) throw new AppError('You do not have permission to do this', 403);
  const s = await Settings.getMain();
  res.json({
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    mediaStorage: isCloudinaryConfigured() ? 'Cloudinary' : 'database',
    publishedEvents: await Event.countDocuments({ status: 'published' }),
    settingsUpdatedAt: s.updatedAt,
  });
}));

router.get('/', asyncHandler(async (req, res) => {
  const s = await Settings.getMain();
  if (req.admin.hasPermission('settings')) return res.json(s);
  if (req.admin.hasPermission('recruitment')) return res.json({ recruitment: s.recruitment });
  throw new AppError('You do not have permission to do this', 403);
}));

/** PUT /api/admin/settings/:section — merges the given keys into that section (other keys untouched). */
router.put('/:section', asyncHandler(async (req, res) => {
  const { section } = req.params;
  if (!SETTINGS_SECTIONS.includes(section)) throw new AppError('Unknown settings section', 404);
  if (!req.admin.hasPermission(need(section))) throw new AppError('You do not have permission to do this', 403);
  if (typeof req.body !== 'object' || Array.isArray(req.body) || !req.body) throw new AppError('Body must be an object', 400);
  assertSafeUrls(req.body);

  const $set = {};
  Object.entries(req.body).forEach(([key, value]) => {
    const path = `${section}.${key}`;
    if (Settings.schema.pathType(path) === 'adhocOrUndefined') return; // ignore unknown keys
    $set[path] = value === '' && ['homepage.featuredEvent', 'recruitment.deadline'].includes(path) ? null : value;
  });
  if (!Object.keys($set).length) return res.json(await Settings.getMain()); // nothing to change: saving an empty section is fine

  const before = await Settings.getMain();
  const oldIds = imageIdsOf(before);
  const updated = await Settings.findOneAndUpdate({ key: 'main' }, { $set }, { new: true, runValidators: true });
  const newIds = imageIdsOf(updated);
  await releaseImages(oldIds.filter((id) => id && !newIds.includes(id)));
  res.json(updated);
}));

export default router;

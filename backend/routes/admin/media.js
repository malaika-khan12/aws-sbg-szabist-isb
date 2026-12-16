import { Router } from 'express';
import sharp from 'sharp';
import { Media } from '../../models/Media.js';
import { MEDIA_FOLDERS } from '../../config/constants.js';
import { imageUpload } from '../../middleware/upload.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { AppError } from '../../utils/AppError.js';
import { destroyAsset, optimizeUrl, uploadBuffer } from '../../utils/cloudinary.js';
import { and, paginate, searchFilter, str } from '../../utils/query.js';
import { isMediaInUse } from '../../services/media.js';

const router = Router();

/** The browser's label (image/png etc.) can be wrong, so read the file itself: refuse anything that isn't really an image. */
async function assertRealImage(file) {
  try {
    const meta = await sharp(file.buffer, { animated: true }).metadata();
    if (!meta.width || !meta.height) throw new Error('no size');
  } catch {
    throw new AppError(`"${file.originalname}" isn't a valid image. Use a JPEG, PNG, WebP, GIF or AVIF picture.`, 400);
  }
}
const stripVersion = (url) => url.replace(/\/v\d+\//, '/'); // unversioned URL always serves the latest asset
const apiBase = (req) => `${req.protocol}://${req.get('host')}`;
const present = (m) => ({ ...(m.toObject ? m.toObject() : m), thumb: optimizeUrl(m.url, 320), optimized: optimizeUrl(m.url, 1200) });

router.get('/', asyncHandler(async (req, res) => {
  const folder = str(req.query.folder);
  const r = await paginate(Media, and(folder && { folder }, searchFilter(req.query.q, ['filename', 'publicId'])), req.query, { defLimit: 40 });
  res.json({ ...r, items: r.items.map(present) });
}));

/** POST multipart/form-data: file=<image>, ?folder=posters|banners|team|sponsors|gallery|community|general */
router.post('/upload', (req, res, next) => imageUpload(req, res, (err) => (err ? next(err) : next())), asyncHandler(async (req, res) => {
  if (!req.file) throw new AppError('No file uploaded (field name must be "file")', 400);
  await assertRealImage(req.file);
  const folder = MEDIA_FOLDERS.includes(req.query.folder) ? req.query.folder : 'general';
  const up = await uploadBuffer(req.file.buffer, { folder, contentType: req.file.mimetype, baseUrl: apiBase(req) });
  const media = await Media.create({
    url: stripVersion(up.secure_url), publicId: up.public_id, folder, filename: req.file.originalname,
    format: up.format, width: up.width, height: up.height, bytes: up.bytes, uploadedBy: req.admin._id,
  });
  res.status(201).json(present(media)); // use { url, publicId } from this response in any image field
}));

/** Replace the image file but keep the same public ID/URL, so every place using it updates automatically. */
router.put('/:id/replace', (req, res, next) => imageUpload(req, res, (err) => (err ? next(err) : next())), asyncHandler(async (req, res) => {
  const media = await Media.findById(req.params.id);
  if (!media) throw new AppError('Media not found', 404);
  if (!req.file) throw new AppError('No file uploaded (field name must be "file")', 400);
  await assertRealImage(req.file);
  const up = await uploadBuffer(req.file.buffer, { publicId: media.publicId, contentType: req.file.mimetype, baseUrl: apiBase(req) });
  Object.assign(media, { url: stripVersion(up.secure_url), format: up.format, width: up.width, height: up.height, bytes: up.bytes, filename: req.file.originalname });
  await media.save();
  res.json(present(media));
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const media = await Media.findById(req.params.id);
  if (!media) throw new AppError('Media not found', 404);
  if (req.query.force !== 'true' && (await isMediaInUse(media.publicId))) {
    throw new AppError('This image is currently used on the website. Remove it there first (or delete with ?force=true).', 409);
  }
  await destroyAsset(media.publicId);
  await media.deleteOne();
  res.json({ deleted: true });
}));

export default router;

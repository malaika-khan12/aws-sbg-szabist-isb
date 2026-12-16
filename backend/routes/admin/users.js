import { Router } from 'express';
import { z } from 'zod';
import { Admin } from '../../models/Admin.js';
import mongoose from 'mongoose';
import { AccessLog, logAccessChange } from '../../models/AccessLog.js';
import { AdminActivity, ACTIVITY_KEEP_DAYS } from '../../models/AdminActivity.js';
import { PERMISSIONS, ROLE_PERMISSIONS, ROLES, SUPER_ONLY } from '../../config/constants.js';

const EXTRA = PERMISSIONS.filter((p) => !SUPER_ONLY.includes(p));
import { asyncHandler } from '../../utils/asyncHandler.js';
import { AppError } from '../../utils/AppError.js';
import { passwordRule } from '../auth.js';

const router = Router();

// Admins (not Super Admins) can open this page only to see the accounts and add new ones below Super Admin.
// Everything else here (editing, deleting, logs, activity) stays with Super Admins.
const isSuper = (req) => req.admin?.role === 'super_admin';
const superOnly = (req, res, next) => (isSuper(req) ? next() : next(new AppError('Only a Super Admin can do this', 403)));

const createSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  password: passwordRule,
  role: z.enum(ROLES),
  permissions: z.array(z.enum(EXTRA)).default([]),
});
const updateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email().optional(),
  role: z.enum(ROLES).optional(),
  permissions: z.array(z.enum(EXTRA)).optional(),
  active: z.boolean().optional(),
});

async function assertNotLastSuperAdmin(target, nextRole, nextActive) {
  const losing = target.role === 'super_admin' && target.active && (nextRole !== 'super_admin' || nextActive === false);
  if (losing && (await Admin.countDocuments({ role: 'super_admin', active: true, _id: { $ne: target._id } })) === 0) {
    throw new AppError('There must always be at least one active Super Admin', 400);
  }
}

/** Access changes (extra permissions given / removed, role changes), newest first: GET /logs?limit=30 */
router.get('/logs', superOnly, asyncHandler(async (req, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 30, 1), 200);
  const [items, total] = await Promise.all([AccessLog.find().sort({ at: -1 }).limit(limit).lean(), AccessLog.estimatedDocumentCount()]);
  res.json({ items, total });
}));

/** Each admin's recent changes, for the Activity buttons: GET /activity/summary
    -> { items: { <adminId>: { week, lastAt } } }  (week = changes in the last 7 days) */
router.get('/activity/summary', superOnly, asyncHandler(async (req, res) => {
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const rows = await AdminActivity.aggregate([
    { $group: { _id: '$by.id', lastAt: { $max: '$at' }, week: { $sum: { $cond: [{ $gte: ['$at', weekAgo] }, 1, 0] } } } },
  ]);
  res.json({ items: Object.fromEntries(rows.filter((r) => r._id).map((r) => [String(r._id), { week: r.week, lastAt: r.lastAt }])), keepDays: ACTIVITY_KEEP_DAYS });
}));

/** One admin's changes, newest first: GET /:id/activity?limit=50&section=events&before=<ISO date> */
router.get('/:id/activity', superOnly, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new AppError('Admin not found', 404);
  const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 200);
  const filter = { 'by.id': new mongoose.Types.ObjectId(req.params.id) };
  if (typeof req.query.section === 'string' && /^[a-z]{2,20}$/.test(req.query.section)) filter.section = req.query.section;
  const before = typeof req.query.before === 'string' ? new Date(req.query.before) : null;
  const page = before && !Number.isNaN(before.getTime()) ? { ...filter, at: { $lt: before } } : filter;
  const [items, total, sections] = await Promise.all([
    AdminActivity.find(page).sort({ at: -1 }).limit(limit + 1).lean(),
    AdminActivity.countDocuments(filter),
    AdminActivity.distinct('section', { 'by.id': filter['by.id'] }),
  ]);
  res.json({ items: items.slice(0, limit), hasMore: items.length > limit, total, sections, keepDays: ACTIVITY_KEEP_DAYS });
}));

router.get('/', asyncHandler(async (req, res) => {
  const admins = await Admin.find().sort({ createdAt: 1 });
  res.json({ items: admins.map((a) => a.toSafe()) });
}));

router.post('/', asyncHandler(async (req, res) => {
  const { password, ...data } = createSchema.parse(req.body);
  if (!isSuper(req)) {
    if (data.role === 'super_admin') throw new AppError('Only a Super Admin can create Super Admin accounts', 403);
    // No handing out more than you have: an Admin can only give access they hold themselves
    const mine = req.admin.effectivePermissions();
    const beyond = [...new Set([...(ROLE_PERMISSIONS[data.role] || []), ...data.permissions])].filter((p) => !mine.includes(p));
    if (beyond.length) throw new AppError(`You can only give access you have yourself (not: ${beyond.join(', ')})`, 403);
  }
  if (data.role === 'custom' && !data.permissions.length) throw new AppError('Tick at least one permission for a Custom role', 400);
  const admin = new Admin(data);
  await admin.setPassword(password);
  await admin.save();
  await logAccessChange(req.admin, admin, null);
  res.status(201).json(admin.toSafe());
}));

router.put('/:id', superOnly, asyncHandler(async (req, res) => {
  const data = updateSchema.parse(req.body);
  const admin = await Admin.findById(req.params.id);
  if (!admin) throw new AppError('Admin not found', 404);
  const isSelf = admin._id.equals(req.admin._id);
  if (!isSelf && admin.role === 'super_admin') {
    throw new AppError('Super Admin accounts can only be changed by their owner', 403);
  }
  if (isSelf && data.permissions) throw new AppError('You cannot change your own permissions', 400);
  if (isSelf && data.role === 'custom') throw new AppError('Pick a fixed role for your own account', 400);
  if ((data.role ?? admin.role) === 'custom' && !(data.permissions ?? admin.permissions).length) throw new AppError('Tick at least one permission for a Custom role', 400);
  await assertNotLastSuperAdmin(admin, data.role ?? admin.role, data.active ?? admin.active);
  const revoke = (data.role && data.role !== admin.role) || data.active === false || data.permissions;
  const before = { role: admin.role, permissions: [...admin.permissions] };
  admin.set(data);
  if (revoke) admin.tokenVersion += 1; // force re-login so new permissions apply
  await admin.save();
  await logAccessChange(req.admin, admin, before);
  res.json(admin.toSafe());
}));

router.delete('/:id', superOnly, asyncHandler(async (req, res) => {
  const admin = await Admin.findById(req.params.id);
  if (!admin) throw new AppError('Admin not found', 404);
  if (admin._id.equals(req.admin._id)) throw new AppError('You cannot delete your own account', 400);
  if (admin.role === 'super_admin') throw new AppError('Super Admin accounts cannot be deleted by another admin', 403);
  await assertNotLastSuperAdmin(admin, null, false);
  await admin.deleteOne();
  res.json({ deleted: true });
}));

export default router;

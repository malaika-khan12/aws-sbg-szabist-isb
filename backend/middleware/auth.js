import jwt from 'jsonwebtoken';
import { Admin } from '../models/Admin.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const requireAuth = asyncHandler(async (req, res, next) => {
  const h = req.headers.authorization;
  const token = h?.startsWith('Bearer ') ? h.slice(7) : req.cookies?.token;
  if (!token) throw new AppError('Not authenticated', 401);

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw new AppError('Invalid or expired session', 401);
  }

  // Re-check the DB on every request so deactivation / role changes / password resets apply immediately
  const admin = await Admin.findById(payload.id);
  if (!admin || !admin.active || admin.tokenVersion !== payload.tv) throw new AppError('Session no longer valid', 401);
  // "Last active" on the Admin users page: note activity, but write at most once a minute per admin
  const now = Date.now();
  if (!admin.lastActiveAt || now - admin.lastActiveAt.getTime() > 60 * 1000) {
    admin.lastActiveAt = new Date(now);
    Admin.updateOne({ _id: admin._id }, { $set: { lastActiveAt: admin.lastActiveAt } }, { timestamps: false }).catch(() => {});
  }
  req.admin = admin;
  next();
});

/** can('events') — requires ALL listed permissions */
export const can = (...perms) => (req, res, next) => {
  if (!req.admin) return next(new AppError('Not authenticated', 401));
  if (!perms.every((p) => req.admin.hasPermission(p))) return next(new AppError('You do not have permission to do this', 403));
  return next();
};

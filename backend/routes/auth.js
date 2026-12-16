import { Router } from 'express';
import mongoose from 'mongoose';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { Admin } from '../models/Admin.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import { clearAuthCookie, setAuthCookie, signToken } from '../utils/token.js';
import { sendMail } from '../utils/mail.js';
import { frontendBase } from '../utils/origins.js';

export const passwordRule = z.string().min(10, 'Use at least 10 characters').max(100)
  .regex(/[A-Za-z]/, 'Include a letter').regex(/\d/, 'Include a number');

const router = Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false, skipSuccessfulRequests: true, // only wrong passwords count
  message: { error: 'Too many login attempts. Try again in 15 minutes.' },
});
const DUMMY_HASH = bcrypt.hashSync('timing-equalizer', 12);

router.post('/login', loginLimiter, asyncHandler(async (req, res) => {
  const { email, password } = z.object({ email: z.string().email().max(200), password: z.string().min(1).max(200) }).parse(req.body);
  const admin = await Admin.findOne({ email: email.toLowerCase() }).select('+passwordHash');
  const ok = await bcrypt.compare(password, admin?.passwordHash || DUMMY_HASH); // constant-ish time
  if (!admin || !ok || !admin.active) throw new AppError('Invalid email or password', 401);
  admin.lastLoginAt = new Date();
  admin.lastActiveAt = admin.lastLoginAt;
  await admin.save({ validateBeforeSave: false });
  const token = signToken(admin);
  setAuthCookie(res, token);
  res.json({ token, admin: admin.toSafe() });
}));

/* First-run sign-up. While the database has no admins, the login page offers a one-time
   "Create the first admin account" form; whoever completes it becomes Super Admin. After that the
   route refuses every request, and further admins are added by a Super Admin from the panel. */
const setupLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false });
const SETUP_DONE = 'Setup is already complete. Sign in instead.';

router.get('/setup-status', asyncHandler(async (req, res) => {
  res.json({ needsSetup: (await Admin.estimatedDocumentCount()) === 0 });
}));

router.post('/setup', setupLimiter, asyncHandler(async (req, res) => {
  const { name, email, password } = z.object({
    name: z.string().trim().min(2, 'Enter your name').max(120),
    email: z.string().trim().toLowerCase().email('Enter a valid email address'),
    password: passwordRule,
  }).parse(req.body);
  if ((await Admin.countDocuments()) > 0) throw new AppError(SETUP_DONE, 403);
  // A one-off lock so two people submitting at the same moment can't both become Super Admin.
  const locks = mongoose.connection.collection('app_secrets');
  try { await locks.insertOne({ _id: 'first_admin', at: new Date() }); } catch { throw new AppError(SETUP_DONE, 403); }
  try {
    const admin = new Admin({ name, email, role: 'super_admin' });
    await admin.setPassword(password);
    await admin.save();
  } catch (e) {
    await locks.deleteOne({ _id: 'first_admin' });
    throw e;
  }
  res.status(201).json({ created: true, email });
}));

router.post('/logout', (req, res) => { clearAuthCookie(res); res.json({ loggedOut: true }); });

router.get('/me', requireAuth, (req, res) => res.json({ admin: req.admin.toSafe() }));

router.post('/change-password', requireAuth, asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = z.object({ currentPassword: z.string(), newPassword: passwordRule }).parse(req.body);
  const admin = await Admin.findById(req.admin._id).select('+passwordHash');
  if (!(await bcrypt.compare(currentPassword, admin.passwordHash))) throw new AppError('Current password is incorrect', 400);
  await admin.setPassword(newPassword); // also revokes other sessions
  await admin.save();
  const token = signToken(admin);
  setAuthCookie(res, token);
  res.json({ token, changed: true });
}));

// ---------- Forgot password ----------
const resetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 5, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Too many attempts. Try again in 15 minutes.' },
});
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
const RESET_MINUTES = 30;
const SAME_ANSWER = { message: `If that email belongs to an admin account, a reset link is on its way. It works for ${RESET_MINUTES} minutes.` };

router.post('/forgot-password', resetLimiter, asyncHandler(async (req, res) => {
  const { email } = z.object({ email: z.string().trim().email().max(200) }).parse(req.body);
  const admin = await Admin.findOne({ email: email.toLowerCase(), active: true });
  // Same answer whether or not the account exists, so the form can't be used to find admin emails
  if (!admin) return res.json(SAME_ANSWER);
  const base = frontendBase(req.get('origin'));
  if (!base) { console.error('Password reset: set FRONTEND_URL so reset links know where the admin site is.'); return res.json(SAME_ANSWER); }
  const token = crypto.randomBytes(32).toString('hex');
  admin.resetTokenHash = sha256(token);
  admin.resetTokenExpires = new Date(Date.now() + RESET_MINUTES * 60 * 1000);
  await admin.save({ validateBeforeSave: false });
  const link = `${base}/admin/reset-password?email=${encodeURIComponent(admin.email)}&token=${token}`;
  const sent = await sendMail({
    to: admin.email,
    subject: 'Reset your AWS SBG SZABIST admin password',
    text: `Hi ${admin.name},\n\nSomeone asked to reset the password for this admin account. Open this link within ${RESET_MINUTES} minutes to choose a new one:\n\n${link}\n\nIf it wasn't you, ignore this email; your password stays the same.`,
    html: `<p>Hi ${admin.name.replace(/[<>&]/g, '')},</p><p>Someone asked to reset the password for this admin account. Open this link within ${RESET_MINUTES} minutes to choose a new one:</p><p><a href="${link}">Reset my password</a></p><p>If it wasn't you, ignore this email; your password stays the same.</p>`,
  }).catch((e) => { console.error('Password reset email failed:', e.message); return false; });
  if (!sent) {
    console.error('Password reset email not sent: SMTP_HOST, SMTP_USER and SMTP_PASS are not set (or the mail server refused).');
    if (process.env.NODE_ENV !== 'production') console.log(`Reset link (development only): ${link}`);
  }
  return res.json(SAME_ANSWER);
}));

router.post('/reset-password', resetLimiter, asyncHandler(async (req, res) => {
  const { email, token, password } = z.object({
    email: z.string().trim().email().max(200),
    token: z.string().regex(/^[a-f0-9]{64}$/, 'Invalid reset link'),
    password: passwordRule,
  }).parse(req.body);
  const admin = await Admin.findOne({ email: email.toLowerCase() }).select('+passwordHash +resetTokenHash +resetTokenExpires');
  const valid = admin && admin.active && admin.resetTokenHash && admin.resetTokenExpires > new Date()
    && crypto.timingSafeEqual(Buffer.from(sha256(token)), Buffer.from(admin.resetTokenHash));
  if (!valid) throw new AppError('This reset link is invalid or has expired. Ask for a new one.', 400);
  await admin.setPassword(password); // also clears the reset token and signs out other sessions
  await admin.save();
  res.json({ reset: true, message: 'Password changed. You can sign in with the new password.' });
}));

export default router;

import { createHash, timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { Settings } from '../models/Settings.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { upsertTeamMember } from '../services/teamSheetSync.js';

/** Optional push route: an Apps Script in the sheet can post each response here instead of the API reading the sheet. */
const router = Router();
const digest = (value) => createHash('sha256').update(value).digest();
const schema = z.object({
  name: z.string().trim().min(1).max(120), team: z.string().trim().max(120).default(''), designation: z.string().trim().max(80).default(''),
  bio: z.string().trim().max(1500).default(''), linkedin: z.string().trim().max(300).default(''), github: z.string().trim().max(300).default(''),
  photoUrl: z.string().trim().max(600).default(''),
}).strict();

router.post('/', asyncHandler(async (req, res) => {
  const secret = process.env.GOOGLE_SHEETS_TEAM_SECRET || process.env.GOOGLE_SHEETS_REGISTRATION_SECRET;
  if (!secret) throw new AppError('Team sync is disabled', 503);
  if (!timingSafeEqual(digest(req.get('Authorization') || ''), digest(`Bearer ${secret}`))) throw new AppError('Unauthorized', 401);
  if ((await Settings.getMain()).integrations?.sheetSyncPaused) return res.json({ ok: true, paused: true });
  const result = await upsertTeamMember(schema.parse(req.body), new Date());
  return res.status(result === 'created' ? 201 : 200).json({ result });
}));

export default router;

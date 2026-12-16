import { createHash, timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { Event } from '../models/Event.js';
import { Settings } from '../models/Settings.js';
import { Registration } from '../models/Registration.js';
import { registerParticipant } from '../services/registrations.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
const digest = (value) => createHash('sha256').update(value).digest();
const responseSchema = z.object({
  name: z.string().trim().max(120),
  email: z.string().trim().max(200).default('').transform((value) => value.toLowerCase()),
  universityId: z.string().trim().max(40).default(''),
  semester: z.string().trim().max(40).default(''),
  phone: z.string().trim().max(40).default(''),
  department: z.string().trim().max(120).default(''),
  bringingLaptop: z.string().trim().max(40).optional(),
  submittedAt: z.string().datetime().transform((value) => new Date(value)),
}).strict();

let indexMigration;
function allowSeparateSheetResponses() {
  indexMigration ??= (async () => {
    const indexes = await Registration.collection.indexes();
    if (!indexes.some(({ name }) => name === 'event_1_email_1')) return;
    await Registration.createIndexes();
    try {
      await Registration.collection.dropIndex('event_1_email_1');
    } catch (error) {
      if (error.code !== 27) throw error; // Another instance already migrated it.
    }
  })().catch((error) => {
    indexMigration = undefined;
    throw error;
  });
  return indexMigration;
}

router.post('/', asyncHandler(async (req, res) => {
  const { GOOGLE_SHEETS_REGISTRATION_SECRET: secret, GOOGLE_SHEETS_REGISTRATION_EVENT_ID: eventId } = process.env;
  if (!secret || !eventId) throw new AppError('Registration sync is disabled', 503);
  if (!timingSafeEqual(digest(req.get('Authorization') || ''), digest(`Bearer ${secret}`))) {
    throw new AppError('Unauthorized', 401);
  }

  // Paused from the admin Registrations page: reply OK so the sheet doesn't error, but import nothing
  const settings = await Settings.getMain();
  if (settings.integrations?.sheetSyncPaused) return res.status(200).json({ ok: true, paused: true });

  const { submittedAt, ...participant } = responseSchema.parse(req.body);
  // No name (e.g. the sheet's name column moved): import nothing and change nothing, so a blank row never takes a
  // seat or wipes an imported name. Reply OK so a backfill carries on; the row comes in on a later backfill once named.
  if (!participant.name) {
    console.warn(`Sheet sync: skipped a response with no name (submitted ${submittedAt.toISOString()})`);
    return res.json({ imported: false, skipped: 'missing name' });
  }
  const event = await Event.findById(eventId);
  if (!event) throw new AppError('Registration sync event not found', 404);

  await allowSeparateSheetResponses();
  const email = participant.email || '—';
  const sheetResponseKey = digest(JSON.stringify([submittedAt.toISOString(), email])).toString('hex');
  const match = { event: event._id, email, sheetResponseKey };
  const fields = {
    ...participant,
    name: participant.name || '—',
    email,
    universityId: participant.universityId || '—',
  };
  const existing = await Registration.updateOne(match, { $set: fields });
  if (existing.matchedCount) return res.json({ imported: false });

  // Link records from the earlier import in place, keeping their payment status.
  const earlier = await Registration.updateOne(
    { event: event._id, email, createdAt: submittedAt, sheetResponseKey: { $exists: false } },
    { $set: { ...fields, sheetResponseKey } },
    { overwriteImmutable: true, timestamps: false },
  );
  if (earlier.matchedCount) return res.json({ imported: false });

  // The same student filling the form again is not a new sign-up: they keep the one seat they have.
  // Matched on Student ID (people sharing an email still get their own seats); on email when there's no ID.
  const sameStudent = fields.universityId !== '—'
    ? { universityId: fields.universityId }
    : email !== '—' ? { email } : null;
  if (sameStudent && await Registration.exists({ event: event._id, ...sameStudent })) {
    return res.json({ imported: false, duplicate: true });
  }

  try {
    await registerParticipant(event, {
      ...fields,
      sheetResponseKey,
      createdAt: submittedAt,
    });
  } catch (error) {
    // The unique response index also covers concurrent deliveries.
    if (error.status === 409 && await Registration.exists(match)) return res.json({ imported: false });
    throw error;
  }
  return res.status(201).json({ imported: true });
}));

export default router;

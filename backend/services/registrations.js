import { Event, feeText, filledSeats, needsReceipt, registrationStatus } from '../models/Event.js';
import { Registration } from '../models/Registration.js';
import { AppError } from '../utils/AppError.js';

/** Recompute counters from source of truth. */
export async function syncCounts(eventId) {
  const [confirmed, waitlisted] = await Promise.all([
    Registration.countDocuments({ event: eventId, status: 'confirmed' }),
    Registration.countDocuments({ event: eventId, status: 'waitlisted' }),
  ]);
  await Event.updateOne({ _id: eventId }, { $set: { counts: { confirmed, waitlisted } } });
}

/**
 * Promote waitlisted people while seats are free (call after a deletion or when capacity is raised).
 */
export async function rebalance(eventId) {
  await syncCounts(eventId);
  const ev = await Event.findById(eventId);
  if (!ev) return;
  const max = ev.registration.maxParticipants;
  let confirmed = ev.counts.confirmed;
  while (ev.counts.waitlisted > 0 && (max === 0 || confirmed < max)) {
    // eslint-disable-next-line no-await-in-loop
    const next = await Registration.findOneAndUpdate(
      { event: eventId, status: 'waitlisted' }, { status: 'confirmed' }, { sort: { createdAt: 1 } },
    );
    if (!next) break;
    confirmed += 1;
    ev.counts.waitlisted -= 1;
  }
  await syncCounts(eventId);
}

/** SZABIST's Computer Science department is CS (early sign-ups were saved as CSE). */
export const deptName = (d) => (String(d || '').trim().toUpperCase() === 'CSE' ? 'CS' : d || '');

/** A registration number as stored: no spaces or dashes, capitals ("2512 001" and "2512001" are the same person). */
export const normalizeUniversityId = (v) => String(v ?? '').replace(/[\s-]/g, '').toUpperCase();

/** Public registration with atomic seat reservation (no overselling under concurrent requests). */
export async function registerParticipant(event, data, { byAdmin = false } = {}) {
  const fromSheet = Boolean(data.sheetResponseKey);
  if (!fromSheet) {
    if (await Registration.exists({ event: event._id, email: data.email.toLowerCase() })) {
      throw new AppError('This email is already registered for this event', 409);
    }
    if (data.universityId && await Registration.exists({ event: event._id, universityId: data.universityId })) {
      throw new AppError('This registration number is already registered for this event', 409);
    }
    const state = registrationStatus(event);
    // An admin adding someone by hand (paid in cash) isn't held to the sign-up dates, only to the seats
    if (byAdmin && state === 'full') throw new AppError('This event is full. Raise the seat limit in the event first.', 409);
    if (!byAdmin && state === 'upcoming') throw new AppError('Registration for this event has not opened yet', 409);
    if (!byAdmin && state === 'closed') throw new AppError('Registration for this event is closed', 409);
    if (!byAdmin && state === 'full') throw new AppError('This event is full', 409); // includes the admin's manual seat count
  }

  const max = event.registration.maxParticipants;
  let status = 'confirmed';

  if (max > 0) {
    const reserved = await Event.findOneAndUpdate(
      { _id: event._id, 'counts.confirmed': { $lt: max } }, { $inc: { 'counts.confirmed': 1 } },
    );
    if (!reserved) {
      if (!fromSheet) throw new AppError(byAdmin ? 'This event is full. Raise the seat limit in the event first.' : 'This event is full', 409); // the site has no waitlist
      status = 'waitlisted';
      await Event.updateOne({ _id: event._id }, { $inc: { 'counts.waitlisted': 1 } });
    }
  } else {
    await Event.updateOne({ _id: event._id }, { $inc: { 'counts.confirmed': 1 } });
  }

  let created;
  try {
    created = await Registration.create({ ...data, event: event._id, status });
  } catch (err) {
    await syncCounts(event._id); // release the reserved seat
    if (err?.code === 11000) throw new AppError('This email is already registered for this event', 409);
    throw err;
  }
  // Two sign-ups with the same registration number sent at the same moment can both pass the check above.
  // The earlier one wins; the later one is removed again and told why.
  if (!fromSheet && data.universityId) {
    const first = await Registration.findOne({ event: event._id, universityId: data.universityId }).sort({ createdAt: 1, _id: 1 }).select('_id').lean();
    if (first && String(first._id) !== String(created._id)) {
      await Registration.deleteOne({ _id: created._id });
      await syncCounts(event._id);
      throw new AppError('This registration number is already registered for this event', 409);
    }
  }
  return created;
}

/** Public-safe event shape + computed registration state. */
export function serializeEvent(ev) {
  const o = ev.toObject ? ev.toObject() : ev;
  const max = o.registration?.maxParticipants || 0;
  const { counts: _counts, earlyFee: _ef, ...rest } = o; // internal seat counts stay out of the public shape
  const done = o.phase === 'completed'; // seat numbers stay in the admin panel until the event is over (then it's the attendance)
  return {
    ...rest,
    fee: feeText(o), // the early-bird price while it lasts, then the normal one
    registration: {
      enabled: o.registration?.enabled, opensAt: o.registration?.opensAt, closesAt: o.registration?.closesAt,
      limited: max > 0, ...(done ? { maxParticipants: max } : {}), waitlistEnabled: o.registration?.waitlistEnabled,
    },
    ...(done ? { seatsFilled: filledSeats(o) } : {}),
    registrationStatus: registrationStatus(ev),
    needsReceipt: needsReceipt(o),
  };
}

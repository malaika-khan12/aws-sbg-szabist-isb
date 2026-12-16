import mongoose from 'mongoose';
import { EVENT_CATEGORIES } from '../config/constants.js';
import { imageSchema, personSchema } from './shared.js';

const { Schema } = mongoose;

const eventSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, default: '' },
    category: { type: String, enum: EVENT_CATEGORIES, default: 'workshop' },
    status: { type: String, enum: ['draft', 'published'], default: 'draft', index: true }, // visibility
    phase: { type: String, enum: ['upcoming', 'completed'], default: 'upcoming' },
    date: { type: Date, required: true },
    startTime: String,
    endTime: String,
    venue: { type: String, default: '' },

    poster: imageSchema,
    banner: imageSchema,
    gallery: [imageSchema],

    agenda: [{ time: String, title: String, description: String }],
    speakers: [personSchema],
    judges: [personSchema],
    mentors: [personSchema],
    sponsors: [{ type: Schema.Types.ObjectId, ref: 'Sponsor' }],
    organisers: [{ type: Schema.Types.ObjectId, ref: 'TeamMember' }], // core team members shown under "Who made this happen"

    extraInfo: String,
    submissionLink: String,
    externalLinks: [{ label: String, url: String }], // Google Forms, Devpost, ...
    winners: [{ position: String, name: String, project: String, members: [String] }],
    recap: String,
    certificates: String,
    fee: String, // the normal price, e.g. "PKR 400"; empty (and no early-bird price) means free
    // Early-bird price: shown and charged until earlyUntil, then the site switches to `fee` on its own
    earlyFee: String, // e.g. "PKR 300"
    earlyUntil: Date, // the moment the early-bird price ends (e.g. 17 Dec, 11:59 PM Pakistan time)
    paymentInfo: String, // where to pay (account title, number), shown on the registration form when there is a fee

    isTeamEvent: { type: Boolean, default: false },
    teamSize: { min: { type: Number, default: 1 }, max: { type: Number, default: 5 } },

    registration: {
      enabled: { type: Boolean, default: false },
      opensAt: Date,
      closesAt: Date,
      maxParticipants: { type: Number, default: 0, min: 0 }, // 0 = unlimited
      waitlistEnabled: { type: Boolean, default: false },
      // Seats filled, typed in by an admin when sign-ups happen outside the site (e.g. Google Forms).
      // Empty = count the site's own registrations.
      seatsFilled: { type: Number, min: 0, default: null },
    },
    // maintained by the registration engine — never writable from the admin API
    counts: { confirmed: { type: Number, default: 0 }, waitlisted: { type: Number, default: 0 } },
  },
  { timestamps: true },
);

eventSchema.index({ status: 1, date: -1 });

/** Seats taken: the admin's manual count when set, otherwise the site's confirmed registrations. */
export function filledSeats(ev) {
  const manual = ev.registration?.seatsFilled;
  return manual != null ? manual : ev.counts?.confirmed || 0;
}

const earlyActive = (ev, now = new Date()) => !!(ev.earlyFee && ev.earlyUntil && new Date(ev.earlyUntil) > now);

/** The price someone signing up right now pays: the early-bird price until it ends, then the normal one. */
export const feeNow = (ev, now = new Date()) => ((earlyActive(ev, now) ? ev.earlyFee : ev.fee) || '').trim();

/** The fee line people see, e.g. "PKR 300 early bird until 17 Dec, then PKR 400", and just "PKR 400" afterwards. */
export function feeText(ev, now = new Date()) {
  if (!earlyActive(ev, now)) return ev.fee || '';
  const last = new Date(new Date(ev.earlyUntil).getTime() - 1).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Karachi' });
  return `${ev.earlyFee} early bird until ${last}${ev.fee ? `, then ${ev.fee}` : ''}`;
}

/** An event with a fee asks every sign-up for a payment receipt. Empty or "Free" means no fee. */
export const needsReceipt = (ev) => [ev.fee, ev.earlyFee].some((x) => { const f = (x || '').trim(); return !!f && !/^free\b/i.test(f); });

/** open | closed | full | upcoming */
export function registrationStatus(ev, now = new Date()) {
  const r = ev.registration || {};
  if (!r.enabled || ev.phase === 'completed') return 'closed';
  if (r.opensAt && r.opensAt > now) return 'upcoming';
  if (r.closesAt && r.closesAt < now) return 'closed';
  if (r.maxParticipants > 0 && filledSeats(ev) >= r.maxParticipants) return 'full';
  return 'open';
}

export const Event = mongoose.model('Event', eventSchema);

import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { TEAM_CATEGORIES } from '../config/constants.js';
import { imageSchema } from './shared.js';
import { slugify } from '../utils/slug.js';
import { RetiredSlug } from './RetiredSlug.js';

/** Membership card. Drawn on demand from this data (nothing is stored as an image), so name or photo edits carry over. */
const cardSchema = new mongoose.Schema(
  {
    id: { type: String, trim: true }, // AWS-XXXXXX, set when the card is first issued and never changed
    status: { type: String, enum: ['none', 'active', 'revoked'], default: 'none' },
    issuedAt: Date,
    revokedAt: Date,
    downloads: { type: Number, default: 0 }, // downloads from the admin Card Studio (each one is in CardDownload)
    lastDownloadAt: Date,
    role: { type: String, default: '', trim: true, maxlength: 60 }, // text under the team pill; empty = designation
    photo: imageSchema, // card-only photo; empty = the Team page photo
    crop: {
      zoom: { type: Number, default: 1, min: 1, max: 4 },
      x: { type: Number, default: 0, min: -1, max: 1 }, // -1 = left edge, 0 = centre, 1 = right edge
      y: { type: Number, default: 0, min: -1, max: 1 },
      brightness: { type: Number, default: 0, min: -50, max: 50 },
      contrast: { type: Number, default: 0, min: -50, max: 50 },
      saturation: { type: Number, default: 0, min: -100, max: 100 },
    },
  },
  { _id: false },
);

const teamSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    designation: { type: String, required: true, trim: true },
    category: { type: String, enum: TEAM_CATEGORIES.map(([k]) => k), required: true },
    department: { type: String, default: '' }, // department / wing
    bio: { type: String, default: '', maxlength: 1500 },
    photo: imageSchema,
    linkedin: String,
    github: String,
    // A second place on the public Team page (e.g. the co-lead who also leads the Technical team): that group and the title shown there
    secondary: { type: new mongoose.Schema({ category: { type: String, enum: TEAM_CATEGORIES.map(([k]) => k) }, designation: { type: String, trim: true, maxlength: 80 } }, { _id: false }), default: undefined },
    order: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
    // Last admin-panel change, shown in the admin Team list. Full history is in TeamLog.
    lastChange: { at: Date, by: String },
    // Public profile address /profile/<slug>. Set once from the name and kept, because card QR codes point at it.
    slug: { type: String, lowercase: true, trim: true },
    oldSlugs: { type: [String], default: undefined }, // earlier addresses that still lead here
    card: { type: cardSchema, default: () => ({}) },
  },
  { timestamps: true },
);
teamSchema.index({ category: 1, order: 1 });
teamSchema.index({ slug: 1 }, { unique: true, partialFilterExpression: { slug: { $type: 'string' } } });
teamSchema.index({ oldSlugs: 1 });
teamSchema.index({ 'card.id': 1 }, { unique: true, partialFilterExpression: { 'card.id': { $type: 'string' } } });

/** A free /profile/<slug> for this name: "ali-khan", then "ali-khan-2", ... */
export async function freeSlug(Model, name, excludeId) {
  const root = slugify(name).replace(/^event$/, 'member');
  for (let n = 1; ; n += 1) {
    const slug = n === 1 ? root : `${root}-${n}`;
    // eslint-disable-next-line no-await-in-loop
    const taken = await Model.exists({ $or: [{ slug }, { oldSlugs: slug }], ...(excludeId ? { _id: { $ne: excludeId } } : {}) })
      || await RetiredSlug.exists({ slug }); // a deleted member's address is never reused
    if (!taken) return slug;
  }
}

const ID_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I, so IDs read back correctly
export async function newCardId(Model) {
  for (;;) {
    const id = `AWS-${Array.from(crypto.randomBytes(6), (b) => ID_CHARS[b % ID_CHARS.length]).join('')}`;
    // eslint-disable-next-line no-await-in-loop
    if (!(await Model.exists({ 'card.id': id }))) return id;
  }
}

teamSchema.pre('validate', async function setSlug() {
  if (!this.slug) this.slug = await freeSlug(this.constructor, this.name, this._id);
});

export const TeamMember = mongoose.model('TeamMember', teamSchema);

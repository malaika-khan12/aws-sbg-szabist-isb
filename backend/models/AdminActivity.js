import mongoose from 'mongoose';

/** Everything an admin changed anywhere in the admin panel, plus data they exported or downloaded.
    Written by middleware/activity.js. Only Super Admins can read it (Admin users > Activity).
    Entries delete themselves after a year. */
export const ACTIVITY_KEEP_DAYS = 365;

const adminActivitySchema = new mongoose.Schema(
  {
    by: { id: mongoose.Schema.Types.ObjectId, name: String, email: String },
    section: String, // events, team, cards, sponsors, settings, recruitment, registrations, messages, media, users
    action: String, // created, updated, deleted, published, issued, exported, downloaded...
    title: String, // ready to show: "Edited event Intro Workshop"
    item: { id: mongoose.Schema.Types.ObjectId, name: String },
    summary: String, // extra detail: "42 rows", "Portrait layout"
    changes: [{ _id: false, field: String, from: String, to: String }],
  },
  { timestamps: { createdAt: 'at', updatedAt: false } },
);
adminActivitySchema.index({ 'by.id': 1, at: -1 });
adminActivitySchema.index({ at: 1 }, { expireAfterSeconds: ACTIVITY_KEEP_DAYS * 24 * 60 * 60 });

export const AdminActivity = mongoose.model('AdminActivity', adminActivitySchema);

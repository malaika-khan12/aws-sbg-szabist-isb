import mongoose from 'mongoose';
import { imageSchema } from './shared.js';

const { Schema } = mongoose;
const cta = { text: String, url: String };

const settingsSchema = new Schema(
  {
    key: { type: String, default: 'main', unique: true },
    general: {
      websiteName: { type: String, default: 'AWS SBG SZABIST' },
      chapterName: { type: String, default: 'AWS Student Builder Group' },
      universityName: { type: String, default: 'SZABIST' },
      logo: imageSchema,
      favicon: imageSchema,
      contactEmail: String,
      // Public website address, e.g. https://www.aws-sbg-szabist.vercel.app. Card QR codes open <siteUrl>/profile/<slug>.
      siteUrl: { type: String, trim: true },
    },
    homepage: {
      hero: { heading: String, description: String, primaryCta: cta, secondaryCta: cta },
      about: { title: String, body: String, image: imageSchema },
      whatWeDo: [{ title: String, description: String, icon: String }],
      stats: [{ label: String, value: String }],
      featuredEvent: { type: Schema.Types.ObjectId, ref: 'Event', default: null },
      highlights: [{ type: Schema.Types.ObjectId, ref: 'Event' }], // past event highlights
      communityCta: { heading: String, text: String, buttonText: String },
      footer: { text: String, links: [{ text: String, url: String }] },
      teamPreviewCount: { type: Number, default: 6 },
    },
    community: {
      whatsappUrl: String, // the ONE source of truth for every "Join Community" button
      qrCode: imageSchema,
      description: String,
      rules: String,
      memberCount: { type: Number, default: null }, // only shown if an admin enters a verified number
    },
    social: {
      instagram: { type: String, default: 'https://www.instagram.com/mlsaszabist_isb/' },
      linkedin: { type: String, default: 'https://www.linkedin.com/company/mlsa-szabist-isb/' },
      facebook: String, github: String, twitter: String, youtube: String,
      other: [{ label: String, url: String }],
    },
    seo: { metaTitle: String, metaDescription: String, ogImage: imageSchema },
    // Google Sheet -> registrations sync. While paused, sheet submissions are acknowledged but not imported;
    // run backfillRegistrations() in the sheet's Apps Script afterwards to catch up (it skips rows already imported).
    integrations: { sheetSyncPaused: { type: Boolean, default: false } },
    recruitment: {
      open: { type: Boolean, default: false },
      deadline: Date,
      announcement: String,
    },
  },
  { timestamps: true },
);

settingsSchema.statics.getMain = function getMain() {
  return this.findOneAndUpdate({ key: 'main' }, { $setOnInsert: { key: 'main' } }, { upsert: true, new: true });
};

export const SETTINGS_SECTIONS = ['general', 'homepage', 'community', 'social', 'seo', 'recruitment'];
export const Settings = mongoose.model('Settings', settingsSchema);

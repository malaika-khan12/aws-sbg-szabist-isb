import mongoose from 'mongoose';
import { SPONSOR_CATEGORIES } from '../config/constants.js';
import { imageSchema } from './shared.js';

const sponsorSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, default: '' },
    logo: imageSchema,
    icon: imageSchema,
    logoBg: { type: String, default: '' }, // tile colour behind the logo on the 8-bit pages, e.g. #000 (blank = read it from the logo's edge)
    logoFill: { type: Boolean, default: false }, // Sponsors page: the logo fills its tile, on the logo's own edge colour (for logos with a coloured background)
    stripFullLogo: { type: Boolean, default: false }, // strip tile shows the whole logo (name and all) instead of icon + name // logo only (no name in it), for the small sponsor strip tiles; falls back to the logo
    website: String,
    socials: { linkedin: String, twitter: String, facebook: String, instagram: String },
    category: { type: String, enum: SPONSOR_CATEGORIES, default: 'partner' },
    order: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);
sponsorSchema.index({ active: 1, category: 1, order: 1 });

export const Sponsor = mongoose.model('Sponsor', sponsorSchema);

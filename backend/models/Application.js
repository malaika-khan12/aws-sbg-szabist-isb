import mongoose from 'mongoose';
import { APPLICATION_STATUSES } from '../config/constants.js';

const { Schema } = mongoose;

const applicationSchema = new Schema(
  {
    position: { type: Schema.Types.ObjectId, ref: 'Position', required: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    universityId: { type: String, required: true, trim: true },
    department: String,
    semester: String,
    phone: String,
    whyJoin: { type: String, default: '' },
    experience: { type: String, default: '' },
    linkedin: String,
    github: String,
    portfolioUrl: String,
    status: { type: String, enum: APPLICATION_STATUSES, default: 'submitted', index: true },
    notes: { type: String, default: '' }, // internal reviewer notes
    history: [{ status: String, by: String, at: { type: Date, default: Date.now }, _id: false }],
  },
  { timestamps: true },
);
applicationSchema.index({ email: 1, position: 1 }, { unique: true });

export const Application = mongoose.model('Application', applicationSchema);

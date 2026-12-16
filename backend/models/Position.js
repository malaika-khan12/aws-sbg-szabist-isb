import mongoose from 'mongoose';

const positionSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    department: { type: String, default: '' },
    description: { type: String, default: '' },
    requirements: { type: String, default: '' },
    openings: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export const Position = mongoose.model('Position', positionSchema);

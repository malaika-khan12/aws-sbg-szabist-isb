import mongoose from 'mongoose';
import { MEDIA_FOLDERS } from '../config/constants.js';

const mediaSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, required: true, unique: true },
    folder: { type: String, enum: MEDIA_FOLDERS, default: 'general', index: true },
    filename: String,
    format: String,
    width: Number,
    height: Number,
    bytes: Number,
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
  },
  { timestamps: true },
);

export const Media = mongoose.model('Media', mediaSchema);

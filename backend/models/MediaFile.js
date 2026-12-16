import mongoose from 'mongoose';

/** Image bytes kept in the database when Cloudinary isn't connected. Served by GET /api/public/media/:id. */
const mediaFileSchema = new mongoose.Schema(
  { data: { type: Buffer, required: true }, contentType: { type: String, required: true }, bytes: Number },
  { timestamps: true },
);
export const MediaFile = mongoose.model('MediaFile', mediaFileSchema);

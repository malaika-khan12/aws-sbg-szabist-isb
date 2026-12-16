import mongoose from 'mongoose';

export const imageSchema = new mongoose.Schema({
  url: { type: String, trim: true }, publicId: { type: String, trim: true },
  // Set when the photo was cropped in the admin's photo editor: the uploaded original, and the framing used,
  // so the next edit starts from the full-quality original instead of an already-cropped copy.
  original: { url: { type: String, trim: true }, publicId: { type: String, trim: true } },
  crop: { z: Number, x: Number, y: Number },
}, { _id: false });

export const personSchema = new mongoose.Schema(
  { name: { type: String, required: true, trim: true }, title: String, organization: String, bio: String, photo: imageSchema, linkedin: String },
  { _id: true },
);

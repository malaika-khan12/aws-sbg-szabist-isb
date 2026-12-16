import mongoose from 'mongoose';
import { MESSAGE_TYPES } from '../config/constants.js';

const messageSchema = new mongoose.Schema(
  {
    type: { type: String, enum: MESSAGE_TYPES, default: 'contact', index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    organization: String,
    subject: String,
    message: { type: String, required: true, maxlength: 5000 },
    status: { type: String, enum: ['unread', 'read', 'replied'], default: 'unread', index: true },
  },
  { timestamps: true },
);

export const Message = mongoose.model('Message', messageSchema);

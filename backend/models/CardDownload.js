import mongoose from 'mongoose';

/** One membership card download from the admin Card Studio: whose card, which layout, who downloaded it, when. */
const cardDownloadSchema = new mongoose.Schema(
  {
    member: { id: mongoose.Schema.Types.ObjectId, name: String, slug: String },
    cardId: String,
    layout: { type: String, enum: ['portrait', 'wide'], required: true },
    by: { id: mongoose.Schema.Types.ObjectId, name: String, email: String },
  },
  { timestamps: { createdAt: 'at', updatedAt: false } },
);
cardDownloadSchema.index({ at: -1 });
cardDownloadSchema.index({ 'member.id': 1, at: -1 });

export const CardDownload = mongoose.model('CardDownload', cardDownloadSchema);

import mongoose from 'mongoose';

/** Who changed which team member, when, and what changed. Kept after a member is deleted. */
const teamLogSchema = new mongoose.Schema(
  {
    action: { type: String, enum: ['created', 'updated', 'deleted'], required: true },
    member: { id: mongoose.Schema.Types.ObjectId, name: String },
    by: { id: mongoose.Schema.Types.ObjectId, name: String, email: String },
    changes: [{ _id: false, field: String, from: String, to: String }],
  },
  { timestamps: { createdAt: 'at', updatedAt: false } },
);
teamLogSchema.index({ at: -1 });
teamLogSchema.index({ 'member.id': 1, at: -1 });

export const TeamLog = mongoose.model('TeamLog', teamLogSchema);

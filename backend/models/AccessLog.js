import mongoose from 'mongoose';

/** Who changed which admin's access, and how: extra permissions given or removed, and role changes.
    Kept after the account is deleted. Only Super Admins can read it (Admin users > Logs). */
const accessLogSchema = new mongoose.Schema(
  {
    action: { type: String, enum: ['created', 'updated'], required: true },
    target: { id: mongoose.Schema.Types.ObjectId, name: String, email: String },
    by: { id: mongoose.Schema.Types.ObjectId, name: String, email: String },
    added: { type: [String], default: undefined }, // permissions given
    removed: { type: [String], default: undefined }, // permissions taken away
    role: { from: String, to: String }, // role change (or the starting role of a new account)
  },
  { timestamps: { createdAt: 'at', updatedAt: false } },
);
accessLogSchema.index({ at: -1 });

export const AccessLog = mongoose.model('AccessLog', accessLogSchema);

const who = (a) => ({ id: a._id, name: a.name, email: a.email });

/** Records a change of access, if there was one. before: { role, permissions } or null for a new account. */
export async function logAccessChange(byAdmin, target, before) {
  const was = new Set(before?.permissions || []);
  const now = new Set(target.permissions || []);
  const added = [...now].filter((p) => !was.has(p));
  const removed = [...was].filter((p) => !now.has(p));
  const roleChanged = before && before.role !== target.role;
  if (before && !added.length && !removed.length && !roleChanged) return; // name / email / status edits aren't access changes
  if (!before && !added.length) return; // a new account with no extra permissions: nothing was given beyond its role
  await AccessLog.create({
    action: before ? 'updated' : 'created',
    target: who(target),
    by: who(byAdmin),
    ...(added.length ? { added } : {}),
    ...(removed.length ? { removed } : {}),
    ...(roleChanged ? { role: { from: before.role, to: target.role } } : !before ? { role: { to: target.role } } : {}),
  });
}

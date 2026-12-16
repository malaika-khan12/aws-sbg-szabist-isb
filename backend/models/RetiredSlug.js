import mongoose from 'mongoose';

/** Profile addresses of deleted members. Never handed out again, so an old printed QR code can't open someone else's page. */
const retiredSlugSchema = new mongoose.Schema({ slug: { type: String, required: true, unique: true }, name: String }, { timestamps: { createdAt: 'at', updatedAt: false } });

export const RetiredSlug = mongoose.model('RetiredSlug', retiredSlugSchema);

/** Retire every address a deleted member had (current and earlier ones). */
export async function retireSlugs(member) {
  const slugs = [member?.slug, ...(member?.oldSlugs || [])].filter(Boolean);
  if (!slugs.length) return;
  await RetiredSlug.bulkWrite(slugs.map((slug) => ({ updateOne: { filter: { slug }, update: { $setOnInsert: { slug, name: member.name } }, upsert: true } })));
}

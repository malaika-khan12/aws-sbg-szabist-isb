import { TeamMember } from '../models/TeamMember.js';
import { Sponsor } from '../models/Sponsor.js';
import { Event } from '../models/Event.js';
import { Settings } from '../models/Settings.js';
import { Media } from '../models/Media.js';
import { destroyAsset } from '../utils/cloudinary.js';

export async function isMediaInUse(id) {
  const hits = await Promise.all([
    TeamMember.exists({ $or: [{ 'photo.publicId': id }, { 'card.photo.publicId': id }] }),
    Sponsor.exists({ 'logo.publicId': id }),
    Event.exists({ $or: [{ 'poster.publicId': id }, { 'banner.publicId': id }, { 'gallery.publicId': id }] }),
    Settings.exists({
      $or: [
        { 'general.logo.publicId': id }, { 'general.favicon.publicId': id }, { 'homepage.about.image.publicId': id },
        { 'community.qrCode.publicId': id }, { 'seo.ogImage.publicId': id },
      ],
    }),
  ]);
  return hits.some(Boolean);
}

/** Delete images from Cloudinary + the media library — but only if nothing else still uses them. */
export async function releaseImages(ids) {
  const unique = [...new Set(ids.filter(Boolean))];
  await Promise.all(
    unique.map(async (id) => {
      if (await isMediaInUse(id)) return;
      await destroyAsset(id);
      await Media.deleteOne({ publicId: id });
    }),
  );
}

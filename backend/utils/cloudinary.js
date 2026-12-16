import { v2 as cloudinary } from 'cloudinary';
import { AppError } from './AppError.js';
import { MediaFile } from '../models/MediaFile.js';

export const isCloudinaryConfigured = () =>
  !!(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);

let configured = false;
function ensureConfig() {
  if (!isCloudinaryConfigured()) throw new AppError('Media storage (Cloudinary) is not configured on the server', 503);
  if (!configured) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true,
    });
    configured = true;
  }
}

const DB_PREFIX = 'db:';
const MAX_DB_BYTES = 4 * 1024 * 1024;

/** Without Cloudinary, images are stored in MongoDB and served from the API. Same result shape as Cloudinary. */
async function uploadToDb(buffer, { publicId, contentType = 'image/jpeg', baseUrl }) {
  if (buffer.length > MAX_DB_BYTES) throw new AppError('Image is too large. Please use one under 4 MB.', 413);
  let file;
  if (publicId?.startsWith(DB_PREFIX)) {
    file = await MediaFile.findByIdAndUpdate(publicId.slice(DB_PREFIX.length), { data: buffer, contentType, bytes: buffer.length }, { new: true });
  }
  if (!file) file = await MediaFile.create({ data: buffer, contentType, bytes: buffer.length });
  return {
    secure_url: `${baseUrl}/api/public/media/${file._id}`,
    public_id: `${DB_PREFIX}${file._id}`,
    format: contentType.split('/')[1],
    bytes: buffer.length,
  };
}

/** Upload an in-memory buffer. Pass publicId to replace an existing asset in place (URL stays valid). */
export function uploadBuffer(buffer, { folder = 'general', publicId, contentType, baseUrl } = {}) {
  if (!isCloudinaryConfigured()) return uploadToDb(buffer, { publicId, contentType, baseUrl });
  ensureConfig();
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        resource_type: 'image',
        ...(publicId ? { public_id: publicId, overwrite: true, invalidate: true } : { folder: `aws-sbg-szabist/${folder}` }),
        transformation: [{ width: 2400, height: 2400, crop: 'limit' }], // cap huge originals
      },
      (err, res) => (err ? reject(err) : resolve(res)),
    );
    stream.end(buffer);
  });
}

export async function destroyAsset(publicId) {
  if (publicId?.startsWith(DB_PREFIX)) { await MediaFile.deleteOne({ _id: publicId.slice(DB_PREFIX.length) }).catch(() => {}); return; }
  if (!publicId || !isCloudinaryConfigured()) return;
  try {
    ensureConfig();
    await cloudinary.uploader.destroy(publicId, { invalidate: true });
  } catch (e) {
    console.warn('Cloudinary destroy failed:', publicId, e.message);
  }
}

export const destroyMany = (ids) => Promise.all(ids.filter(Boolean).map(destroyAsset));

/** Adds automatic format/quality (+ optional width) to a Cloudinary delivery URL. */
export function optimizeUrl(url, width) {
  if (!url || !url.includes('/upload/')) return url;
  const t = ['f_auto', 'q_auto', width ? `w_${width}` : null].filter(Boolean).join(',');
  return url.replace('/upload/', `/upload/${t}/`);
}

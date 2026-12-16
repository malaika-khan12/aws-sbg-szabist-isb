import crypto from 'node:crypto';
import mongoose from 'mongoose';

let pending = null;

/* On a brand-new database (no admins yet) create the first Super Admin from
   SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD, so a hosted copy can be set up without
   running `npm run seed` by hand. Does nothing once any admin exists. */
async function firstRunSetup() {
  const { Admin } = await import('../models/Admin.js');
  const { Settings } = await import('../models/Settings.js');
  await Settings.getMain();
  const email = (process.env.SEED_ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD || '';
  if (!email || password.length < 10 || (await Admin.estimatedDocumentCount()) > 0) return;
  const admin = new Admin({ name: process.env.SEED_ADMIN_NAME || 'Super Admin', email, role: 'super_admin' });
  await admin.setPassword(password);
  await admin.save();
  console.log(`First Super Admin created: ${email}`);
}

async function ensureJwtSecret() {
  if ((process.env.JWT_SECRET || '').length >= 32) return;
  const secrets = mongoose.connection.collection('app_secrets');
  try {
    await secrets.updateOne({ _id: 'jwt' }, { $setOnInsert: { value: crypto.randomBytes(48).toString('base64url'), createdAt: new Date() } }, { upsert: true });
  } catch (e) {
    if (e?.code !== 11000) throw e; // another instance created it at the same moment: use theirs
  }
  const doc = await secrets.findOne({ _id: 'jwt' });
  if (!doc?.value) throw new Error('Could not load the sign-in key');
  process.env.JWT_SECRET = doc.value;
}

/** Connects once and reuses the connection (serverless functions stay warm between requests). */
export async function connectDB() {
  if (mongoose.connection.readyState === 1 && !pending) return mongoose.connection;
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not set');
  mongoose.set('strictQuery', true);
  if (!pending) {
    pending = mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 })
      .then(async (m) => {
        console.log('MongoDB connected');
        await ensureJwtSecret();
        try { await firstRunSetup(); } catch (e) { console.error('First-run setup failed:', e.message); }
        return m.connection;
      })
      .catch((e) => { pending = null; throw e; });
  }
  return pending;
}

// Creates the first Super Admin (no public registration exists) and the default settings document.
import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { Admin } from '../models/Admin.js';
import { Settings } from '../models/Settings.js';

await connectDB();
const email = (process.env.SEED_ADMIN_EMAIL || '').toLowerCase();
const password = process.env.SEED_ADMIN_PASSWORD;
if (!email || !password || password.length < 10) throw new Error('Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD (10+ chars) in .env');

if (await Admin.exists({ email })) {
  console.log(`Admin ${email} already exists — nothing to do.`);
} else {
  const admin = new Admin({ name: process.env.SEED_ADMIN_NAME || 'Super Admin', email, role: 'super_admin' });
  await admin.setPassword(password);
  await admin.save();
  console.log(`Super Admin created: ${email}  (change the password after first login)`);
}
await Settings.getMain();
console.log('Default settings ready.');
await mongoose.disconnect();

import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { ROLES, ROLE_PERMISSIONS, SUPER_ONLY } from '../config/constants.js';

const adminSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, default: 'content_manager' },
    permissions: { type: [String], default: [] }, // extra permissions on top of the role
    active: { type: Boolean, default: true },
    tokenVersion: { type: Number, default: 0 }, // bump to revoke all issued tokens
    lastLoginAt: Date, // last sign-in with the password
    lastActiveAt: Date, // last time they used the admin panel (updated at most once a minute)
    // "Forgot password": only a SHA-256 hash of the emailed token is stored, and it expires
    resetTokenHash: { type: String, select: false },
    resetTokenExpires: { type: Date, select: false },
  },
  { timestamps: true },
);

adminSchema.methods.setPassword = async function setPassword(plain) {
  this.passwordHash = await bcrypt.hash(plain, 12);
  this.tokenVersion += 1; // signs out every other session
  this.resetTokenHash = undefined; // any unused reset link stops working
  this.resetTokenExpires = undefined;
};

adminSchema.methods.effectivePermissions = function effectivePermissions() {
  const all = [...new Set([...(ROLE_PERMISSIONS[this.role] || []), ...this.permissions])];
  return this.role === 'super_admin' ? all : all.filter((p) => !SUPER_ONLY.includes(p));
};

adminSchema.methods.hasPermission = function hasPermission(p) {
  if (this.role === 'super_admin') return true;
  return !SUPER_ONLY.includes(p) && this.effectivePermissions().includes(p);
};

adminSchema.methods.toSafe = function toSafe() {
  return {
    id: this._id, name: this.name, email: this.email, role: this.role, permissions: this.permissions,
    effectivePermissions: this.effectivePermissions(), active: this.active, lastLoginAt: this.lastLoginAt, lastActiveAt: this.lastActiveAt, createdAt: this.createdAt,
  };
};

export const Admin = mongoose.model('Admin', adminSchema);

import { ZodError } from 'zod';
import mongoose from 'mongoose';
import multer from 'multer';
import { AppError } from '../utils/AppError.js';

export const notFound = (req, res) => res.status(404).json({ error: `Not found: ${req.method} ${req.originalUrl}` });

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'Validation failed',
      details: err.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
    });
  }
  if (err instanceof mongoose.Error.ValidationError) {
    return res.status(400).json({
      error: 'Validation failed',
      details: Object.values(err.errors).map((e) => ({ field: e.path, message: e.message })),
    });
  }
  if (err instanceof mongoose.Error.CastError) return res.status(400).json({ error: `Invalid ${err.path}` });
  if (err?.code === 11000) {
    return res.status(409).json({ error: 'Duplicate value', fields: Object.keys(err.keyPattern || {}) });
  }
  if (err instanceof multer.MulterError) return res.status(400).json({ error: err.message });
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Malformed JSON body' });

  const status = err.status || 500;
  if (status >= 500) console.error(err);
  return res.status(status).json({
    // Expected errors (AppError) always show their message; only unexpected crashes are hidden in production.
    error: status >= 500 && process.env.NODE_ENV === 'production' && !(err instanceof AppError) ? 'Something went wrong on the server. Please try again.' : err.message,
    ...(err.details ? { details: err.details } : {}),
  });
}

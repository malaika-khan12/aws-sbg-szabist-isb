import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import { errorHandler, notFound } from './middleware/error.js';
import authRoutes from './routes/auth.js';
import adminRoutes from './routes/admin/index.js';
import publicRoutes from './routes/public.js';
import googleSheetsRegistrationRoutes from './routes/googleSheetsRegistrations.js';
import googleSheetsTeamRoutes from './routes/googleSheetsTeam.js';
import { startTeamSheetSync } from './services/teamSheetSync.js';
import { isAllowedOrigin } from './utils/origins.js';

// Missing settings are reported by GET /api/health instead of crashing the whole
// function on start (a crash on Vercel shows up only as FUNCTION_INVOCATION_FAILED).
// Only the database is required: the sign-in key (JWT_SECRET) is generated and stored on first run
// when it isn't set (see config/db.js).
const missingEnv = () => [
  !process.env.MONGODB_URI && 'MONGODB_URI',
].filter(Boolean);

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(helmet());

// Allowed frontends: local dev, the live site and its preview links, FRONTEND_URL, plus anything in CORS_ORIGINS
app.use(cors({
  origin: (origin, cb) => cb(null, !origin || isAllowedOrigin(origin)),
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// Accept calls with or without the /api prefix and with doubled slashes,
// so a VITE_API_URL of "https://host" or "https://host/" still reaches the routes.
app.use((req, res, next) => {
  req.url = req.url.replace(/\/{2,}/g, '/');
  if (!req.url.startsWith('/api/') && req.url !== '/api') req.url = `/api${req.url === '/' ? '' : req.url}`;
  next();
});

app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));
// Whole-API limit per IP. A campus network puts many students behind one IP, so it is generous, and signed-in
// admin requests and image loads don't count toward it (admin routes have their own login protection).
app.use('/api', rateLimit({
  windowMs: 15 * 60 * 1000, limit: 3000, standardHeaders: true, legacyHeaders: false,
  skip: (req) => req.path.startsWith('/admin') || req.path.startsWith('/auth/me') || req.path.startsWith('/public/media/'),
  message: { error: 'Too many requests from this network. Please wait a few minutes and try again.' },
}));

let dbError = null;
app.get(['/api', '/api/health'], async (req, res) => {
  const missing = missingEnv();
  if (!missing.includes('MONGODB_URI')) {
    try { await connectDB(); dbError = null; } catch (e) { dbError = e.message; }
  }
  res.status(missing.length || dbError ? 503 : 200).json({
    ok: !missing.length && !dbError,
    db: mongoose.connection.readyState === 1,
    missingEnv: missing,
    dbError,
  });
});

// Connect to MongoDB on the first request (and reuse the connection while the function stays warm)
app.use('/api', async (req, res, next) => {
  const missing = missingEnv();
  if (missing.length) return res.status(503).json({ error: `Server is missing settings: ${missing.join(', ')}` });
  try { await connectDB(); return next(); } catch (e) {
    console.error('MongoDB connection failed:', e.message);
    return res.status(503).json({ error: 'Database is unreachable. Check MONGODB_URI and the Atlas Network Access list.' });
  }
});

app.use('/api/public', publicRoutes);
app.use('/api/integrations/google-sheets/registrations', googleSheetsRegistrationRoutes);
app.use('/api/integrations/google-sheets/team', googleSheetsTeamRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use(notFound);
app.use(errorHandler);

// Vercel runs the exported app as a function; locally we start a normal server
if (!process.env.VERCEL) {
  const port = process.env.PORT || 5000;
  app.listen(port, () => { console.log(`API listening on :${port}`); startTeamSheetSync(); });
}

export default app;

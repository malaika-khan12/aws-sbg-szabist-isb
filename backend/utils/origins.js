// Frontend addresses allowed to call the API (and to appear in password reset links)
const defaults = [
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:3000',
  'https://mlsaszabistofficial.vercel.app',
];
const fromEnv = () => [process.env.FRONTEND_URL, ...(process.env.CORS_ORIGINS || '').split(',')]
  .map((s) => (s || '').trim().replace(/\/+$/, '')).filter(Boolean);
const vercelPreview = /^https:\/\/mlsaszabistofficial(-[a-z0-9-]+)?\.vercel\.app$/;

export const isAllowedOrigin = (origin) => !!origin && (defaults.includes(origin) || fromEnv().includes(origin) || vercelPreview.test(origin));

/** Where the admin site lives, for links in emails. FRONTEND_URL wins; otherwise the calling site, if it is an allowed one. */
export const frontendBase = (origin) => (process.env.FRONTEND_URL || '').trim().replace(/\/+$/, '') || (isAllowedOrigin(origin) ? origin : '');

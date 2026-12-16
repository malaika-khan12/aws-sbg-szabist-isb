// VITE_API_URL may be set as "https://host", "https://host/" or "https://host/api".
// Normalise it to ".../api" with no trailing slash: a trailing slash made every request
// go to "//public/..." which Vercel redirects, and browsers block redirected CORS requests.
function apiBase(raw) {
  const v = (raw || '').trim().replace(/\/+$/, '');
  if (!v) return '/api';
  return /\/api$/.test(v) ? v : `${v}/api`;
}
const BASE = apiBase(import.meta.env.VITE_API_URL);
export default BASE;
let token = localStorage.getItem('mlsa_token');
let onUnauthorized = () => {};

export const setToken = (t) => {
  token = t;
  if (t) localStorage.setItem('mlsa_token', t); else localStorage.removeItem('mlsa_token');
};
export const getToken = () => token;
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

export class ApiError extends Error {
  constructor(message, status, details) { super(message); this.status = status; this.details = details; }
}

function buildUrl(path, params) {
  const url = new URL(BASE + path, window.location.origin);
  Object.entries(params || {}).forEach(([k, v]) => { if (v !== '' && v !== null && v !== undefined) url.searchParams.set(k, v); });
  return url.toString();
}

async function request(path, { method = 'GET', body, form, params, raw } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (form) payload = form;
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }

  let res;
  try {
    res = await fetch(buildUrl(path, params), { method, headers, body: payload, credentials: 'include' });
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0);
  }
  if (raw && res.ok) return res;
  let data = null;
  try { data = await res.json(); } catch { /* empty body */ }
  if (!res.ok) {
    if (res.status === 401 && token && !path.startsWith('/auth/login')) onUnauthorized();
    const detail = Array.isArray(data?.details) ? data.details.map((d) => `${d.field ? `${d.field}: ` : ''}${d.message}`).join('; ') : '';
    throw new ApiError([data?.error || 'Something went wrong', detail].filter(Boolean).join(' — '), res.status, data?.details);
  }
  return data;
}

/** Large photos are scaled to 2000px and re-encoded before upload, so phone pictures stay well under the server's size limit. */
async function shrinkImage(file, max = 2000) {
  if (file.keepAsIs || !/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 1.5 * 1024 * 1024) return file;
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, 'image/webp', 0.88));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, '') + '.webp', { type: 'image/webp' });
  } catch { return file; }
}

export const api = {
  get: (path, params) => request(path, { params }),
  post: (path, body) => request(path, { method: 'POST', body }),
  put: (path, body) => request(path, { method: 'PUT', body }),
  patch: (path, body) => request(path, { method: 'PATCH', body }),
  del: (path, params) => request(path, { method: 'DELETE', params }),
  /** POST a FormData (fields plus files) as multipart. */
  postForm: (path, form) => request(path, { method: 'POST', form }),
  /** Authenticated file fetch, e.g. a payment receipt for an <img> via URL.createObjectURL. */
  blob: async (path) => (await request(path, { raw: true })).blob(),
  upload: async (path, file, params, method = 'POST') => {
    const form = new FormData();
    form.append('file', await shrinkImage(file));
    return request(path, { method, form, params });
  },
  /** Authenticated file download (CSV exports). */
  download: async (path, params, filename) => {
    const res = await request(path, { params, raw: true });
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(a.href);
  },
};

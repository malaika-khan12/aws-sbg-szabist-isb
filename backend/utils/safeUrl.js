import { AppError } from './AppError.js';

const URL_KEY = /(url|link|website|linkedin|github|instagram|facebook|twitter|youtube)$/i;
const OK = /^(https?:\/\/|\/|#|mailto:)/i;

const DOMAIN = /^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+([/?#:].*)?$/i;
const HANDLE = /^@?[a-z0-9][a-z0-9_.-]{0,99}$/i;

/** Fixes what people naturally type: "linkedin.com/in/x" or "www.site.com" gets https://, and a bare LinkedIn/GitHub username becomes the profile link. */
function tidyUrl(key, v) {
  const t = v.trim();
  if (!t || /^(https?:\/\/|\/|#|mailto:)/i.test(t)) return t;
  if (DOMAIN.test(t)) return `https://${t}`;
  if (/linkedin$/i.test(key) && HANDLE.test(t)) return `https://www.linkedin.com/in/${t.replace(/^@/, '')}`;
  if (/github$/i.test(key) && HANDLE.test(t)) return `https://github.com/${t.replace(/^@/, '')}`;
  if (/instagram$/i.test(key) && HANDLE.test(t)) return `https://www.instagram.com/${t.replace(/^@/, '')}`;
  return t;
}

/** Rejects javascript:/data: URLs in any url-like field before they reach the public site.
 *  Tidies common shorthand in place first, so the cleaned value is what gets saved. */
export function assertSafeUrls(value, path = '') {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    Object.keys(value).forEach((k) => { if (typeof value[k] === 'string' && URL_KEY.test(k)) value[k] = tidyUrl(k, value[k]); });
  }
  if (Array.isArray(value)) return value.forEach((v, i) => assertSafeUrls(v, `${path}[${i}]`));
  if (value && typeof value === 'object') {
    return Object.entries(value).forEach(([k, v]) => {
      if (typeof v === 'string' && URL_KEY.test(k) && v.trim() && !OK.test(v.trim())) {
        throw new AppError(`"${v.trim().slice(0, 60)}" isn't a valid link for ${k}. Paste the full address, for example https://…`, 400);
      }
      assertSafeUrls(v, path ? `${path}.${k}` : k);
    });
  }
  return undefined;
}

/**
 * Link previews for WhatsApp, LinkedIn, Facebook, X and other apps that read a page's tags without running JavaScript.
 * vercel.json sends only those apps' bots here (by user agent); people still get the normal site straight from the CDN.
 * It returns the site's own index.html with the title, description and image of the event or member being shared.
 */
// Set API_URL (for example https://your-api.onrender.com/api) in the main site's Vercel environment variables.
const API = process.env.API_URL || 'https://REPLACE-WITH-YOUR-API-URL/api';
const SITE_NAME = 'AWS SBG SZABIST';
const DEFAULT_DESCRIPTION = 'AWS Student Builder Group at SZABIST Islamabad: workshops, hackathons and a community of students building real skills in cloud, AI and software.';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const clip = (s, n) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t; };

/** A JPEG copy about 1200px wide: previews load fast and every app can show it */
function shareImage(url, origin) {
  if (!url) return null;
  if (url.startsWith('/')) return `${origin}${url}`;
  if (url.includes('/public/media/') && !url.includes('?')) return `${url}?w=1200&fmt=jpg`;
  if (url.includes('/upload/')) return url.replace('/upload/', '/upload/f_jpg,q_auto,w_1200/');
  return url;
}

async function getJson(path) {
  const r = await fetch(`${API}${path}`, { headers: { accept: 'application/json' } });
  return r.ok ? r.json() : null;
}

const fmtDate = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Karachi' });

async function pageMeta(path, origin) {
  const ev = path.match(/^\/events\/([a-z0-9-]{1,120})\/?$/i);
  if (ev) {
    const e = await getJson(`/public/events/${ev[1].toLowerCase()}`);
    if (e) {
      const when = [fmtDate(e.date), e.venue].map((x) => String(x || '').trim()).filter(Boolean).join(' · ');
      return {
        title: `${e.title} · ${SITE_NAME}`,
        description: clip(`${when}. ${e.recap || e.description || ''}`, 200),
        image: shareImage(e.poster?.url || e.banner?.url, origin),
        type: 'article',
      };
    }
  }
  const user = path.match(/^\/user\/([a-z0-9-]{1,90})\/?$/i);
  if (user) {
    const m = (await getJson(`/public/team/${user[1].toLowerCase()}`))?.member;
    if (m?.name) {
      return {
        title: `${m.name} · ${SITE_NAME}`,
        description: clip([m.designation, m.group, 'AWS Student Builder Group, SZABIST Islamabad'].filter(Boolean).join(' · '), 200),
        image: shareImage(m.photo?.url, origin),
        type: 'profile',
      };
    }
  }
  return null;
}

export default async function handler(req, res) {
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const origin = `https://${host}`;
  const path = String(req.query.path || '/');
  let html;
  try {
    html = await (await fetch(`${origin}/index.html`)).text();
  } catch {
    res.status(502).send('');
    return;
  }
  let meta = null;
  try { meta = await pageMeta(path, origin); } catch { /* the API is down: the site-wide tags in index.html still apply */ }
  if (meta) {
    const url = `${origin}${path}`;
    const tags = [
      `<meta property="og:title" content="${esc(meta.title)}" />`,
      `<meta property="og:description" content="${esc(meta.description)}" />`,
      `<meta property="og:type" content="${meta.type}" />`,
      `<meta property="og:url" content="${esc(url)}" />`,
      meta.image && `<meta property="og:image" content="${esc(meta.image)}" />`,
      `<meta name="twitter:title" content="${esc(meta.title)}" />`,
      `<meta name="twitter:description" content="${esc(meta.description)}" />`,
      meta.image && `<meta name="twitter:image" content="${esc(meta.image)}" />`,
      `<link rel="canonical" href="${esc(url)}" />`,
    ].filter(Boolean).join('\n    ');
    // Drop the site-wide versions of the tags this page replaces, then add the page's own
    html = html
      .replace(/\s*<meta (property|name)="(og:(title|description|type|url|image(:\w+)?)|twitter:(title|description|image))"[^>]*>/g, '')
      .replace(/<title>[^<]*<\/title>/, `<title>${esc(meta.title)}</title>`)
      .replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(meta.description)}" />`)
      .replace('</head>', `    ${tags}\n  </head>`);
  }
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=86400');
  res.status(200).send(html);
}

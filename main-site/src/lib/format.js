export const cx = (...a) => a.filter(Boolean).join(' ');
export const fmtDate = (d, opts) =>
  d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', ...opts }) : '';
export const fmtDateTime = (d) =>
  d ? new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
const p = (n) => String(n).padStart(2, '0');
export const toLocalInput = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
export const fromLocalInput = (v) => (v ? new Date(v).toISOString() : '');
/** Cloudinary delivery optimisation (auto format/quality + optional width). */
const MEDIA_W = [300, 400, 800, 1200, 1600];
export const img = (url, w) => {
  if (!url) return url;
  if (url.includes('/upload/')) return url.replace('/upload/', `/upload/f_auto,q_auto${w ? `,w_${w}` : ''}/`);
  // Images stored in our database: ask the API for a resized WebP copy
  if (w && url.includes('/public/media/') && !url.includes('?')) return `${url}?w=${MEDIA_W.find((x) => x >= w) || 1600}`;
  return url;
};
export const label = (s) => String(s || '').replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
export const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

/** The colour at a logo's top-left corner, so a "fills its tile" logo sits on its own background with no white border. */
export function edgeColour(im, done) {
  try {
    const c = document.createElement('canvas'); c.width = 1; c.height = 1;
    c.getContext('2d').drawImage(im, 2, 2, 1, 1, 0, 0, 1, 1);
    const [r, g, b, a] = c.getContext('2d').getImageData(0, 0, 1, 1).data;
    if (a > 200) done(`rgb(${r} ${g} ${b})`);
  } catch { /* the image can't be read (another site's server): the tile keeps its normal background */ }
}

/* ---------- Event times (all events are in Pakistan, UTC+5, no daylight saving) ---------- */
const PKT_OFFSET_MIN = 5 * 60;

/** "12:30", "4 PM", "04:00 pm" -> minutes after midnight, or null */
function parseClock(t) {
  const m = String(t || '').trim().match(/^(\d{1,2})(?::(\d{2}))?\s*([ap]\.?m\.?)?$/i);
  if (!m) return null;
  let h = Number(m[1]); const min = Number(m[2] || 0); const ap = m[3]?.[0]?.toLowerCase();
  if (ap === 'p' && h < 12) h += 12;
  if (ap === 'a' && h === 12) h = 0;
  return h > 23 || min > 59 ? null : h * 60 + min;
}

/** The event's start (and end) as real moments in time, using its Pakistan date and start/end times */
export function eventTimes(ev) {
  if (!ev?.date) return null;
  const [y, mo, d] = new Date(ev.date).toLocaleDateString('en-CA', { timeZone: 'Asia/Karachi' }).split('-').map(Number);
  const at = (mins) => new Date(Date.UTC(y, mo - 1, d, 0, 0) + (mins - PKT_OFFSET_MIN) * 60000);
  const s = parseClock(ev.startTime); let e = parseClock(ev.endTime);
  if (s != null && e != null && e <= s && e + 720 > s) e += 720; // "12:30 to 4:00" means 4 pm
  const start = at(s ?? 9 * 60); // no start time: 9 am, so a countdown still lands on the day
  const end = e != null && e > (s ?? 0) ? at(e) : new Date(start.getTime() + 2 * 3600000);
  return { start, end, allDay: s == null };
}

const calStamp = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

/** Google Calendar "add event" link */
export function googleCalendarUrl(ev, pageUrl) {
  const t = eventTimes(ev); if (!t) return null;
  const q = new URLSearchParams({
    action: 'TEMPLATE', text: ev.title, dates: `${calStamp(t.start)}/${calStamp(t.end)}`,
    details: `${ev.description ? `${String(ev.description).slice(0, 600)}\n\n` : ''}${pageUrl || ''}`, location: ev.venue || 'SZABIST Islamabad',
  });
  return `https://calendar.google.com/calendar/render?${q}`;
}


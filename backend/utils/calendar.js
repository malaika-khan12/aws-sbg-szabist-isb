/* Event times: every event is in Pakistan (UTC+5, no daylight saving). Mirrors frontend/src/lib/format.js eventTimes. */
const PKT_OFFSET_MIN = 5 * 60;

function parseClock(t) {
  const m = String(t || '').trim().match(/^(\d{1,2})(?::(\d{2}))?\s*([ap]\.?m\.?)?$/i);
  if (!m) return null;
  let h = Number(m[1]); const min = Number(m[2] || 0); const ap = m[3]?.[0]?.toLowerCase();
  if (ap === 'p' && h < 12) h += 12;
  if (ap === 'a' && h === 12) h = 0;
  return h > 23 || min > 59 ? null : h * 60 + min;
}

export function eventTimes(ev) {
  if (!ev?.date) return null;
  const [y, mo, d] = new Date(ev.date).toLocaleDateString('en-CA', { timeZone: 'Asia/Karachi' }).split('-').map(Number);
  const at = (mins) => new Date(Date.UTC(y, mo - 1, d, 0, 0) + (mins - PKT_OFFSET_MIN) * 60000);
  const s = parseClock(ev.startTime); let e = parseClock(ev.endTime);
  if (s != null && e != null && e <= s && e + 720 > s) e += 720;
  const start = at(s ?? 9 * 60);
  const end = e != null && e > (s ?? 0) ? at(e) : new Date(start.getTime() + 2 * 3600000);
  return { start, end };
}

const stamp = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const esc = (s) => String(s || '').replace(/[\;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, '\\n');

/** An iCalendar file for one event (Apple Calendar, Outlook), or null when the event has no date */
export function eventIcs(ev, pageUrl) {
  const t = eventTimes(ev); if (!t) return null;
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//AWS SBG SZABIST//Events//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
    `UID:${ev._id || ev.slug}@aws-sbg-szabist.vercel.app`, `DTSTAMP:${stamp(new Date())}`, `DTSTART:${stamp(t.start)}`, `DTEND:${stamp(t.end)}`,
    `SUMMARY:${esc(ev.title)}`, `LOCATION:${esc(ev.venue || 'SZABIST Islamabad')}`, `DESCRIPTION:${esc(pageUrl)}`, `URL:${pageUrl}`,
    'END:VEVENT', 'END:VCALENDAR'].join('\r\n') + '\r\n';
}

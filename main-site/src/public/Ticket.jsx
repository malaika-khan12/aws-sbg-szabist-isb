import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BadgeCheck, CalendarDays, Clock, Loader2, MapPin, Printer, ScanLine, TriangleAlert } from 'lucide-react';
import { api, getToken } from '../lib/api.js';
import { img } from '../lib/format.js';
import qrcode from '../cards/vendor/qrcode.js';

/**
 * /ticket/<code>: a participant's ticket, opened from the QR or the ticket email. Shows the QR to scan at the door,
 * prints cleanly (or saves as PDF from the print dialog), and for a signed-in admin adds a Check in button.
 */
const DEPTS = { CS: 'Computer Science', CSE: 'Computer Science', SE: 'Software Engineering', AI: 'Artificial Intelligence' };
const day = (d) => new Date(d).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Karachi' });
const clock = (t) => { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); if (!m) return t || ''; const h = Number(m[1]); return `${((h + 11) % 12) + 1}:${m[2]} ${h < 12 ? 'AM' : 'PM'}`; };
const at = (d) => new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Karachi' });

function Qr({ text }) {
  const { d, size } = useMemo(() => {
    const qr = qrcode(0, 'M'); qr.addData(text, 'Byte'); qr.make();
    const n = qr.getModuleCount(); let p = '';
    for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) if (qr.isDark(y, x)) p += `M${x + 2},${y + 2}h1v1h-1z`;
    return { d: p, size: n + 4 };
  }, [text]);
  return <svg viewBox={`0 0 ${size} ${size}`} className="h-full w-full" shapeRendering="crispEdges" role="img" aria-label="Ticket QR code"><rect width={size} height={size} fill="#fff" /><path d={d} fill="#1B0F3B" /></svg>;
}

/** Door check-in, shown only to a signed-in admin (the server checks the session again). */
function CheckIn({ t, onDone }) {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  if (!t.valid) return null;
  const go = async () => {
    setBusy(true); setErr('');
    try { const r = await api.post(`/admin/registrations/tickets/${t.code}/check-in`); onDone(r); } catch (e) { setErr(e.status === 401 || e.status === 403 ? 'Sign in to the admin panel on this phone to check people in.' : e.message); } finally { setBusy(false); }
  };
  return (
    <div className="ticket-admin no-print mb-4 rounded-xl border p-4">
      <p className="flex items-center gap-2 text-sm font-semibold"><ScanLine className="h-4 w-4" aria-hidden="true" />Door check-in</p>
      {t.checkedInAt && t.justNow
        ? <p className="ticket-door ticket-door--ok mt-2">Checked in. Let {t.name.split(' ')[0]} in.</p>
        : t.checkedInAt
          ? <p className="ticket-door ticket-door--used mt-2">Already used: checked in at {at(t.checkedInAt)}. Check their student card before letting them in.</p>
          : <button type="button" className="btn btn-primary btn-lg mt-3 w-full" onClick={go} disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <BadgeCheck className="h-4 w-4" />}Check in {t.name.split(' ')[0]}</button>}
      {err && <p className="mt-2 text-sm text-red-600">{err}</p>}
    </div>
  );
}

export default function Ticket() {
  const { code } = useParams();
  const [state, setState] = useState({ status: 'loading' });
  useEffect(() => {
    let live = true;
    api.get(`/public/tickets/${encodeURIComponent(code)}`)
      .then((t) => live && setState({ status: 'ok', t }))
      .catch((e) => live && setState({ status: e.status === 404 ? 'missing' : 'error', message: e.message }));
    return () => { live = false; };
  }, [code]);
  useEffect(() => { if (state.t) document.title = `Ticket · ${state.t.name}`; }, [state.t]);

  if (state.status === 'loading') return <div className="container-x grid min-h-[60vh] place-items-center"><Loader2 className="h-6 w-6 animate-spin text-azure" aria-label="Loading ticket" /></div>;
  if (state.status !== 'ok') {
    return (
      <div className="container-x py-16">
        <div className="card mx-auto max-w-md p-6 text-center">
          <TriangleAlert className="mx-auto h-8 w-8 text-amber-500" aria-hidden="true" />
          <h1 className="mt-3 font-display text-2xl font-bold">{state.status === 'missing' ? 'Ticket not found' : 'Couldn’t load the ticket'}</h1>
          <p className="mt-2 text-ink-500">{state.status === 'missing' ? 'Check the link in your ticket email, or ask the AWS SBG team at the entrance.' : state.message}</p>
        </div>
      </div>
    );
  }

  const { t } = state; const ev = t.event;
  const art = ev.banner?.url || ev.poster?.url;
  const url = `${window.location.origin}/ticket/${t.code}`;
  const admin = !!getToken();
  const rows = [
    ['Ticket ID', t.ticketId, true], ['Registration number', t.universityId, true],
    ['Department', DEPTS[t.department] || t.department], ['Semester', t.semester],
  ].filter(([, v]) => v);

  return (
    <div className="container-x pb-12 pt-6 sm:pt-8">
      <div className="mx-auto max-w-md">
        <div className="no-print mb-4 grid grid-cols-2 gap-2">
          <Link to={`/events/${ev.slug}`} className="btn btn-secondary"><ArrowLeft className="h-4 w-4" />Event details</Link>
          <button type="button" className="btn btn-primary" onClick={() => window.print()}><Printer className="h-4 w-4" />Print or save PDF</button>
        </div>

        {admin && <CheckIn t={t} onDone={(r) => setState((s) => ({ ...s, t: { ...s.t, checkedInAt: r.checkedInAt, justNow: !r.already } }))} />}

        <article className="ticket-print overflow-hidden rounded-2xl" aria-label={`Ticket for ${t.name}`}>
          {art && <div className="ticket-art h-36 sm:h-44"><img src={img(art, 800)} alt="" className="h-full w-full object-cover object-top" /></div>}
          <div className="px-5 pb-5 pt-5 sm:px-6">
            <p className="ticket-kicker text-sm font-semibold">{ev.title} · AWS SBG SZABIST</p>
            <div className="mt-2 flex items-start justify-between gap-3">
              <h1 className="font-display text-3xl font-bold leading-tight">{t.name}</h1>
              {t.valid
                ? <span className="ticket-badge ticket-badge--ok mt-1 shrink-0">Paid <BadgeCheck className="h-4 w-4" aria-hidden="true" /></span>
                : <span className="ticket-badge ticket-badge--no mt-1 shrink-0">Not confirmed</span>}
            </div>
            <ul className="ticket-meta mt-3 space-y-1.5 text-[0.95rem]">
              <li className="flex items-center gap-2"><CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" />{day(ev.date)}</li>
              {ev.startTime && <li className="flex items-center gap-2"><Clock className="h-4 w-4 shrink-0" aria-hidden="true" />{clock(ev.startTime)}{ev.endTime ? ` to ${clock(ev.endTime)}` : ''}</li>}
              {ev.venue && <li className="flex items-center gap-2"><MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />{ev.venue}</li>}
            </ul>
          </div>

          <div className="ticket-tear" aria-hidden="true" />

          <div className="px-5 pb-6 pt-5 sm:px-6">
            {t.valid && t.checkedInAt ? (
              <div className="ticket-used rounded-xl p-4 text-center">
                <BadgeCheck className="mx-auto h-8 w-8" aria-hidden="true" />
                <p className="mt-2 font-display text-lg font-bold">Used for entry</p>
                <p className="mt-1 text-sm">Checked in {at(t.checkedInAt)}. This ticket can’t be used again.</p>
              </div>
            ) : t.valid ? (
              <>
                <div className="mx-auto w-56 rounded-xl bg-white p-2 sm:w-60"><Qr text={url} /></div>
                <p className="ticket-scan mt-3 text-center text-xs font-bold">SCAN AT THE ENTRANCE</p>
              </>
            ) : (
              <p className="ticket-warn rounded-xl p-4 text-sm">This ticket’s payment hasn’t been confirmed, so it can’t be used for entry. If you’ve paid, reply to your registration email and the team will sort it out.</p>
            )}
            <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3">
              {rows.map(([k, v, mono]) => (
                <div key={k} className={`min-w-0 ${k === 'Ticket ID' ? 'col-span-2' : ''}`}><dt className="ticket-label text-[0.7rem] font-bold">{k.toUpperCase()}</dt><dd className={`mt-0.5 break-words font-semibold ${mono ? 'tabular-nums tracking-wide' : ''}`}>{v}</dd></div>
              ))}
            </dl>
            <div className="ticket-notes mt-5 space-y-2 border-t pt-4 text-sm leading-relaxed">
              <p>One person per ticket. Bring this ticket, on your phone or printed, and your student card.</p>
              <p><b>Non-refundable:</b> fees are final, including if you can’t attend or arrive late.</p>
            </div>
          </div>
        </article>

      </div>
    </div>
  );
}

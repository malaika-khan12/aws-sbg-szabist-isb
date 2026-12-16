import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CalendarDays, MapPin, SearchCheck, ShieldCheck, ShieldX } from 'lucide-react';
import { api } from '../lib/api.js';
import { fmtDate } from '../lib/format.js';
import { Button } from '../components/ui.jsx';
import { PageTop } from './shared.jsx';

const tidy = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^AWS SBG/, '');
const pretty = (s) => { const c = tidy(s); return c.length > 4 ? `${c.slice(0, 4)}-${c.slice(4, 8)}` : c; };

/** /verify and /verify/<code>: checks a participation certificate's code and shows who it was issued to */
export default function Verify() {
  const { code: fromUrl } = useParams();
  const nav = useNavigate();
  const [code, setCode] = useState(fromUrl ? pretty(fromUrl) : '');
  const [state, setState] = useState({ status: fromUrl ? 'loading' : 'idle' });

  useEffect(() => {
    if (!fromUrl) { setState({ status: 'idle' }); return undefined; }
    let live = true;
    setCode(pretty(fromUrl));
    setState({ status: 'loading' });
    api.get(`/public/certificates/${encodeURIComponent(tidy(fromUrl))}`)
      .then((r) => live && setState({ status: 'found', cert: r }))
      .catch((e) => live && setState({ status: e.status === 404 ? 'missing' : 'error', message: e.message }));
    return () => { live = false; };
  }, [fromUrl]);

  const submit = (e) => { e.preventDefault(); if (tidy(code).length === 8) nav(`/verify/${tidy(code)}`); };
  const { status, cert } = state;

  return (
    <>
      <PageTop title="Check a certificate" intro="Every AWS SBG SZABIST participation certificate has a code at the bottom. Enter it to confirm the certificate is real." />
      <div className="container-x pb-12">
        <div className="mx-auto max-w-xl space-y-5">
          <form onSubmit={submit} className="card flex flex-col gap-3 p-5 sm:flex-row sm:items-end">
            <div className="min-w-0 flex-1">
              <label htmlFor="cert-code" className="label">Certificate code</label>
              <input id="cert-code" className="input font-mono text-lg uppercase tracking-[.15em]" placeholder="XXXX-XXXX" value={code} autoComplete="off" spellCheck={false}
                onChange={(e) => setCode(pretty(e.target.value))} maxLength={9} inputMode="text" aria-describedby="cert-code-help" />
              <p id="cert-code-help" className="mt-1 text-xs text-ink-500">8 letters and numbers, printed after “Certificate” at the bottom.</p>
            </div>
            <Button type="submit" className="btn-lg shrink-0" disabled={tidy(code).length !== 8} loading={status === 'loading'}><SearchCheck className="h-4 w-4" />Check</Button>
          </form>

          <div aria-live="polite">
            {status === 'found' && cert && (
              <article className="verify-result card overflow-hidden p-0">
                <div className="verify-ok flex items-center gap-3 px-5 py-3 text-sm font-semibold">
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />Verified: this certificate was issued by AWS SBG SZABIST
                </div>
                <div className="p-5 sm:p-6">
                  <p className="text-sm text-ink-500">{cert.type} certificate issued to</p>
                  <p className="mt-1 font-display text-3xl font-bold leading-tight text-ink">{cert.name}</p>
                  <p className="mt-3 text-ink-700">for taking part in <Link to={`/events/${cert.event.slug}`} className="font-semibold text-azure hover:underline">{cert.event.title}</Link></p>
                  <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 border-t border-slate-100 pt-4 text-sm text-ink-500">
                    <span className="flex items-center gap-2"><CalendarDays className="h-4 w-4" aria-hidden="true" />{fmtDate(cert.event.date)}</span>
                    {cert.event.venue && <span className="flex items-center gap-2"><MapPin className="h-4 w-4" aria-hidden="true" />{cert.event.venue}</span>}
                    <span className="font-mono tracking-wider">{cert.code}</span>
                  </div>
                </div>
              </article>
            )}
            {status === 'missing' && (
              <div className="verify-bad card flex items-start gap-3 p-5">
                <ShieldX className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                <div><p className="font-semibold">No certificate has the code {pretty(fromUrl)}.</p><p className="mt-1 text-sm text-ink-500">Check the code for typos. If it still doesn’t match, the certificate wasn’t issued by AWS SBG SZABIST.</p></div>
              </div>
            )}
            {status === 'error' && <p className="text-sm text-ink-500" role="alert">{state.message || 'The check could not run. Please try again.'}</p>}
          </div>
        </div>
      </div>
    </>
  );
}

import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useSite } from '../lib/site.jsx';
import { label } from '../lib/format.js';
import { JoinLink, PageHero, Titlebar } from './ui.jsx';

const TYPES = [
  ['contact', 'A student with a question'],
  ['sponsor', 'A potential sponsor'],
  ['speaker', 'A potential speaker'],
  ['judge', 'A potential judge'],
  ['partner', 'A partner organization'],
];

const SOCIAL_KEYS = ['instagram', 'linkedin', 'facebook', 'twitter', 'youtube', 'github', 'tiktok', 'discord'];

function useSocials() {
  const { settings } = useSite();
  const s = settings.social || {};
  return [
    ...SOCIAL_KEYS.filter((k) => s[k]).map((k) => ({ key: k, url: s[k], name: label(k) })),
    ...(s.other || []).filter((o) => o.url).map((o) => ({ key: o.label || o.url, url: o.url, name: o.label || 'Link' })),
  ];
}

function CopyEmail({ email }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    let ok = false;
    try { await navigator.clipboard.writeText(email); ok = true; } catch {
      const t = document.createElement('textarea'); t.value = email; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(t); t.select();
      try { ok = document.execCommand('copy'); } catch { /* the address is still a mailto link */ }
      t.remove();
    }
    if (ok) { setCopied(true); setTimeout(() => setCopied(false), 2000); }
  };
  return <button type="button" onClick={copy} className="eb-btn eb-btn-ghost eb-btn-sm" aria-live="polite">{copied ? 'COPIED ✓' : 'Copy address'}</button>;
}

export default function ContactPage() {
  const [sp] = useSearchParams();
  const { settings } = useSite();
  const email = settings.general?.contactEmail;
  const socials = useSocials();
  const start = TYPES.some(([v]) => v === sp.get('type')) ? sp.get('type') : 'contact';
  const [f, setF] = useState({ type: start, name: '', email: '', organization: '', subject: '', message: '', website: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState('');
  const set = (k) => (e) => setF((c) => ({ ...c, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr('');
    try { const r = await api.post('/public/contact', f); setDone(r?.message || 'Thanks, your message is in. We will get back to you soon.'); }
    catch (e2) { setErr(e2.message || 'Something went wrong. Please try again.'); }
    finally { setBusy(false); }
  };

  return (
    <>
      <PageHero plate="PRESS START" title="Say hello." intro="Questions, sponsorship, speaking or judging. We read every message." />

      <section className="eb-section eb-dark eb-tight" aria-labelledby="contact-title">
        <div className="eb-wrap">
          <h2 id="contact-title" className="sr-only">Send us a message</h2>
          <div className="eb-contact-grid">
            <div className="eb-window eb-form" data-r>
              <Titlebar label="MESSAGE.EXE" />
              {done ? (
                <div className="eb-form-body"><p className="eb-alert eb-ok eb-full" role="status">{done}</p></div>
              ) : (
                <form className="eb-form-body" onSubmit={submit} noValidate={false}>
                  {err && <p className="eb-alert eb-full" role="alert">{err}</p>}
                  <label className="eb-field eb-full">I’m reaching out as
                    <select value={f.type} onChange={set('type')}>
                      {TYPES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                    </select>
                  </label>
                  <label className="eb-field"><span>Name <em aria-hidden="true">*</em></span>
                    <input required value={f.name} onChange={set('name')} autoComplete="name" placeholder="Your name" />
                  </label>
                  <label className="eb-field"><span>Email <em aria-hidden="true">*</em></span>
                    <input required type="email" value={f.email} onChange={set('email')} autoComplete="email" placeholder="you@example.com" />
                  </label>
                  {f.type !== 'contact' && (
                    <label className="eb-field eb-full">Organization
                      <input value={f.organization} onChange={set('organization')} autoComplete="organization" />
                    </label>
                  )}
                  <label className="eb-field eb-full">Subject
                    <input value={f.subject} onChange={set('subject')} />
                  </label>
                  <label className="eb-field eb-full"><span>Message <em aria-hidden="true">*</em></span>
                    <textarea required minLength={10} maxLength={5000} rows={6} value={f.message} onChange={set('message')} />
                    <small>At least 10 characters.</small>
                  </label>
                  <input type="text" name="website" className="eb-hp" value={f.website} onChange={set('website')} tabIndex={-1} autoComplete="off" aria-hidden="true" />
                  <div className="eb-full"><button type="submit" className="eb-btn eb-btn-primary" disabled={busy}>{busy ? 'SENDING…' : 'Send message →'}</button></div>
                </form>
              )}
            </div>

            <aside className="eb-aside" aria-label="Other ways to reach us">
              {email && (
                <article className="eb-window" data-r>
                  <Titlebar label="MAIL" />
                  <div className="eb-window-body">
                    <h3>Email us directly</h3>
                    <p><a className="eb-mail" href={`mailto:${email}`}>{email}</a></p>
                    <CopyEmail email={email} />
                  </div>
                </article>
              )}
              {socials.length > 0 && (
                <article className="eb-window" data-r>
                  <Titlebar label="FOLLOW" />
                  <div className="eb-window-body">
                    <h3>Follow along</h3>
                    <div className="eb-socials">{socials.map((s) => <a key={s.key} className="eb-tag" href={s.url} target="_blank" rel="noreferrer">{s.name}</a>)}</div>
                  </div>
                </article>
              )}
              <article className="eb-window" data-r>
                <Titlebar label="CHAT" />
                <div className="eb-window-body">
                  <h3>Chat with the community</h3>
                  <p>Event news, questions and help from other builders.</p>
                  <JoinLink sm>Join on WhatsApp →</JoinLink>
                </div>
              </article>
            </aside>
          </div>
        </div>
      </section>
    </>
  );
}

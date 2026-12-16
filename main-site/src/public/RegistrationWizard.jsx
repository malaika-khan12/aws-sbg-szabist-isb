import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Copy, ImageUp, Loader2, X } from 'lucide-react';
import { api } from '../lib/api.js';
import { headerHeight, scrollToElement } from '../lib/scroll.js';

/**
 * The event registration form: four short steps (you, your studies, event and payment, review), then submit.
 * Answers are kept in this browser while filling in (not the receipt), so a closed tab doesn't lose them.
 * Events with a fee ask for a payment receipt photo, which goes to the admins only.
 */
const DEPARTMENTS = [['CS', 'Computer Science (CS)'], ['SE', 'Software Engineering (SE)'], ['AI', 'Artificial Intelligence (AI)'], ['Other', 'Other']];
const SKILLS = [
  ['Beginner', 'New to coding, or a first workshop'],
  ['Intermediate', 'Built a few projects, comfortable with one language'],
  ['Advanced', 'Comfortable with full-stack or system design'],
];
const STEPS = [
  { title: 'Personal details', intro: 'The details we’ll use to reach you.', fields: ['name', 'universityId', 'email', 'phone'] },
  { title: 'Academic profile', intro: 'A little about what you study and build.', fields: ['department', 'semester', 'skillLevel'] },
  { title: 'Event and payment', intro: 'A few details to get you event-ready.', fields: ['bringingLaptop', 'szabistWifi', 'receipt'] },
  { title: 'Review and submit', intro: 'Check everything before you send it.', fields: ['consent'] },
];
const LABELS = {
  name: 'Full name', universityId: 'Registration number', email: 'Personal email', phone: 'Contact number',
  department: 'Department', semester: 'Semester', skillLevel: 'Skill level', bringingLaptop: 'Own laptop', szabistWifi: 'Laptop on SZABIST internet', receipt: 'Payment receipt',
};
// People type 0300 1234567 or paste +92 300 1234567: keep just the 10 digits after +92
const phoneDigits = (val) => String(val).replace(/\D/g, '').replace(/^0+/, '').replace(/^923/, '3').slice(0, 10);
const EMPTY = { name: '', universityId: '', email: '', phone: '', department: '', semester: '', skillLevel: '', bringingLaptop: '', szabistWifi: '', consent: false, website: '' };

// University addresses (…@szabist-isb.pk) aren't accepted: the ticket goes to a personal inbox
const UNI_EMAIL = /@szabist-isb\.pk$/i;
function problem(field, v, receipt, needsReceipt) {
  const s = typeof v[field] === 'string' ? v[field].replace(/\s+/g, ' ').trim() : v[field]; // any kind of space counts as one
  switch (field) {
    case 'name': return s.length < 3 ? 'Enter your full name.' : !/^\p{L}[\p{L}\p{M} .'-]{1,79}$/u.test(s) ? 'Use letters only in your name.' : '';
    case 'universityId': return /^\d{4,12}$/.test(s) ? '' : 'Use digits only, as on your student card.';
    case 'email': return !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) ? 'Enter a valid email address.'
      : UNI_EMAIL.test(s) ? 'Use your personal email, not your university (@szabist-isb.pk) email.' : '';
    case 'phone': return /^3\d{9}$/.test(s) ? '' : 'Enter the 10 digits after +92, starting with 3.';
    case 'department': return s ? '' : 'Choose your department.';
    case 'semester': return s ? '' : 'Choose your semester.';
    case 'skillLevel': return s ? '' : 'Choose your skill level.';
    case 'bringingLaptop': return s === 'Yes' ? '' : 'A laptop is required for this workshop. Tick this box to continue.';
    case 'szabistWifi': return s ? '' : 'Choose Yes or No.';
    case 'receipt': return !needsReceipt || receipt ? '' : 'Upload a photo or screenshot of your payment receipt.';
    case 'consent': return s ? '' : 'Tick this box to submit.';
    default: return '';
  }
}

/** Phone photos are several MB: scale to 1600px and save as JPEG, smaller each try, until under about 1.2 MB. */
async function shrinkReceipt(file) {
  if (!/^image\//.test(file.type)) throw new Error('Choose an image: a photo or screenshot of the receipt.');
  let bmp;
  try { bmp = await createImageBitmap(file); } catch { throw new Error('We couldn’t open that image. Try a screenshot in JPEG or PNG.'); }
  const canvas = document.createElement('canvas');
  let k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  for (let i = 0; i < 5; i += 1) {
    canvas.width = Math.round(bmp.width * k); canvas.height = Math.round(bmp.height * k);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    // eslint-disable-next-line no-await-in-loop
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.84 - i * 0.08));
    if (blob && (blob.size < 1.2 * 1024 * 1024 || i === 4)) return blob;
    k *= 0.8;
  }
  throw new Error('That image is too large. Try a screenshot instead.');
}

export default function RegistrationWizard({ ev, onDone }) {
  const key = `mlsa-reg-${ev.slug}`;
  const [v, setV] = useState(() => {
    try {
      const saved = { ...EMPTY, ...JSON.parse(localStorage.getItem(key) || '{}'), consent: false };
      if (saved.department === 'CSE') saved.department = 'CS'; // a half-filled form from before the rename
      return saved;
    } catch { return EMPTY; }
  });
  const [step, setStep] = useState(0);
  const [shown, setShown] = useState(() => new Set()); // fields whose error is visible: touched, or a Continue was pressed
  const [receipt, setReceipt] = useState(null); // { blob, name, url }
  const [receiptBusy, setReceiptBusy] = useState(false);
  const [receiptErr, setReceiptErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [taken, setTaken] = useState({}); // { email, universityId }: already registered for this event
  const [err, setErr] = useState('');
  const top = useRef(null);
  const moved = useRef(false);
  const need = !!ev.needsReceipt;

  useEffect(() => { const { consent, website, ...keep } = v; localStorage.setItem(key, JSON.stringify(keep)); }, [v, key]);
  useEffect(() => () => receipt?.url && URL.revokeObjectURL(receipt.url), [receipt]);
  // After Continue / Back, move focus to the step heading so screen readers announce the new step
  useEffect(() => { if (moved.current) top.current?.focus({ preventScroll: true }); moved.current = true; }, [step]);

  const set = (k) => (e) => {
    if (taken[k]) setTaken((t) => ({ ...t, [k]: '' })); // editing the field clears "already registered"
    const val = e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e;
    setV((c) => ({ ...c, [k]: k === 'phone' ? phoneDigits(val) : k === 'universityId' ? String(val).replace(/\D/g, '').slice(0, 12) : val }));
  };
  const show = (k) => () => setShown((s) => new Set(s).add(k));
  const msg = (k) => (shown.has(k) ? (k === 'receipt' && receiptErr) || problem(k, v, receipt, need) || taken[k] || '' : '');
  const stepOk = (i) => STEPS[i].fields.every((f) => !problem(f, v, receipt, need) && !taken[f]);
  const TAKEN = { email: 'This email is already registered for this event.', universityId: 'This registration number is already registered for this event.' };
  // Point at the field the server says is already registered, on step 1
  const showTaken = (which) => {
    setTaken((t) => ({ ...t, ...Object.fromEntries(which.map((k) => [k, TAKEN[k]])) }));
    setShown((s) => new Set([...s, ...which]));
    if (step !== 0) go(0); // from the review step: back to step 1, scrolled into view
    setTimeout(() => document.querySelector(`[data-field="${which[0]}"] input`)?.focus({ preventScroll: step !== 0 }), 60);
  };

  const go = (i) => {
    setErr('');
    setStep(i);
    const box = document.getElementById('register');
    if (box && box.getBoundingClientRect().top < 0) {
      const y = box.getBoundingClientRect().top + window.scrollY - 96;
      if (window.__mlsaLenis) window.__mlsaLenis.scrollTo(y); else window.scrollTo({ top: y, behavior: 'smooth' });
    }
  };
  const next = async () => {
    // Step 1: make sure this email and registration number haven't signed up already, before the rest (and the payment)
    if (step === 0 && stepOk(0)) {
      setChecking(true); setErr('');
      try {
        const r = await api.post(`/public/events/${ev.slug}/check`, { email: v.email.trim(), universityId: v.universityId });
        const which = [r.universityIdTaken && 'universityId', r.emailTaken && 'email'].filter(Boolean);
        if (which.length) return showTaken(which);
      } catch { /* the server checks again on submit */ } finally { setChecking(false); }
      return go(1);
    }
    if (stepOk(step)) return go(step + 1);
    setShown((s) => new Set([...s, ...STEPS[step].fields]));
    const first = STEPS[step].fields.find((f) => problem(f, v, receipt, need));
    document.querySelector(`[data-field="${first}"] input, [data-field="${first}"] select`)?.focus();
    return undefined;
  };

  const pickReceipt = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setReceiptErr(''); setReceiptBusy(true); show('receipt')();
    try {
      const blob = await shrinkReceipt(file);
      setReceipt({ blob, name: file.name, url: URL.createObjectURL(blob) });
    } catch (e2) { setReceipt(null); setReceiptErr(e2.message); } finally { setReceiptBusy(false); }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (step < 3) return next();
    if (!STEPS.every((_, i) => stepOk(i))) { setShown(new Set(STEPS.flatMap((s) => s.fields))); return go(STEPS.findIndex((_, i) => !stepOk(i))); }
    setBusy(true); setErr('');
    const body = {
      name: v.name.replace(/\s+/g, ' ').trim(), email: v.email.trim(), universityId: v.universityId, phone: `+92${v.phone}`, department: v.department,
      semester: v.semester, skillLevel: v.skillLevel, bringingLaptop: v.bringingLaptop, szabistWifi: v.szabistWifi, consent: 'true', website: v.website,
    };
    try {
      let res;
      if (need) {
        const form = new FormData();
        Object.entries(body).forEach(([k, val]) => form.append(k, val));
        form.append('receipt', receipt.blob, 'receipt.jpg');
        res = await api.postForm(`/public/events/${ev.slug}/register`, form);
      } else res = await api.post(`/public/events/${ev.slug}/register`, body);
      localStorage.removeItem(key);
      // Glide up to the top of the registration card first (the button keeps its spinner), then swap the form
      // for the confirmation, so the confetti bursts where the visitor is already looking and nothing jumps.
      const finish = () => onDone({ ...res, email: body.email, needsReceipt: need });
      const card = document.getElementById('register');
      const offset = headerHeight() + 16;
      if (card && card.getBoundingClientRect().top < offset - 2) {
        let finished = false;
        const once = () => { if (!finished) { finished = true; finish(); } };
        scrollToElement(card, { offset, onDone: once });
        setTimeout(once, 1600); // in case the scroll is interrupted
      } else finish();
    } catch (e2) {
      setBusy(false);
      if (e2.status === 409 && /email is already/i.test(e2.message)) showTaken(['email']);
      else if (e2.status === 409 && /registration number is already/i.test(e2.message)) showTaken(['universityId']);
      else setErr(e2.message);
    }
    return undefined;
  };

  const review = useMemo(() => [
    ['Personal details', 0, [['name', v.name], ['universityId', v.universityId], ['email', v.email], ['phone', v.phone && `+92 ${v.phone}`]]],
    ['Academic profile', 1, [['department', DEPARTMENTS.find(([k]) => k === v.department)?.[1]], ['semester', v.semester], ['skillLevel', v.skillLevel]]],
    ['Event and payment', 2, [['bringingLaptop', v.bringingLaptop === 'Yes' ? 'Yes, I’ll bring it' : ''], ['szabistWifi', v.szabistWifi], ...(need ? [['receipt', receipt ? 'Uploaded' : '']] : [])]],
  ], [v, receipt, need]);

  const err1 = (k) => (msg(k) ? <p className="reg-error" id={`reg-${k}-err`} role="alert">{msg(k)}</p> : null);
  const aria = (k) => ({ 'aria-invalid': !!msg(k), 'aria-describedby': msg(k) ? `reg-${k}-err` : undefined });
  const choice = (k, value, children, className = '') => (
    <label key={value} className={`reg-choice ${className}`}>
      <input type="radio" name={`reg-${k}`} value={value} checked={v[k] === value} onChange={(e) => { set(k)(e); show(k)(); }} />
      <span>{children}</span>
    </label>
  );

  return (
    <form className="reg-wizard" onSubmit={submit} noValidate>
      <p className="text-xs font-semibold text-ink-500">Step {step + 1} of 4</p>
      <div className="reg-progress mt-2" role="progressbar" aria-label="Registration progress" aria-valuemin={1} aria-valuemax={4} aria-valuenow={step + 1}>
        <span style={{ '--reg-progress': `${((step + 1) / 4) * 100}%` }} />
      </div>
      <h3 ref={top} tabIndex={-1} className="mt-4 font-display text-lg font-bold text-ink outline-none">{STEPS[step].title}</h3>
      <p className="mb-4 text-sm text-ink-500">{STEPS[step].intro}</p>

      {step === 0 && (
        <div className="space-y-4">
          <div data-field="name"><label className="label" htmlFor="reg-name">Full name</label>
            <input id="reg-name" className="input" autoComplete="name" value={v.name} onChange={set('name')} onBlur={show('name')} {...aria('name')} />{err1('name')}</div>
          <div data-field="universityId"><label className="label" htmlFor="reg-uid">Registration number</label>
            <input id="reg-uid" className="input tabular-nums" inputMode="numeric" autoComplete="off" placeholder="e.g. 2512345" value={v.universityId} onChange={set('universityId')} onBlur={show('universityId')} {...aria('universityId')} />{err1('universityId')}</div>
          <div data-field="email"><label className="label" htmlFor="reg-email">Personal email</label>
            <input id="reg-email" className="input" type="email" autoComplete="email" placeholder="e.g. name@gmail.com" value={v.email} onChange={set('email')} onBlur={show('email')} {...aria('email')} />
            {!msg('email') && <p className="reg-hint">Not your university email. Your ticket is sent here.</p>}{err1('email')}</div>
          <div data-field="phone"><label className="label" htmlFor="reg-phone">Contact number</label>
            <div className="reg-prefix"><span aria-hidden="true">+92</span>
              <input id="reg-phone" className="input tabular-nums" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="3001234567" value={v.phone} onChange={set('phone')} onBlur={show('phone')} {...aria('phone')} /></div>
            {err1('phone')}</div>
        </div>
      )}

      {step === 1 && (
        <div className="space-y-5">
          <div data-field="department"><label className="label" htmlFor="reg-dept">Department</label>
            <select id="reg-dept" className="input" value={v.department} onChange={(e) => { set('department')(e); show('department')(); }} {...aria('department')}>
              <option value="">Choose your department</option>{DEPARTMENTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>{err1('department')}</div>
          <fieldset data-field="semester"><legend className="label">Semester</legend>
            <div className="reg-semesters">{['1', '2', '3', '4', '5', '6', '7', '8'].map((s) => choice('semester', s, s))}</div>{err1('semester')}</fieldset>
          <fieldset data-field="skillLevel"><legend className="label">Skill level</legend>
            <div className="grid gap-2 sm:grid-cols-3">{SKILLS.map(([s, d]) => choice('skillLevel', s, <><b>{s}</b><small>{d}</small></>, 'reg-skill'))}</div>{err1('skillLevel')}</fieldset>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-5">
          <div data-field="bringingLaptop"><p className="label">Laptop</p>
            <label className="reg-consent">
              <input type="checkbox" checked={v.bringingLaptop === 'Yes'} onChange={(e) => { set('bringingLaptop')(e.target.checked ? 'Yes' : ''); show('bringingLaptop')(); }} {...aria('bringingLaptop')} />
              <span>I’ll bring my own laptop, fully charged. It’s required: the whole workshop is hands-on.</span>
            </label>
            {err1('bringingLaptop')}</div>
          <fieldset data-field="szabistWifi"><legend className="label">Is your laptop connected to SZABIST internet?</legend>
            <div className="grid grid-cols-2 gap-2">{choice('szabistWifi', 'Yes', 'Yes')}{choice('szabistWifi', 'No', 'Not yet')}</div>
            {v.szabistWifi === 'No' && <p className="reg-hint">Please get it connected before the event, so you’re online from the start.</p>}
            {err1('szabistWifi')}</fieldset>
          {need && (
            <div data-field="receipt">
              <p className="label">Payment</p>
              <div className="reg-pay">
                <p><span className="text-ink-500">Fee</span> <b className="text-ink">{ev.fee}</b></p>
                {ev.paymentInfo && <PaymentInfo text={ev.paymentInfo} />}
              </div>
              <label className="label mt-4" htmlFor="reg-receipt">Payment receipt</label>
              {receipt ? (
                <div className="reg-file">
                  <img src={receipt.url} alt="Your payment receipt" />
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-ink">{receipt.name}</p><p className="text-xs text-ink-500">Ready to upload</p></div>
                  <button type="button" className="reg-file-x" onClick={() => setReceipt(null)} aria-label="Remove receipt"><X className="h-4 w-4" /></button>
                </div>
              ) : (
                <label className="reg-drop" htmlFor="reg-receipt" aria-busy={receiptBusy}>
                  {receiptBusy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <ImageUp className="h-5 w-5" aria-hidden="true" />}
                  <span><b>{receiptBusy ? 'Preparing image…' : 'Upload a photo or screenshot'}</b><small>Only the AWS SBG team sees it.</small></span>
                </label>
              )}
              <input id="reg-receipt" type="file" accept="image/*" className="sr-only" onChange={pickReceipt} {...aria('receipt')} />
              {err1('receipt')}
            </div>
          )}
        </div>
      )}

      {step === 3 && (
        <div className="space-y-3">
          {review.map(([title, i, rows]) => (
            <section key={title} className="reg-review">
              <div className="flex items-center justify-between gap-2"><h4 className="text-xs font-bold text-ink-700">{title}</h4>
                <button type="button" className="text-xs font-semibold text-azure hover:underline" onClick={() => go(i)} aria-label={`Edit ${title.toLowerCase()}`}>Edit</button></div>
              <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2">{rows.map(([k, val]) => (
                <div key={k} className="min-w-0"><dt className="text-xs text-ink-500">{LABELS[k]}</dt><dd className="break-words text-sm text-ink">{val || '—'}</dd></div>))}</dl>
            </section>
          ))}
          <label className="reg-consent" data-field="consent">
            <input type="checkbox" checked={v.consent} onChange={(e) => { set('consent')(e); show('consent')(); }} {...aria('consent')} />
            <span>I agree to my details being used for event communication.</span>
          </label>
          {err1('consent')}
          {err && <p className="reg-error reg-error--box" role="alert">{err}</p>}
        </div>
      )}

      <input type="text" name="website" value={v.website} onChange={set('website')} className="hidden" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <div className="mt-6 flex items-center gap-3">
        {step > 0 && <button type="button" className="btn btn-secondary" onClick={() => go(step - 1)} disabled={busy}><ArrowLeft className="h-4 w-4" />Back</button>}
        <button type="submit" className="btn btn-primary btn-lg ml-auto min-w-[10rem]" disabled={busy || receiptBusy || checking}>
          {busy ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />Submitting…</> : checking ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />Checking…</> : step < 3 ? <>Continue<ArrowRight className="h-4 w-4" /></> : <>Submit registration<ArrowRight className="h-4 w-4" /></>}
        </button>
      </div>
    </form>
  );
}

/* "Where to pay", with a copy button right after each account or phone number in it */
const NUMBER = /(\+?\d[\d -]{5,}\d)/;
function PaymentInfo({ text }) {
  return (
    <div className="mt-2 text-ink-700">
      {String(text).split('\n').map((line, i) => (
        <p key={i} className="min-h-[1.25em]">
          {line.split(NUMBER).map((part, j) => (j % 2 ? <span key={j} className="whitespace-nowrap">{part}<CopyNumber value={part} /></span> : part))}
        </p>
      ))}
    </div>
  );
}

function CopyNumber({ value }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async () => {
    const digits = value.replace(/[\s-]/g, '');
    let ok = false;
    try { await navigator.clipboard.writeText(digits); ok = true; } catch {
      // Older browsers, or the clipboard API blocked: copy through a hidden text box instead
      const t = document.createElement('textarea'); t.value = digits; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(t); t.select();
      try { ok = document.execCommand('copy'); } catch { /* the number is still on screen */ }
      t.remove();
    }
    if (ok) { setCopied(true); clearTimeout(timer.current); timer.current = setTimeout(() => setCopied(false), 2000); }
  };
  return (
    <button type="button" onClick={copy} aria-label={copied ? 'Number copied' : `Copy ${value}`} title={copied ? 'Copied' : 'Copy number'}
      className={`ml-1.5 inline-grid h-7 w-7 place-items-center rounded-md align-middle transition-colors reg-copy ${copied ? 'text-emerald-500' : 'text-ink-500'}`}>
      {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
      <span className="sr-only" aria-live="polite">{copied ? 'Copied' : ''}</span>
    </button>
  );
}

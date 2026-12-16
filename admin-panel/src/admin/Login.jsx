import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { useAuth } from '../lib/auth.jsx';
import { api } from '../lib/api.js';
import { Button, Field, Spinner, PasswordInput } from '../components/ui.jsx';
import { Mark } from '../components/brand.jsx';

const messageOf = (err) => (err?.details?.length ? err.details.map((d) => d.message).join('. ') : err?.message) || 'Something went wrong.';

/** One-time form shown while the site has no admin accounts. Whoever completes it becomes Super Admin. */
function FirstAdmin({ onCreated }) {
  const [f, setF] = useState({ name: '', email: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (f.password !== f.confirm) { setError('The two passwords don’t match.'); return; }
    setBusy(true); setError('');
    try {
      const r = await api.post('/auth/setup', { name: f.name, email: f.email, password: f.password });
      onCreated(r.email);
    } catch (err) {
      if (err.status === 403) onCreated(''); else setError(messageOf(err));
    } finally { setBusy(false); }
  };

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl bg-white p-6 shadow-2xl">
      <div>
        <h1 className="font-display text-lg font-bold text-ink">Create the first admin account</h1>
        <p className="mt-1 text-sm text-slate-500">No admin exists yet. This account becomes the Super Admin, who can add the rest of the team from inside the panel. This form only appears once.</p>
      </div>
      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <Field label="Your name"><input className="input" required autoFocus autoComplete="name" value={f.name} onChange={set('name')} /></Field>
      <Field label="Email" help="You’ll sign in with this, and password reset links go here."><input type="email" className="input" required autoComplete="username" value={f.email} onChange={set('email')} /></Field>
      <Field label="Password" help="At least 10 characters, with a letter and a number."><PasswordInput required minLength={10} autoComplete="new-password" value={f.password} onChange={set('password')} /></Field>
      <Field label="Confirm password"><PasswordInput required autoComplete="new-password" value={f.confirm} onChange={set('confirm')} /></Field>
      <Button type="submit" loading={busy} className="w-full">Create account</Button>
    </form>
  );
}

export default function Login() {
  const { user, login } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState('checking'); // checking -> setup | login
  const [created, setCreated] = useState(false);

  useEffect(() => {
    let live = true;
    api.get('/auth/setup-status')
      .then((r) => { if (live) setMode(r.needsSetup ? 'setup' : 'login'); })
      .catch(() => { if (live) setMode('login'); });
    return () => { live = false; };
  }, []);

  if (user) return <Navigate to={loc.state?.from || '/admin'} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try { await login(email, password); nav(loc.state?.from || '/admin', { replace: true }); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  const onCreated = (newEmail) => {
    setCreated(Boolean(newEmail));
    if (newEmail) setEmail(newEmail);
    setPassword('');
    setMode('login');
  };

  return (
    <div className="grid min-h-screen place-items-center bg-ink px-4 py-8">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center gap-3">
          <Mark className="h-12 w-12" size={48} />
          <div><p className="font-display text-xl font-bold text-white">AWS SBG SZABIST</p><p className="text-sm text-slate-400">{mode === 'setup' ? 'Admin setup' : 'Admin sign in'}</p></div>
        </div>
        {mode === 'checking' ? (
          <div className="grid place-items-center rounded-2xl bg-white p-10 shadow-2xl"><Spinner /></div>
        ) : mode === 'setup' ? (
          <FirstAdmin onCreated={onCreated} />
        ) : (
          <form onSubmit={submit} className="space-y-4 rounded-2xl bg-white p-6 shadow-2xl">
            {created && <p role="status" className="flex items-start gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />Your account is ready. Sign in with the email and password you just chose.</p>}
            {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            <Field label="Email"><input type="email" className="input" required autoFocus={!created} autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
            <Field label="Password"><PasswordInput required autoFocus={created} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
            <p className="-mt-2 text-right text-sm"><Link to="/admin/forgot-password" className="font-semibold text-azure">Forgot password?</Link></p>
            <Button type="submit" loading={busy} className="w-full">Sign in</Button>
            <p className="text-center text-xs text-slate-500">Access is limited to the AWS SBG core team. Ask a Super Admin for an account.</p>
          </form>
        )}
      </div>
    </div>
  );
}

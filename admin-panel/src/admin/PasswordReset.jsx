import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { Button, Field, PasswordInput } from '../components/ui.jsx';
import { Mark } from '../components/brand.jsx';

function Shell({ title, children }) {
  return (
    <div className="grid min-h-screen place-items-center bg-ink px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center gap-3">
          <Mark className="h-12 w-12" size={48} />
          <div><p className="font-display text-xl font-bold text-white">AWS SBG SZABIST</p><p className="text-sm text-slate-400">{title}</p></div>
        </div>
        <div className="space-y-4 rounded-2xl bg-white p-6 shadow-2xl">{children}</div>
      </div>
    </div>
  );
}

const Alert = ({ tone, children }) => (
  <p role={tone === 'red' ? 'alert' : 'status'} className={`rounded-lg px-3 py-2 text-sm ${tone === 'red' ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-800'}`}>{children}</p>
);

/** /admin/forgot-password: asks for the admin email and sends a reset link */
export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    try { const r = await api.post('/auth/forgot-password', { email }); setDone(r.message); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return (
    <Shell title="Forgot password">
      {done ? (
        <><Alert>{done}</Alert><p className="text-sm text-slate-600">Check your inbox and spam folder. No email? Ask a Super Admin to reset your password from Admin users.</p></>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {error && <Alert tone="red">{error}</Alert>}
          <p className="text-sm text-slate-600">Enter your admin email and we'll send you a link to choose a new password.</p>
          <Field label="Email"><input type="email" className="input" required autoFocus autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <Button type="submit" loading={busy} className="w-full">Send reset link</Button>
        </form>
      )}
      <p className="text-center text-sm"><Link to="/admin/login" className="font-semibold text-azure">Back to sign in</Link></p>
    </Shell>
  );
}

/** /admin/reset-password?email=…&token=…: the link from the email */
export function ResetPassword() {
  const [params] = useSearchParams();
  const email = params.get('email') || '';
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault(); setError('');
    if (password !== confirm) { setError('The two passwords don’t match.'); return; }
    setBusy(true);
    try { const r = await api.post('/auth/reset-password', { email, token, password }); setDone(r.message); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  if (!email || !token) {
    return <Shell title="Reset password"><Alert tone="red">This reset link is incomplete. Open the link from your email again, or ask for a new one.</Alert><p className="text-center text-sm"><Link to="/admin/forgot-password" className="font-semibold text-azure">Ask for a new link</Link></p></Shell>;
  }
  return (
    <Shell title="Choose a new password">
      {done ? (
        <><Alert>{done}</Alert><Link to="/admin/login" className="btn btn-primary w-full">Sign in</Link></>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {error && <Alert tone="red">{error}</Alert>}
          <p className="text-sm text-slate-600">For <b>{email}</b></p>
          <Field label="New password" help="At least 10 characters, with a letter and a number."><PasswordInput required minLength={10} autoFocus autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
          <Field label="Confirm new password"><PasswordInput required minLength={10} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></Field>
          <Button type="submit" loading={busy} className="w-full">Save new password</Button>
        </form>
      )}
    </Shell>
  );
}

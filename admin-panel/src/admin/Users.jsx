import { useEffect, useState } from 'react';
import { History, Lock, Pencil, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { useApi } from '../lib/hooks.js';
import { useAuth } from '../lib/auth.jsx';
import { useToast } from '../lib/toast.jsx';
import { Badge, Button, Confirm, ErrorState, Modal } from '../components/ui.jsx';
import { DataTable } from '../components/DataTable.jsx';
import { FormFields, setIn } from '../components/Form.jsx';
import { fmtDateTime, label } from '../lib/format.js';
import { PageHeader } from './AdminLayout.jsx';
import { ActivityButton, UserActivity } from './UserActivity.jsx';

const ROLES = [['super_admin', 'Super Admin — full access, manages admin accounts'], ['admin', 'Admin — everything except admin accounts and Card Studio'], ['event_manager', 'Event Manager — events & registrations'], ['content_manager', 'Content Manager — homepage, team, sponsors'], ['recruitment_manager', 'Recruitment Manager — recruitment & applications'], ['custom', 'Custom — only the permissions you tick below']].map(([value, l]) => ({ value, label: l }));
const PERMS = ['dashboard', 'events', 'registrations', 'team', 'cards', 'sponsors', 'settings', 'recruitment', 'messages', 'media'].map((v) => ({ value: v, label: v === 'cards' ? 'Card Studio' : label(v) }));

/** "Online now" if they used the panel in the last 2 minutes. */
const isOnline = (u) => { const seen = u.lastActiveAt || u.lastLoginAt; return !!seen && Date.now() - new Date(seen) < 2 * 60000; };
const Online = ({ className = '' }) => <span className={`inline-flex items-center gap-1.5 font-semibold text-emerald-600 ${className}`}><span className="h-2 w-2 rounded-full bg-emerald-500" />Online now</span>;

/** "12 min ago", "11 h 3 min ago", "2 days ago": exact to the minute, never rounded up or down by an hour. */
const ago = (d) => {
  const mins = Math.max(0, Math.floor((Date.now() - new Date(d)) / 60000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const h = Math.floor(mins / 60); const m = mins % 60;
  if (h < 24) return m ? `${h} h ${m} min ago` : `${h} h ago`;
  const days = Math.floor(h / 24);
  return days === 1 ? '1 day ago' : `${days} days ago`;
};

/** The last password sign-in: how long ago, then the exact date and time. If they kept using the panel after
    signing in, that shows as a separate, clearly labelled line, so the two times are never mixed up. */
function LastSeen({ u }) {
  if (!u.lastLoginAt) return <span className="text-slate-500">Never signed in</span>;
  const used = u.lastActiveAt && new Date(u.lastActiveAt) - new Date(u.lastLoginAt) > 5 * 60000 ? u.lastActiveAt : null;
  return (
    <div>
      {isOnline(u) && <p className="max-sm:hidden"><Online /></p>}
      <p>{ago(u.lastLoginAt)}</p>
      <p className="text-xs text-slate-500">{fmtDateTime(u.lastLoginAt)}</p>
      {used && !isOnline(u) && <p className="text-xs text-slate-500">Last used the panel {ago(used)}</p>}
    </div>
  );
}

const permName = (p) => PERMS.find((x) => x.value === p)?.label || label(p);
const list = (ps) => ps.map(permName).join(', ');

/** Access changes, newest first: who gave or removed which extra permissions, and role changes. Super Admins only. */
function AccessLogs({ open, onClose }) {
  const [limit, setLimit] = useState(30);
  const { data, loading, error, reload } = useApi(open ? '/admin/users/logs' : null, { limit }, { skip: !open });
  return (
    <Modal open={open} onClose={onClose} wide title="Access logs" footer={<Button variant="secondary" onClick={onClose}>Close</Button>}>
      <p className="mb-4 text-sm text-slate-500">Every time someone gives or removes extra permissions, or changes an admin's role. Newest first.</p>
      {error ? <ErrorState error={error} onRetry={reload} /> : loading && !data ? <p className="py-6 text-center text-sm text-slate-500">Loading…</p>
        : !data?.items?.length ? <p className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">No access changes yet. They're recorded from now on.</p> : (
          <ul className="divide-y divide-slate-100">
            {data.items.map((l) => (
              <li key={l._id} className="py-3 text-sm">
                <p className="break-words">
                  <b>{l.by?.name || 'Someone'}</b>{' '}
                  {l.action === 'created' ? <>created <b>{l.target?.name}</b>'s account as {label(l.role?.to)}{l.added?.length ? <>, with extra permissions: <span className="font-semibold text-emerald-700">{list(l.added)}</span></> : ''}</>
                    : <>changed <b>{l.target?.name}</b>'s access</>}
                </p>
                {l.action === 'updated' && (
                  <ul className="mt-1 space-y-0.5 text-xs">
                    {l.added?.length > 0 && <li><span className="font-semibold text-emerald-700">Gave:</span> {list(l.added)}</li>}
                    {l.removed?.length > 0 && <li><span className="font-semibold text-red-700">Removed:</span> {list(l.removed)}</li>}
                    {l.role?.from && <li><span className="font-semibold text-slate-700">Role:</span> {label(l.role.from)} → {label(l.role.to)}</li>}
                  </ul>
                )}
                <p className="mt-1 text-xs text-slate-400">{fmtDateTime(l.at)} · {l.target?.email}</p>
              </li>
            ))}
          </ul>
        )}
      {data?.total > data?.items?.length && <div className="mt-3 text-center"><Button variant="ghost" size="sm" onClick={() => setLimit((n) => n + 50)}>Show more</Button></div>}
    </Modal>
  );
}

export default function Users() {
  const { user: me, logout } = useAuth();
  const superMe = me.role === 'super_admin'; // Admins get a reduced page: see the list, add accounts below Super Admin
  const toast = useToast();
  const { data, loading, error, reload, updateData } = useApi('/admin/users');
  const [activity, setActivity] = useState({}); // { adminId: { week, lastAt } } for the Activity buttons
  const [viewing, setViewing] = useState(null); // the admin whose activity is open
  // Keep "Last signed in" and "Online now" current: refresh quietly every 30 s, and straight away when the tab is opened again
  useEffect(() => {
    let alive = true;
    const loadActivity = () => api.get('/admin/users/activity/summary').then((d) => { if (alive) setActivity(d.items || {}); }).catch(() => {});
    const refresh = () => {
      api.get('/admin/users').then((d) => { if (alive) updateData(() => d); }).catch(() => {});
      loadActivity();
    };
    if (!superMe) return () => { alive = false; }; // activity and live status are Super Admin only
    loadActivity();
    const t = setInterval(refresh, 30000);
    const onShow = () => { if (document.visibilityState === 'visible') refresh(); };
    document.addEventListener('visibilitychange', onShow);
    return () => { alive = false; clearInterval(t); document.removeEventListener('visibilitychange', onShow); };
  }, [updateData, superMe]);
  const [edit, setEdit] = useState(null); const [busy, setBusy] = useState(false); const [del, setDel] = useState(null); const [stepDown, setStepDown] = useState(false);
  const [logs, setLogs] = useState(false);

  const save = async (confirmed = false) => {
    const selfRoleChange = edit._id === me.id && edit.role !== me.role;
    if (selfRoleChange && !confirmed) { setStepDown(true); return; }
    setBusy(true);
    try {
      if (edit._id === me.id) {
        const { name, email, active, role } = edit;
        await api.put(`/admin/users/${edit._id}`, { name, email, active, role });
        if (!active || selfRoleChange) {
          toast.success(!active ? 'Your account was deactivated' : `You are now ${label(role)}. Sign in again to continue.`);
          setEdit(null); setStepDown(false); await logout(); return;
        }
      } else if (edit._id) { const { name, email, role, permissions, active } = edit; await api.put(`/admin/users/${edit._id}`, { name, email, role, permissions, active }); }
      else await api.post('/admin/users', { name: edit.name, email: edit.email, password: edit.password, role: edit.role, permissions: edit.permissions });
      toast.success('Admin account saved'); setEdit(null); reload();
    } catch (e) { toast.error(e); } finally { setBusy(false); }
  };
  const doDelete = async () => {
    setBusy(true);
    try { await api.del(`/admin/users/${del._id}`); toast.success(`${del.name}'s account was deleted`); setDel(null); reload(); }
    catch (e) { toast.error(e); } finally { setBusy(false); }
  };

  const isNew = edit && !edit._id;
  const isSelf = edit && edit._id === me.id;
  // Other Super Admins are locked: only the account's owner can change it.
  const locked = (u) => u.role === 'super_admin' && u.id !== me.id;
  const cols = [
    { key: 'name', label: 'Admin', render: (u) => (
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold">{u.name}{u.id === me.id && <span className="ml-2 text-xs text-slate-400">(you)</span>}</p>
          <p className="truncate text-xs text-slate-500 sm:overflow-visible sm:text-clip" title={u.email}>{u.email}</p>
        </div>
        {isOnline(u) && <Online className="shrink-0 text-sm sm:hidden" />}
      </div>) },
    { key: 'role', label: 'Role', render: (u) => (
      <Badge tone={u.role === 'super_admin' ? 'purple' : 'blue'}>
        <span className="whitespace-nowrap">{label(u.role)}</span>
      </Badge>
    ) },
    { key: 'active', label: 'Status', render: (u) => <Badge status={u.active ? 'active' : 'inactive'}>{u.active ? 'Active' : 'Deactivated'}</Badge> },
    { key: 'last', label: 'Last signed in', render: (u) => <LastSeen u={u} /> },
    { key: 'activity', label: 'Recent changes', render: (u) => <ActivityButton stats={activity[u.id]} onClick={() => setViewing(u)} /> },
  ].filter((c) => superMe || c.key !== 'activity');
  if (superMe) cols.push(
    { key: 'a', label: '', className: 'w-36 text-right', render: (u) => (
      <div className="flex justify-end gap-1">
        {locked(u) ? <span className="inline-flex items-center gap-1 px-2 text-xs text-slate-400" title="Only this Super Admin can change their own account"><Lock className="h-3.5 w-3.5" />Locked</span> : <>
          <Button variant="ghost" size="sm" aria-label="Edit admin" onClick={() => setEdit({ ...u, _id: u.id })}><Pencil className="h-4 w-4" /></Button>
          {u.id !== me.id && <Button variant="ghost" size="sm" aria-label="Delete admin" className="text-red-600" onClick={() => setDel({ ...u, _id: u.id })}><Trash2 className="h-4 w-4" /></Button>}
        </>}
      </div>) },
  );
  // What an Admin may hand out: roles below Super Admin, and only permissions they have themselves
  const roleOptions = superMe ? ROLES : ROLES.filter((r) => r.value !== 'super_admin');
  const permOptions = superMe ? PERMS : PERMS.filter((p) => (me.effectivePermissions || []).includes(p.value));

  return (
    <>
      <PageHeader title="Admin users" subtitle={superMe ? 'Only Super Admins and Admins can see this page. There is no public sign-up.' : 'Add accounts for the team. Only a Super Admin can change or remove an account, or create a Super Admin.'}
        actions={<>
          {superMe && <Button variant="secondary" onClick={() => setLogs(true)}><History className="h-4 w-4" />Logs</Button>}
          <Button onClick={() => setEdit({ name: '', email: '', password: '', role: 'content_manager', permissions: [], active: true })}><Plus className="h-4 w-4" />Add admin</Button>
        </>} />
      {superMe && <AccessLogs open={logs} onClose={() => setLogs(false)} />}
      {superMe && <UserActivity user={viewing} onClose={() => setViewing(null)} />}
      {error ? <div className="card"><ErrorState error={error} onRetry={reload} /></div> : <DataTable columns={cols} rows={data?.items?.map((u) => ({ ...u, _id: u.id }))} loading={loading} />}

      <Modal open={!!edit} onClose={() => setEdit(null)} wide title={isNew ? 'Add admin account' : isSelf ? 'Your account' : 'Edit admin account'}
        footer={<><Button variant="secondary" onClick={() => setEdit(null)}>Cancel</Button><Button loading={busy} onClick={() => save()}><ShieldCheck className="h-4 w-4" />Save account</Button></>}>
        {edit && <FormFields value={edit} onChange={(n, v) => setEdit((c) => setIn(c, n, v))} fields={[
          { name: 'name', label: 'Full name' }, { name: 'email', label: 'Email', type: 'email' },
          ...(isNew ? [{ name: 'password', label: 'Temporary password', type: 'password', help: 'At least 10 characters with a letter and a number.', span: 2 }] : []),
          { name: 'role', label: 'Role', type: 'select', options: isSelf ? ROLES.filter((r) => r.value !== 'custom') : roleOptions, span: 2,
            help: isSelf ? 'Changing your own role signs you out. Below Super Admin you lose this page, and only another Super Admin can give it back.' : undefined },
          ...(isSelf ? [] : [{ name: 'permissions', label: edit?.role === 'custom' ? 'Permissions (tick everything this person can open)' : 'Extra permissions (on top of the role)', type: 'multiselect', options: permOptions,
            help: edit?.role === 'super_admin' || !superMe ? undefined : 'Card Studio is only given by ticking it here.' }]),
          ...(!isNew ? [{ name: 'active', label: 'Account', type: 'checkbox', checkLabel: 'Active (can sign in)',
            help: isSelf ? 'Unticking this deactivates your own account and signs you out. Another Super Admin must stay active.' : undefined }] : []),
        ]} />}
      </Modal>
      <Confirm open={stepDown} onClose={() => setStepDown(false)} loading={busy} onConfirm={() => save(true)} confirmLabel="Change my role"
        title={`Change your role to ${label(edit?.role || '')}?`}
        message="You will be signed out straight away. If you leave Super Admin you can no longer open Admin users, and only another Super Admin can make you Super Admin again. This is refused if you are the last active Super Admin." />
      <Confirm open={!!del} onClose={() => setDel(null)} loading={busy} onConfirm={doDelete} confirmLabel="Delete account"
        title={`Delete ${del?.name}'s account?`}
        message={`${del?.email} will be signed out right away and can never sign in with this account again. This can't be undone. If they might come back, deactivate the account instead (pencil icon).`} />
    </>
  );
}

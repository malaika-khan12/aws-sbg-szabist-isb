import { useState } from 'react';
import { Briefcase, Download, Search } from 'lucide-react';
import { api } from '../lib/api.js';
import { useApi, useDebounced } from '../lib/hooks.js';
import { useToast } from '../lib/toast.jsx';
import { Badge, Button, Empty, ErrorState, Field, Modal, Pagination, Skeleton, Select } from '../components/ui.jsx';
import { DataTable } from '../components/DataTable.jsx';
import CrudPage from '../components/CrudPage.jsx';
import { fromLocalInput, fmtDateTime, label, toLocalInput } from '../lib/format.js';
import { PageHeader } from './AdminLayout.jsx';

const STATUSES = ['submitted', 'under_review', 'shortlisted', 'interview', 'accepted', 'rejected'];

export function RecruitmentStatus() {
  const toast = useToast();
  const { data, loading, error, reload } = useApi('/admin/recruitment/status');
  const [edit, setEdit] = useState(null);
  const [busy, setBusy] = useState(false);
  const v = edit || data;
  if (error) return <div className="card"><ErrorState error={error} onRetry={reload} /></div>;
  if (loading && !data) return <Skeleton className="h-48 w-full" />;

  const save = async (patch) => {
    setBusy(true);
    try { await api.patch('/admin/recruitment/status', patch); toast.success(patch.open === true ? 'Recruitment opened' : patch.open === false ? 'Recruitment closed' : 'Recruitment settings saved'); setEdit(null); reload(); }
    catch (e) { toast.error(e); } finally { setBusy(false); }
  };
  const counts = data?.applications || {};

  return (
    <div className="card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-display text-lg font-bold">Recruitment is {data?.effectiveOpen ? 'open' : 'closed'}</p>
          <p className="text-sm text-slate-500">{data?.effectiveOpen ? 'The Apply button and form are live on the website.' : data?.open ? 'The deadline has passed, so the form is closed.' : 'The form is hidden and the Team page shows a closed message.'}</p>
        </div>
        <Button variant={data?.open ? 'secondary' : 'primary'} loading={busy} onClick={() => save({ open: !data?.open })}>{data?.open ? 'Close recruitment' : 'Open recruitment'}</Button>
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Field label="Application deadline"><input type="datetime-local" className="input" value={toLocalInput(v?.deadline)} onChange={(e) => setEdit({ ...v, deadline: fromLocalInput(e.target.value) })} /></Field>
        <Field label="Announcement" className="sm:col-span-2"><textarea rows={3} className="input" value={v?.announcement || ''} onChange={(e) => setEdit({ ...v, announcement: e.target.value })} placeholder="Shown on the Team and Apply pages." /></Field>
      </div>
      <div className="mt-4 flex justify-end"><Button loading={busy} disabled={!edit} onClick={() => save({ deadline: edit.deadline || null, announcement: edit.announcement || '' })}>Save deadline &amp; announcement</Button></div>
      <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
        {STATUSES.map((s) => <span key={s} className="rounded-lg bg-slate-50 px-3 py-1.5 text-sm"><b>{counts[s] || 0}</b> <span className="text-slate-500">{label(s).toLowerCase()}</span></span>)}
      </div>
    </div>
  );
}

function Applications() {
  const toast = useToast();
  const [q, setQ] = useState(''); const [status, setStatus] = useState(''); const [position, setPosition] = useState(''); const [page, setPage] = useState(1);
  const dq = useDebounced(q);
  const positions = useApi('/admin/recruitment/positions', { limit: 100 });
  const params = { q: dq, status, position };
  const { data, loading, error, reload } = useApi('/admin/recruitment/applications', { ...params, page, limit: 15 });
  const [sel, setSel] = useState(null); const [notes, setNotes] = useState(''); const [busy, setBusy] = useState(false);
  const open = (a) => { setSel(a); setNotes(a.notes || ''); };
  const patch = async (body) => {
    setBusy(true);
    try { const a = await api.patch(`/admin/recruitment/applications/${sel._id}`, body); toast.success('Application updated'); setSel({ ...sel, ...a, position: sel.position }); reload(); }
    catch (e) { toast.error(e); } finally { setBusy(false); }
  };
  const cols = [
    { key: 'name', label: 'Applicant', render: (a) => <div><p className="font-semibold">{a.name}</p><p className="text-xs text-slate-500">{a.email}</p></div> },
    { key: 'position', label: 'Position', render: (a) => a.position?.title || '—' },
    { key: 'dept', label: 'Department', render: (a) => `${a.department || '—'}${a.semester ? ` · Sem ${a.semester}` : ''}` },
    { key: 'status', label: 'Status', render: (a) => <Badge status={a.status}>{label(a.status)}</Badge> },
    { key: 'createdAt', label: 'Applied', render: (a) => fmtDateTime(a.createdAt) },
  ];
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-[12rem] flex-1 max-sm:basis-full"><Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" /><input className="input pl-9" placeholder="Name, email or university ID" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Search applicants" /></div>
        <Select className="input w-auto" value={position} onChange={(e) => { setPosition(e.target.value); setPage(1); }} aria-label="Position"><option value="">All positions</option>{(positions.data?.items || []).map((p) => <option key={p._id} value={p._id}>{p.title}</option>)}</Select>
        <Select className="input w-auto" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Status"><option value="">All statuses</option>{STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</Select>
        <Button variant="secondary" onClick={() => api.download('/admin/recruitment/applications/export', params, 'applications.csv').catch(toast.error)}><Download className="h-4 w-4" />Export CSV</Button>
      </div>
      {error ? <div className="card"><ErrorState error={error} onRetry={reload} /></div> : <>
        <DataTable columns={cols} rows={data?.items} loading={loading} onRowClick={open} empty={<Empty icon={Briefcase} title="No applications yet" text="Applications appear here once recruitment is open and people apply." />} />
        <Pagination page={data?.page} pages={data?.pages} total={data?.total} onChange={setPage} />
      </>}
      <Modal open={!!sel} onClose={() => setSel(null)} wide title={sel?.name || 'Application'}
        footer={<><Button variant="secondary" onClick={() => setSel(null)}>Close</Button><Button loading={busy} onClick={() => patch({ notes })}>Save notes</Button></>}>
        {sel && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-end gap-3">
              <Field label="Status"><Select className="input" value={sel.status} onChange={(e) => patch({ status: e.target.value })}>{STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</Select></Field>
              <p className="pb-2 text-slate-500">for <b className="text-ink">{sel.position?.title}</b></p>
            </div>
            <dl className="grid gap-3 sm:grid-cols-2">
              {[['Email', sel.email], ['Phone', sel.phone], ['University ID', sel.universityId], ['Department', sel.department], ['Semester', sel.semester], ['Applied', fmtDateTime(sel.createdAt)]].map(([k, v]) => v ? <div key={k}><dt className="text-xs font-semibold text-slate-500">{k}</dt><dd>{v}</dd></div> : null)}
            </dl>
            {[['LinkedIn', sel.linkedin], ['GitHub', sel.github], ['Portfolio', sel.portfolioUrl]].filter(([, v]) => v).map(([k, v]) => <p key={k}><b>{k}:</b> <a className="text-azure" href={v} target="_blank" rel="noreferrer">{v}</a></p>)}
            {sel.whyJoin && <div><p className="text-xs font-semibold text-slate-500">Why they want to join</p><p className="whitespace-pre-line">{sel.whyJoin}</p></div>}
            {sel.experience && <div><p className="text-xs font-semibold text-slate-500">Experience</p><p className="whitespace-pre-line">{sel.experience}</p></div>}
            <Field label="Internal notes (never shown to applicants)"><textarea rows={3} className="input" value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
            {sel.history?.length > 0 && <div><p className="text-xs font-semibold text-slate-500">History</p>{sel.history.map((h, i) => <p key={i} className="text-xs text-slate-500">{label(h.status)} — {h.by} · {fmtDateTime(h.at)}</p>)}</div>}
          </div>
        )}
      </Modal>
    </div>
  );
}

export default function Recruitment() {
  const [tab, setTab] = useState('overview');
  return (
    <>
      <PageHeader title="Recruitment" subtitle="Open or close applications, manage positions and review applicants." />
      <div className="mb-5 flex gap-1 border-b border-slate-200" role="tablist">
        {[['overview', 'Status & positions'], ['applications', 'Applications']].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`border-b-2 px-4 py-2.5 text-sm font-semibold ${tab === k ? 'border-azure text-azure' : 'border-transparent text-slate-500 hover:text-ink'}`}>{l}</button>
        ))}
      </div>
      {tab === 'overview' ? (
        <div className="space-y-6">
          <RecruitmentStatus />
          <div>
            <h2 className="mb-3 font-display text-lg font-bold">Available positions</h2>
            <CrudPage embedded endpoint="/admin/recruitment/positions" noun="Position" searchPlaceholder="Search positions…"
              defaults={{ title: '', department: '', description: '', requirements: '', openings: 0, active: true, order: 0 }}
              columns={[
                { key: 'title', label: 'Position', render: (p) => <div><p className="font-semibold">{p.title}</p><p className="text-xs text-slate-500">{p.department}</p></div> },
                { key: 'openings', label: 'Openings', render: (p) => p.openings || '—' },
                { key: 'active', label: 'Status', render: (p) => <Badge status={p.active ? 'active' : 'inactive'}>{p.active ? 'Accepting' : 'Hidden'}</Badge> },
              ]}
              fields={[
                { name: 'title', label: 'Position title', required: true }, { name: 'department', label: 'Department / wing' },
                { name: 'openings', label: 'Openings', type: 'number', min: 0 }, { name: 'order', label: 'Display order', type: 'number' },
                { name: 'active', label: 'Visibility', type: 'checkbox', checkLabel: 'Accepting applications for this position' },
                { name: 'description', label: 'Description', type: 'textarea', rows: 4 }, { name: 'requirements', label: 'Requirements', type: 'textarea', rows: 3 },
              ]} />
          </div>
        </div>
      ) : <Applications />}
    </>
  );
}

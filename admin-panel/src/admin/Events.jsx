import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarDays, Eye, EyeOff, Pencil, Plus, Search, Trash2, Users } from 'lucide-react';
import { api } from '../lib/api.js';
import { useApi, useDebounced } from '../lib/hooks.js';
import { useToast } from '../lib/toast.jsx';
import { Badge, Button, Confirm, Empty, ErrorState, Pagination, Select } from '../components/ui.jsx';
import { DataTable } from '../components/DataTable.jsx';
import { fmtDate, img, label } from '../lib/format.js';
import { PageHeader } from './AdminLayout.jsx';

export default function Events() {
  const toast = useToast();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  // The Dashboard's Upcoming / Past cards open the list already filtered (?phase=upcoming or ?phase=completed)
  const [phase, setPhase] = useState(() => (['upcoming', 'completed'].includes(sp.get('phase')) ? sp.get('phase') : ''));
  const [q, setQ] = useState(''); const [status, setStatus] = useState(''); const [page, setPage] = useState(1);
  const dq = useDebounced(q);
  const { data, loading, error, reload } = useApi('/admin/events', { q: dq, status, phase, page, limit: 15 });
  const [del, setDel] = useState(null); const [force, setForce] = useState(false); const [busy, setBusy] = useState(false);

  const toggle = async (e) => {
    try { await api.patch(`/admin/events/${e._id}/${e.status === 'published' ? 'unpublish' : 'publish'}`); toast.success(e.status === 'published' ? 'Event unpublished' : 'Event published'); reload(); }
    catch (err) { toast.error(err); }
  };
  const remove = async () => {
    setBusy(true);
    try { await api.del(`/admin/events/${del._id}`, force ? { force: 'true' } : undefined); toast.success('Event deleted'); setDel(null); setForce(false); reload(); }
    catch (err) {
      if (err.status === 409) setForce(true); // has registrations → ask for explicit confirmation
      else { toast.error(err); setDel(null); }
    } finally { setBusy(false); }
  };

  const cols = [
    { key: 'title', label: 'Event', render: (e) => (
      <div className="flex items-center gap-3">
        <div className="h-11 w-11 shrink-0 overflow-hidden rounded-md bg-slate-100">{e.poster?.url && <img src={img(e.poster.url, 120)} alt="" className="h-full w-full object-cover" />}</div>
        <div className="min-w-0"><p className="truncate font-semibold">{e.title}</p><p className="truncate text-xs text-slate-500">{label(e.category)} · {e.venue || 'No venue'}</p></div>
      </div>) },
    { key: 'date', label: 'Date', render: (e) => fmtDate(e.date) },
    { key: 'status', label: 'Visibility', render: (e) => <div className="flex gap-1"><Badge status={e.status}>{e.status}</Badge><Badge status={e.phase}>{e.phase}</Badge></div> },
    { key: 'reg', label: 'Registration', render: (e) => (
      <div><Badge status={e.registrationStatus}>{e.registrationStatus}</Badge>
        <p className="mt-0.5 text-xs text-slate-500">{e.counts?.confirmed || 0}{e.registration?.maxParticipants ? ` / ${e.registration.maxParticipants}` : ''} registered{e.counts?.waitlisted ? ` · ${e.counts.waitlisted} waitlisted` : ''}</p></div>) },
    { key: 'actions', label: '', className: 'w-44 text-right', render: (e) => (
      <div className="flex justify-end gap-1">
        <Button variant="ghost" size="sm" onClick={() => toggle(e)} aria-label={e.status === 'published' ? 'Unpublish' : 'Publish'} title={e.status === 'published' ? 'Unpublish' : 'Publish'}>{e.status === 'published' ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</Button>
        <Link to={`/admin/registrations?event=${e._id}`} className="btn btn-ghost btn-sm" aria-label="Registrations" title="Registrations"><Users className="h-4 w-4" /></Link>
        <Link to={`/admin/events/${e._id}`} className="btn btn-ghost btn-sm" aria-label="Edit" title="Edit"><Pencil className="h-4 w-4" /></Link>
        <Button variant="ghost" size="sm" aria-label="Delete" onClick={() => setDel(e)}><Trash2 className="h-4 w-4 text-red-500" /></Button>
      </div>) },
  ];

  return (
    <>
      <PageHeader title="Events" subtitle="Create, publish and manage registration." actions={<Button onClick={() => nav('/admin/events/new')}><Plus className="h-4 w-4" />Add event</Button>} />
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-[12rem] flex-1 max-sm:basis-full"><Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" /><input className="input pl-9" placeholder="Search events…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Search events" /></div>
        <Select className="input w-auto" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Filter by visibility"><option value="">All visibility</option><option value="published">Published</option><option value="draft">Draft</option></Select>
        <Select className="input w-auto" value={phase} onChange={(e) => { setPhase(e.target.value); setPage(1); }} aria-label="Filter by phase"><option value="">Upcoming &amp; completed</option><option value="upcoming">Upcoming</option><option value="completed">Completed</option></Select>
      </div>
      {error ? <div className="card"><ErrorState error={error} onRetry={reload} /></div> : (
        <div className="space-y-3">
          <DataTable columns={cols} rows={data?.items} loading={loading} empty={<Empty icon={CalendarDays} title="No events found" text="Create an event, add a poster, then publish it to show it on the website." action={<Button onClick={() => nav('/admin/events/new')}><Plus className="h-4 w-4" />Add event</Button>} />} />
          <Pagination page={data?.page} pages={data?.pages} total={data?.total} onChange={setPage} />
        </div>
      )}
      <Confirm open={!!del} title={force ? 'Delete event and its registrations?' : 'Delete event?'} loading={busy}
        message={force ? `“${del?.title}” has registrations. Export them first — deleting removes the event and every registration permanently.` : `“${del?.title}” will be removed permanently.`}
        confirmLabel={force ? 'Delete everything' : 'Delete'} onConfirm={remove} onClose={() => { setDel(null); setForce(false); }} />
    </>
  );
}

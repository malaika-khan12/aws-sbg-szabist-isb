import { useState } from 'react';
import { Mail, Reply, Search, Trash2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { useApi, useDebounced } from '../lib/hooks.js';
import { useToast } from '../lib/toast.jsx';
import { Badge, Button, Confirm, Empty, ErrorState, Modal, Pagination, Select } from '../components/ui.jsx';
import { DataTable } from '../components/DataTable.jsx';
import { fmtDateTime, label } from '../lib/format.js';
import { PageHeader } from './AdminLayout.jsx';

const TYPES = ['contact', 'sponsor', 'speaker', 'judge', 'partner'];

export default function Messages() {
  const toast = useToast();
  const [q, setQ] = useState(''); const [type, setType] = useState(''); const [status, setStatus] = useState(''); const [page, setPage] = useState(1);
  const dq = useDebounced(q);
  const { data, loading, error, reload } = useApi('/admin/messages', { q: dq, type, status, page, limit: 15 });
  const counts = useApi('/admin/messages/counts');
  const [sel, setSel] = useState(null); const [del, setDel] = useState(null); const [busy, setBusy] = useState(false);

  const mark = async (m, s) => {
    try { await api.patch(`/admin/messages/${m._id}`, { status: s }); reload(); counts.reload(); window.dispatchEvent(new Event('mlsa:messages-changed')); return true; } catch (e) { toast.error(e); return false; }
  };
  const open = async (m) => { setSel(m); if (m.status === 'unread') { if (await mark(m, 'read')) setSel({ ...m, status: 'read' }); } };
  const remove = async () => {
    setBusy(true);
    try { await api.del(`/admin/messages/${del._id}`); toast.success('Message deleted'); setDel(null); setSel(null); reload(); counts.reload(); window.dispatchEvent(new Event('mlsa:messages-changed')); } catch (e) { toast.error(e); } finally { setBusy(false); }
  };

  const cols = [
    { key: 'name', label: 'From', render: (m) => <div className={m.status === 'unread' ? 'font-bold' : ''}><p>{m.name}</p><p className="text-xs font-normal text-slate-500">{m.email}</p></div> },
    { key: 'type', label: 'Type', render: (m) => <Badge tone="slate">{label(m.type)}</Badge> },
    { key: 'subject', label: 'Message', render: (m) => <p className={`max-w-xs truncate ${m.status === 'unread' ? 'font-semibold' : ''}`}>{m.subject || m.message}</p> },
    { key: 'status', label: 'Status', render: (m) => <Badge status={m.status}>{m.status}</Badge> },
    { key: 'createdAt', label: 'Received', render: (m) => fmtDateTime(m.createdAt) },
  ];

  return (
    <>
      <PageHeader title="Messages" subtitle={counts.data ? `${counts.data.unread} unread of ${counts.data.total}` : 'Contact and inquiry inbox'} />
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-[12rem] flex-1 max-sm:basis-full"><Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" /><input className="input pl-9" placeholder="Search messages…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Search" /></div>
        <Select className="input w-auto" value={type} onChange={(e) => { setType(e.target.value); setPage(1); }} aria-label="Type"><option value="">All types</option>{TYPES.map((t) => <option key={t} value={t}>{label(t)}{t !== 'contact' ? ' inquiries' : ''}</option>)}</Select>
        <Select className="input w-auto" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Status"><option value="">All statuses</option><option value="unread">Unread</option><option value="read">Read</option><option value="replied">Replied</option></Select>
      </div>
      {error ? <div className="card"><ErrorState error={error} onRetry={reload} /></div> : (
        <div className="space-y-3">
          <DataTable columns={cols} rows={data?.items} loading={loading} onRowClick={open} empty={<Empty icon={Mail} title="No messages" text="Contact form and sponsor, speaker, judge and partner inquiries land here." />} />
          <Pagination page={data?.page} pages={data?.pages} total={data?.total} onChange={setPage} />
        </div>
      )}
      <Modal open={!!sel} onClose={() => setSel(null)} wide title={sel?.subject || `${label(sel?.type)} message`}
        footer={sel && <>
          <Button variant="danger" onClick={() => setDel(sel)}><Trash2 className="h-4 w-4" />Delete</Button>
          <Button variant="secondary" onClick={async () => { if (await mark(sel, sel.status === 'unread' ? 'read' : 'unread')) setSel({ ...sel, status: sel.status === 'unread' ? 'read' : 'unread' }); }}>Mark as {sel.status === 'unread' ? 'read' : 'unread'}</Button>
          <a className="btn btn-primary" href={`mailto:${sel.email}?subject=${encodeURIComponent(`Re: ${sel.subject || 'Your message to AWS SBG'}`)}`} onClick={() => mark(sel, 'replied').then((ok) => ok && setSel({ ...sel, status: 'replied' }))}><Reply className="h-4 w-4" />Reply by email</a>
        </>}>
        {sel && (
          <div className="space-y-3 text-sm">
            <div className="flex flex-wrap items-center gap-2"><Badge tone="slate">{label(sel.type)}</Badge><Badge status={sel.status}>{sel.status}</Badge><span className="text-xs text-slate-500">{fmtDateTime(sel.createdAt)}</span></div>
            <p><b>{sel.name}</b> &lt;<a className="text-azure" href={`mailto:${sel.email}`}>{sel.email}</a>&gt;{sel.organization ? ` · ${sel.organization}` : ''}</p>
            <p className="whitespace-pre-line rounded-lg bg-slate-50 p-4 leading-relaxed">{sel.message}</p>
          </div>
        )}
      </Modal>
      <Confirm open={!!del} title="Delete message?" message="Use this for spam. The message is removed permanently." loading={busy} onConfirm={remove} onClose={() => setDel(null)} />
    </>
  );
}

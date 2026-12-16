import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BadgeCheck, ClipboardList, Download, ExternalLink, Pause, Pencil, Play, UserPlus, ReceiptText, Search, Sheet, Trash2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { useApi, useDebounced } from '../lib/hooks.js';
import { useToast } from '../lib/toast.jsx';
import { Button, Confirm, Empty, ErrorState, Modal, Pagination, Select } from '../components/ui.jsx';
import { DataTable } from '../components/DataTable.jsx';
import { fmtDateTime } from '../lib/format.js';
import { PageHeader } from './AdminLayout.jsx';
import { FormFields } from '../components/Form.jsx';

// Fields an admin can correct, with the same choices as the sign-up form
const YES_NO = [{ value: '', label: '—' }, 'Yes', 'No'];
const EDIT_FIELDS = [
  { name: 'name', label: 'Name' },
  { name: 'email', label: 'Email', type: 'email', help: 'A personal email. Not @szabist-isb.pk.' },
  { name: 'universityId', label: 'Registration number' },
  { name: 'phone', label: 'Phone' },
  { name: 'department', label: 'Department', type: 'select', options: [{ value: '', label: '—' }, { value: 'CS', label: 'Computer Science (CS)' }, { value: 'SE', label: 'Software Engineering (SE)' }, { value: 'AI', label: 'Artificial Intelligence (AI)' }, 'Other'] },
  { name: 'semester', label: 'Semester/Year' },
  { name: 'skillLevel', label: 'Skill level', type: 'select', options: [{ value: '', label: '—' }, 'Beginner', 'Intermediate', 'Advanced'] },
  { name: 'bringingLaptop', label: 'Bringing a laptop?', type: 'select', options: YES_NO },
  { name: 'szabistWifi', label: 'Laptop on SZABIST internet', type: 'select', options: YES_NO },
];
const editable = (r) => Object.fromEntries(EDIT_FIELDS.map(({ name }) => [name, name === 'department' && String(r.department || '').toUpperCase() === 'CSE' ? 'CS' : r[name] ?? '']));

const Info = ({ k, v }) => v ? <div><dt className="text-xs font-semibold text-slate-500">{k}</dt><dd className="text-sm">{v}</dd></div> : null;

/** The payment receipt a participant uploaded. Fetched with the admin's sign-in, so it never has a public address. */
function Receipt({ id }) {
  const [url, setUrl] = useState(''); const [err, setErr] = useState('');
  useEffect(() => {
    let alive = true; let made = '';
    api.blob(`/admin/registrations/${id}/receipt`).then((b) => { made = URL.createObjectURL(b); if (alive) setUrl(made); }).catch((e) => alive && setErr(e.message));
    return () => { alive = false; if (made) URL.revokeObjectURL(made); };
  }, [id]);
  if (err) return <p className="text-sm text-red-700">{err}</p>;
  if (!url) return <div className="h-64 animate-pulse rounded-lg bg-slate-100" />;
  return (
    <div className="space-y-2">
      <a href={url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
        <img src={url} alt="Payment receipt" className="mx-auto max-h-[28rem] w-auto object-contain" />
      </a>
      <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold text-azure-700 hover:underline"><ExternalLink className="h-3.5 w-3.5" />Open full size</a>
    </div>
  );
}

function PaymentCheckbox({ registration, onSaved }) {
  const toast = useToast();
  const [paid, setPaid] = useState(!!registration.paid);
  const [saving, setSaving] = useState(false);

  useEffect(() => { setPaid(!!registration.paid); }, [registration.paid]);

  const savePayment = async (nextPaid) => {
    setSaving(true);
    try {
      const updated = await api.patch(`/admin/registrations/${registration._id}/payment`, { paid: nextPaid });
      setPaid(updated.paid);
      onSaved(updated);
      if (updated.ticket?.sent) toast.success(`Ticket emailed to ${registration.name}`);
      else if (updated.ticket) toast.error(`Marked paid, but the ticket email failed: ${updated.ticket.error}`);
    } catch (error) {
      toast.error(error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <label className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center" onClick={(event) => event.stopPropagation()}>
      <input
        type="checkbox"
        className="h-5 w-5 accent-azure-600 disabled:cursor-wait disabled:opacity-50"
        aria-label={`Payment received for ${registration.name}`}
        aria-busy={saving}
        checked={paid}
        disabled={saving}
        onChange={(event) => savePayment(event.target.checked)}
      />
    </label>
  );
}

export default function Registrations() {
  const toast = useToast();
  const [sp, setSp] = useSearchParams();
  const [q, setQ] = useState(sp.get('q') || '');
  const [f, setF] = useState({ event: sp.get('event') || '', department: '', semester: '', status: '', sort: '-createdAt' });
  const [page, setPage] = useState(1);
  const dq = useDebounced(q);
  const dDept = useDebounced(f.department); const dSem = useDebounced(f.semester);
  const params = { q: dq, event: f.event, department: dDept, semester: dSem, status: f.status, sort: f.sort };
  const events = useApi('/admin/events', { limit: 100, sort: '-date' });
  const { data, loading, error, reload, updateData } = useApi('/admin/registrations', { ...params, page, limit: 20 });
  const summary = useApi('/admin/registrations/summary', { event: f.event });
  const [sel, setSel] = useState(null); const [del, setDel] = useState(null); const [busy, setBusy] = useState(false);
  const [confirmPay, setConfirmPay] = useState(false);

  const upd = (k, v) => { setF({ ...f, [k]: v }); setPage(1); if (k === 'event') { const n = new URLSearchParams(sp); v ? n.set('event', v) : n.delete('event'); setSp(n, { replace: true }); } };
  const exportCsv = async () => { try { await api.download('/admin/registrations/export', params, 'registrations.csv'); } catch (e) { toast.error(e); } };
  const refresh = () => { reload(); summary.reload(); };
  const [editing, setEditing] = useState(null); // the details being corrected, or null
  // Adding someone by hand (paid in cash): they're marked paid and, unless unticked, emailed their ticket
  const blankAdd = () => ({ ...editable({}), sendTicket: true });
  const [adding, setAdding] = useState(null);
  const saveAdd = async () => {
    setBusy(true);
    try {
      const { sendTicket: send, ...rest } = adding;
      const r = await api.post('/admin/registrations', { event: f.event, ...rest, sendTicket: !!send });
      setAdding(null); refresh();
      if (r.ticket && !r.ticket.sent) toast.error(`${r.name} was added, but the ticket email failed: ${r.ticket.error}. Open them to resend.`);
      else toast.success(r.ticket?.sent ? `${r.name} added as paid (cash). Ticket emailed.` : `${r.name} added as paid (cash)`);
    } catch (e) { toast.error(e); } finally { setBusy(false); }
  };
  const closeDetails = () => { setSel(null); setEditing(null); };
  const saveEdit = async () => {
    setBusy(true);
    try {
      const r = await api.put(`/admin/registrations/${sel._id}`, editing);
      setSel((c) => c && { ...c, ...r }); setEditing(null);
      updateData((cur) => cur && ({ ...cur, items: cur.items.map((x) => (x._id === r._id ? { ...x, ...r } : x)) }));
      toast.success(r.emailChanged && r.mail?.ticketAt ? 'Saved. The ticket went to the old email: press Resend to send it to the new one.' : 'Registration updated');
    } catch (e) { toast.error(e); } finally { setBusy(false); }
  };
  const remove = async () => {
    setBusy(true);
    try { await api.del(`/admin/registrations/${del._id}`); toast.success('Registration deleted'); setDel(null); setSel(null); refresh(); } catch (e) { toast.error(e); } finally { setBusy(false); }
  };
  // Every registered person in the chosen event marked paid (one event at a time, never across all events)
  // The dropdown lists published events that take sign-ups on this site or already have some (not drafts, not older events)
  const regEvents = (events.data?.items || []).filter((e) => e.status === 'published' && (e.registration?.enabled || (e.counts?.confirmed || 0) + (e.counts?.waitlisted || 0) > 0 || e._id === f.event));
  // Open on the latest event instead of "All events" (once; choosing "All events" afterwards sticks)
  const pickedDefault = useRef(!!sp.get('event'));
  useEffect(() => {
    if (pickedDefault.current || !events.data) return;
    pickedDefault.current = true;
    if (regEvents[0]) upd('event', regEvents[0]._id);
  }, [events.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const eventTitle = (events.data?.items || []).find((e) => e._id === f.event)?.title || 'this event';
  const unpaid = summary.data && f.event ? Math.max(0, (summary.data.registered || 0) - (summary.data.paid || 0)) : 0;
  const confirmAll = async () => {
    setBusy(true);
    try {
      const r = await api.patch('/admin/registrations/payments/confirm-all', { event: f.event });
      toast.success(`${r.updated} payment${r.updated === 1 ? '' : 's'} confirmed. Sending tickets…`); setConfirmPay(false);
      await sendPending();
    } catch (e) { toast.error(e); } finally { setBusy(false); }
  };
  // Email tickets to everyone paid in this event who hasn't had one. The server works ~20 seconds per call.
  const [sending, setSending] = useState('');
  const sendPending = async () => {
    let sent = 0; let failed = 0;
    try {
      for (let round = 0; round < 30; round += 1) {
        setSending(sent ? `Sending tickets… ${sent} sent` : 'Sending tickets…');
        const r = await api.post('/admin/registrations/tickets/send-pending', { event: f.event }); // eslint-disable-line no-await-in-loop
        sent += r.sent; failed += r.failed;
        if (!r.remaining || (!r.sent && !r.failed)) break;
      }
      if (sent || !failed) toast.success(`${sent} ticket${sent === 1 ? '' : 's'} emailed`);
      if (failed) toast.error(`${failed} ticket email${failed === 1 ? '' : 's'} failed. Open those registrations to see why and resend.`);
    } catch (e) { toast.error(e); } finally { setSending(''); refresh(); }
  };
  const sendOne = async (r) => {
    setBusy(true);
    try {
      const out = await api.post(`/admin/registrations/${r._id}/send-ticket`);
      toast.success(`Ticket emailed to ${r.name}`);
      setSel((c) => c && { ...c, mail: out.mail, ticketCode: out.ticketCode }); reload();
    } catch (e) { toast.error(e); reload(); } finally { setBusy(false); }
  };

  const setStatus = async (r, status) => {
    try { await api.patch(`/admin/registrations/${r._id}/status`, { status }); toast.success('Seat allocation updated'); setSel(null); refresh(); } catch (e) { toast.error(e); }
  };

  const updatePayment = (updated) => {
    summary.reload(); // the Payment verified box follows the ticks
    updateData((current) => current && ({
      ...current,
      items: current.items.map((registration) => registration._id === updated._id
        ? { ...registration, paid: updated.paid, status: updated.status, ...(updated.mail ? { mail: updated.mail } : {}), ...(updated.ticketCode ? { ticketCode: updated.ticketCode } : {}) }
        : registration),
    }));
  };

  // Semester column shows one of two things: "Nth sem" or "Batch YYYY". The full answer stays in the tooltip and details.
  const ord = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;
  const shortSem = (v) => {
    const raw = String(v || '').trim(); if (!raw) return '—';
    // Spelled-out semesters ("Second semester", "First") and the "Ist" typo become numbers first
    const WORDS = { first: 1, ist: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8 };
    const t = raw.replace(/\b(first|ist|second|third|fourth|fifth|sixth|seventh|eighth)\b/gi, (w) => String(WORDS[w.toLowerCase()]));
    const sem = t.match(/(\d+)\s*(?:st|nd|rd|th)?\s*(?:sem|semester)\b/i) || t.match(/\b(?:sem|semester)\s*(\d+)/i);
    if (sem) return `${ord(Number(sem[1]))} sem`;
    const nth = t.match(/\b([1-8])\s*(?:st|nd|rd|th)\b(?!\s*(?:year|yr)\b)/i); // "1st /2026": the ordinal is the semester, not the year
    if (nth) return `${ord(Number(nth[1]))} sem`;
    const yr = t.match(/\b(20\d{2})\b/); if (yr) return `Batch ${yr[1]}`;
    const year = t.match(/(\d)\s*(?:st|nd|rd|th)?\s*(?:year|yr)\b/i) || t.match(/\b(?:year|yr)\s*(\d)/i); // "Year 2" = semesters 3 and 4
    if (year) { const y = Number(year[1]); return `${ord(2 * y - 1)}/${ord(2 * y)} sem?`; }
    const n = t.match(/\d+/); // "BSCS 5A", "4", "2nd" -> the number is the semester
    if (n && Number(n[0]) >= 1 && Number(n[0]) <= 8) return `${ord(Number(n[0]))} sem`;
    return t;
  };
  const when = (d) => { const t = new Date(d); return Number.isNaN(+t) ? '—' : <><span className="whitespace-nowrap">{t.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span> <span className="whitespace-nowrap">· {t.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span></>; };
  const dept = (d) => (String(d || '').trim().toUpperCase() === 'CSE' ? 'CS' : d); // CS, not CSE (older sign-ups)
  const cols = [
    // Same questions, same order as the registration form
    { key: 'name', label: 'Participant', className: 'min-w-[12rem]', render: (r) => (
      <div className="flex items-center gap-3">
        <div className="reg-person min-w-0 flex-1">
          <p className="font-semibold">{r.name || '—'}</p>
          <p className="text-xs text-ink-500">{r.email ? <>{r.email.split('@')[0]}<wbr />@{r.email.split('@').slice(1).join('@')}</> : '—'}</p>
        </div>
        {/* Payment at a glance: green once the payment box is ticked, red until then */}
        <span role="img" aria-label={r.paid ? 'Paid' : 'Not paid'} title={r.paid ? 'Paid' : 'Not paid'} className={`h-[7px] w-[7px] shrink-0 rounded-full transition-colors duration-300 ${r.paid ? 'bg-emerald-500 shadow-[0_0_0_2px_rgba(16,185,129,.18)]' : 'bg-red-500 shadow-[0_0_0_2px_rgba(239,68,68,.18)]'}`} />
      </div>) },
    { key: 'universityId', label: 'Reg. no.', className: 'whitespace-nowrap text-center tabular-nums', render: (r) => r.universityId || '—' },
    { key: 'phone', label: 'Phone', className: 'whitespace-nowrap text-center tabular-nums', render: (r) => r.phone || '—' },
    { key: 'department', label: <ShortLabel short="Dept" full="Department" />, className: 'whitespace-nowrap text-center', render: (r) => <span title={dept(r.department)}>{dept(r.department) || '—'}</span> },
    { key: 'semester', label: <ShortLabel short="Sem" full="Semester" />, className: 'whitespace-nowrap text-center', render: (r) => <span title={r.semester}>{shortSem(r.semester)}</span> },
    { key: 'skillLevel', label: 'Skill level', className: 'whitespace-nowrap text-center', render: (r) => r.skillLevel || '—' },
    { key: 'bringingLaptop', label: 'Own laptop', className: 'whitespace-nowrap text-center', render: (r) => r.bringingLaptop || '—' },
    { key: 'szabistWifi', label: 'On SZABIST internet', className: 'whitespace-nowrap text-center', render: (r) => (r.szabistWifi === 'No' ? 'Not yet' : r.szabistWifi || '—') },
    { key: 'paid', label: 'Payment', className: 'whitespace-nowrap text-center', render: (r) => (
      <div className="inline-flex items-center">
        <PaymentCheckbox registration={r} onSaved={updatePayment} />
        {r.receipt && <button type="button" className="grid h-9 w-9 place-items-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-azure-700" title="View receipt" aria-label={`View ${r.name}’s receipt`} onClick={(e) => { e.stopPropagation(); setSel(r); }}><ReceiptText className="h-4 w-4" /></button>}
      </div>) },
    { key: 'createdAt', label: 'Registered', className: 'text-center tabular-nums', render: (r) => <span className="inline-block">{when(r.createdAt)}</span> },
  ];
  // Every heading centred over its column (keeps the column's width)
  const headCentred = cols.map((c) => ({ ...c, headClassName: 'text-center' }));
  const s = summary.data;

  return (
    <>
      <PageHeader title="Registrations" subtitle="Search, review and export participants." actions={<div className="flex flex-wrap gap-2"><SheetSyncToggle />
        <Button variant="secondary" onClick={() => setAdding(blankAdd())} disabled={!f.event} title={f.event ? 'Add someone who paid in cash' : 'Choose an event first'}><UserPlus className="h-4 w-4" />Add registration</Button>
        <Button variant="secondary" onClick={() => setConfirmPay(true)} disabled={!f.event || !unpaid} title={!f.event ? 'Choose an event first' : !unpaid ? 'Every payment for this event is already confirmed' : `Mark all ${unpaid} unpaid registrations as paid`}><BadgeCheck className="h-4 w-4" />Confirm all payments{f.event && unpaid ? ` (${unpaid})` : ''}</Button><SheetExportButton event={f.event} /><Button variant="secondary" onClick={exportCsv}><Download className="h-4 w-4" />Export CSV</Button>{sending && <span className="self-center text-sm font-semibold text-azure-700" role="status">{sending}</span>}</div>} />
      {s && (
        // Everyone registered (site form and Google Form) and how many payments have been ticked here; one event adds its capacity
        <div className={`mb-4 grid grid-cols-2 gap-3 ${s.event ? 'sm:grid-cols-4' : 'sm:max-w-md'}`}>
          {[
            ['Registered', s.registered, f.event ? 'for this event' : 'across all events'],
            ['Payment verified', s.paid, s.registered ? `of ${s.registered} registered` : null],
            ...(s.event ? [['Capacity', s.capacity ?? 'Unlimited'], ['Seats left', s.seatsLeft ?? '—']] : []),
          ].map(([k, v, note]) => (
            <div key={k} className="card p-3">
              <p className="font-display text-xl font-extrabold tabular-nums">{v}</p>
              <p className="text-xs font-semibold text-slate-500">{k}{note && <span className="font-normal"> · {note}</span>}</p>
            </div>
          ))}
        </div>
      )}
      <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2"><Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" /><input className="input pl-9" placeholder="Name, email or university ID" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Search" /></div>
        <Select className="input" value={f.event} onChange={(e) => upd('event', e.target.value)} aria-label="Event"><option value="">All events</option>{regEvents.map((e) => <option key={e._id} value={e._id}>{e.title}</option>)}</Select>
        <input className="input" placeholder="Department" value={f.department} onChange={(e) => upd('department', e.target.value)} aria-label="Department" />
        <input className="input" placeholder="Semester" value={f.semester} onChange={(e) => upd('semester', e.target.value)} aria-label="Semester" />
        <Select className="input" value={f.sort} onChange={(e) => upd('sort', e.target.value)} aria-label="Sort"><option value="-createdAt">Newest first</option><option value="createdAt">Oldest first</option><option value="-paid">Paid first</option><option value="paid">Unpaid first</option><option value="name">Name A–Z</option></Select>
      </div>
      {error ? <div className="card"><ErrorState error={error} onRetry={reload} /></div> : (
        <div className="space-y-3">
          <DataTable dense columnLines columns={headCentred} rows={data?.items} loading={loading} onRowClick={setSel} empty={<Empty icon={ClipboardList} title="No registrations found" text="Try a different filter, or wait for sign-ups to arrive." />} />
          <Pagination page={data?.page} pages={data?.pages} total={data?.total} onChange={setPage} />
        </div>
      )}

      <Modal open={!!sel} onClose={closeDetails} title={editing ? 'Edit registration' : 'Registration details'} wide
        footer={sel && (editing ? <>
          <Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
          <Button loading={busy} onClick={saveEdit}>Save changes</Button>
        </> : <>
          <Button variant="danger" onClick={() => setDel(sel)}><Trash2 className="h-4 w-4" />Delete</Button>
          <Button variant="secondary" onClick={() => setEditing(editable(sel))}><Pencil className="h-4 w-4" />Edit</Button>
          {sel.status === 'waitlisted' ? <Button onClick={() => setStatus(sel, 'confirmed')}>Reserve seat</Button> : <Button variant="secondary" onClick={() => setStatus(sel, 'waitlisted')}>Move to waitlist</Button>}
        </>)}>
        {sel && editing && <FormFields fields={EDIT_FIELDS} value={editing} onChange={(n, v) => setEditing((c) => ({ ...c, [n]: v }))} />}
        {sel && !editing && (
          <dl className="grid gap-4 sm:grid-cols-2">
            <Info k="Name" v={sel.name} /><Info k="Email" v={sel.email} /><Info k="University ID" v={sel.universityId} /><Info k="Phone" v={sel.phone} />
            <Info k="Department" v={dept(sel.department)} /><Info k="Semester/Year" v={sel.semester || '—'} />
            <Info k="Skill level" v={sel.skillLevel} /><Info k="Fee due" v={sel.feeDue} /><Info k="Payment" v={sel.paymentMethod === 'Cash' ? `Cash${sel.addedBy ? `, added by ${sel.addedBy}` : ''}` : null} /><Info k="Bringing a Laptop?" v={sel.bringingLaptop || '—'} /><Info k="Laptop on SZABIST internet" v={sel.szabistWifi || '—'} />
            <Info k="Event" v={sel.event?.title} /><Info k="Status" v={sel.status} />
            {sel.team?.teamName && <>
              <Info k="Team name" v={sel.team.teamName} /><Info k="Team leader" v={sel.team.leaderName} /><Info k="Project title" v={sel.team.projectTitle} />
              <div className="sm:col-span-2"><dt className="text-xs font-semibold text-slate-500">Members</dt><dd className="text-sm">{sel.team.members?.length ? sel.team.members.map((m) => <p key={m.email}>{m.name} — {m.email}</p>) : 'Leader only'}</dd></div>
            </>}
            <Info k="Registered" v={fmtDateTime(sel.createdAt)} />
            <Info k="Confirmation email" v={sel.mail?.receivedAt ? `Sent ${fmtDateTime(sel.mail.receivedAt)}` : sel.receipt ? 'Not sent' : null} />
            <div>
              <dt className="text-xs font-semibold text-slate-500">Ticket</dt>
              <dd className="text-sm">
                {sel.mail?.ticketAt ? <>Emailed {fmtDateTime(sel.mail.ticketAt)}</> : sel.paid ? 'Not sent yet' : 'Sent once Paid is ticked'}
                {sel.ticketCode && <> · <a className="font-semibold text-azure-700 hover:underline" href={`/ticket/${sel.ticketCode}`} target="_blank" rel="noreferrer">Open ticket</a></>}
                {sel.paid && sel.status !== 'waitlisted' && <button type="button" className="ml-2 font-semibold text-azure-700 hover:underline disabled:opacity-50" disabled={busy} onClick={() => sendOne(sel)}>{sel.mail?.ticketAt ? 'Resend' : 'Send now'}</button>}
                {sel.mail?.error && <span className="mt-1 block text-xs text-red-700">Last email failed: {sel.mail.error}</span>}
              </dd>
            </div>
            <Info k="Checked in" v={sel.checkedInAt ? fmtDateTime(sel.checkedInAt) : null} />
            {sel.receipt && (
              <div className="sm:col-span-2">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <dt className="text-xs font-semibold text-slate-500">Payment receipt</dt>
                  <span className="inline-flex items-center gap-1 text-sm font-semibold">Paid
                    <PaymentCheckbox registration={sel} onSaved={(u) => { setSel((c) => c && { ...c, paid: u.paid, status: u.status, ...(u.mail ? { mail: u.mail } : {}), ...(u.ticketCode ? { ticketCode: u.ticketCode } : {}) }); updatePayment(u); }} />
                  </span>
                </div>
                <dd><Receipt id={sel._id} /></dd>
              </div>
            )}
          </dl>
        )}
      </Modal>
      <Modal open={!!adding} onClose={() => setAdding(null)} wide title={`Add registration: ${eventTitle}`}
        footer={<><Button variant="secondary" onClick={() => setAdding(null)}>Cancel</Button><Button loading={busy} onClick={saveAdd}><UserPlus className="h-4 w-4" />Add as paid</Button></>}>
        <p className="mb-4 text-sm text-slate-500">For someone who paid in cash. They're added as paid, and the same sign-up rules apply: a personal email, and one registration per email and registration number.</p>
        {adding && <FormFields fields={[...EDIT_FIELDS, { name: 'sendTicket', type: 'checkbox', checkLabel: 'Email their ticket now (with the QR code and attendee card)', span: 2 }]} value={adding} onChange={(n, v) => setAdding((c) => ({ ...c, [n]: v }))} />}
      </Modal>
      <Confirm open={confirmPay} title={`Confirm ${unpaid} payment${unpaid === 1 ? '' : 's'}?`} danger={false} confirmLabel="Confirm all payments" loading={busy} onConfirm={confirmAll} onClose={() => setConfirmPay(false)}
        message={`Every registered person for ${eventTitle} who isn’t marked paid yet will be ticked as paid, and each of them is emailed their ticket. People on the waitlist are left as they are. You can untick anyone afterwards.`} />
      <Confirm open={!!del} title="Delete registration?" message={`${del?.name}’s registration will be removed and their seat freed. If there is a waitlist, the next person receives the seat.`} loading={busy} onConfirm={remove} onClose={() => setDel(null)} />
    </>
  );
}

/** Copies registrations into the connected Google Sheet again (new sign-ups and changes go there on their own). */
function SheetExportButton({ event }) {
  const toast = useToast();
  const [state, setState] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { api.get('/admin/registrations/sheet-export').then(setState).catch(() => {}); }, []);
  if (!state) return null;
  const run = async () => {
    setBusy(true);
    try { const r = await api.post('/admin/registrations/sheet-export/sync', event ? { event } : {}); toast.success(`${r.synced} registration${r.synced === 1 ? '' : 's'} synced to the Google Sheet`); }
    catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  return (
    <Button variant="secondary" onClick={run} loading={busy} disabled={!state.configured}
      title={state.configured ? `Send ${event ? 'this event’s' : 'every'} registration to the Google Sheet again` : 'The Google Sheet isn’t connected yet'}>
      {!busy && <Sheet className="h-4 w-4" />}Sync to sheet
    </Button>
  );
}

/** Pause or resume importing Google Sheet responses. */
function SheetSyncToggle() {
  const toast = useToast();
  const [paused, setPaused] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { api.get('/admin/registrations/sheet-sync').then((d) => setPaused(d.paused)).catch(() => {}); }, []);
  if (paused === null) return null;
  const flip = async () => {
    setBusy(true);
    try { const d = await api.put('/admin/registrations/sheet-sync', { paused: !paused }); setPaused(d.paused); toast.success(d.paused ? 'Google Form import paused' : 'Google Form import resumed'); }
    catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  return (
    <Button variant="secondary" onClick={flip} loading={busy} title={paused ? 'New Google Form responses are not being imported' : 'New Google Form responses are imported automatically'}>
      {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}{paused ? 'Resume form import' : 'Pause form import'}
      <span className={`ml-1 h-2 w-2 rounded-full ${paused ? 'bg-amber-400' : 'bg-emerald-500'}`} />
    </Button>
  );
}

/* A heading that is short beside the open sidebar and spelled out when the sidebar is collapsed (more room) */
function ShortLabel({ short, full }) {
  return <span className="col-label" title={full}><span className="col-label-short">{short}</span><span className="col-label-full">{full}</span></span>;
}

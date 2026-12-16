import { Link } from 'react-router-dom';
import { ArrowUpRight, Briefcase, CalendarCheck, CalendarClock, CalendarDays, ClipboardList, Handshake, Plus, UserPlus, Users, UsersRound } from 'lucide-react';
import { useApi } from '../lib/hooks.js';
import { useAuth } from '../lib/auth.jsx';
import { Badge, ErrorState, Skeleton } from '../components/ui.jsx';
import { fmtDate, fmtDateTime, label } from '../lib/format.js';
import { PageHeader } from './AdminLayout.jsx';
import TeamChart from './TeamChart.jsx';

function Stat({ icon: Icon, label: l, value, to, tone = 'text-azure bg-azure-50' }) {
  const body = (
    <div className={`card flex h-full items-center gap-4 p-4 ${to ? 'card-lift hover:border-azure/40' : ''}`}>
      <span className={`grid h-11 w-11 place-items-center rounded-lg ${tone}`}><Icon className="h-5 w-5" /></span>
      <div><p className="font-display text-2xl font-extrabold leading-none">{value ?? <Skeleton className="h-6 w-10" />}</p><p className="mt-1 text-xs font-semibold text-slate-500">{l}</p></div>
    </div>
  );
  return to ? <Link to={to} className="block rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-azure">{body}</Link> : body;
}

function Panel({ title, to, children }) {
  return (
    <section className="card min-w-0">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
        <h2 className="font-display text-base font-bold">{title}</h2>
        {to && <Link to={to} className="flex items-center gap-1 text-xs font-semibold text-azure">View all <ArrowUpRight className="h-3 w-3" /></Link>}
      </div>
      <div className="divide-y divide-slate-100">{children}</div>
    </section>
  );
}
const Row = ({ title, sub, right }) => (
  <div className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
    <div className="min-w-0"><p className="truncate font-semibold">{title}</p><p className="truncate text-xs text-slate-500">{sub}</p></div>{right}
  </div>
);
const None = ({ text }) => <p className="px-4 py-6 text-center text-sm text-slate-400">{text}</p>;

export default function Dashboard() {
  const { can } = useAuth();
  const { data: d, loading, error, reload } = useApi('/admin/dashboard');
  if (error) return <div className="card"><ErrorState error={error} onRetry={reload} /></div>;

  const actions = [
    can('events') && { to: '/admin/events/new', label: 'Add new event', icon: Plus },
    can('team') && { to: '/admin/team?new=1', label: 'Add team member', icon: UserPlus },
    can('sponsors') && { to: '/admin/sponsors?new=1', label: 'Add sponsor', icon: Handshake },
    can('registrations') && { to: '/admin/registrations', label: 'View registrations', icon: ClipboardList },
    can('settings') && { to: '/admin/settings?tab=homepage', label: 'Edit homepage', icon: CalendarDays },
    can('settings') && { to: '/admin/settings?tab=community', label: 'Manage community settings', icon: UsersRound },
  ].filter(Boolean);

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Live numbers from your database." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {can('events') && <><Stat icon={CalendarDays} label="Total events" value={d?.events?.total} to="/admin/events" />
          <Stat icon={CalendarClock} label="Upcoming events" value={d?.events?.upcoming} to="/admin/events?phase=upcoming" tone="bg-emerald-50 text-emerald-600" />
          <Stat icon={CalendarCheck} label="Past events" value={d?.events?.past} to="/admin/events?phase=completed" tone="bg-slate-100 text-slate-600" /></>}
        {can('registrations') && <Stat icon={ClipboardList} label="Total registrations" value={d?.registrations?.total} to="/admin/registrations" tone="bg-violet-50 text-violet-600" />}
        {d && d.communityMembers != null && <Stat icon={UsersRound} label="Community members" value={d.communityMembers} tone="bg-amber-50 text-amber-600" />}
        {can('team') && <Stat icon={Users} label="Core team members" value={d?.coreTeamMembers} to="/admin/team" />}
        {can('sponsors') && <Stat icon={Handshake} label="Sponsors & partners" value={d?.sponsors} to="/admin/sponsors" tone="bg-amber-50 text-amber-600" />}
        {can('recruitment') && <Stat icon={Briefcase} label="Recruitment" value={d ? (d.recruitment?.open ? 'Open' : 'Closed') : undefined} to="/admin/recruitment" tone={d?.recruitment?.open ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-600'} />}
      </div>

      {can('team') && <div className="mt-6"><TeamChart /></div>}

      <section className="mt-6">
        <h2 className="mb-2 font-display text-base font-bold">Quick actions</h2>
        <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
          {actions.map((a) => <Link key={a.to} to={a.to} className="btn btn-secondary justify-start sm:justify-center"><a.icon className="h-4 w-4 text-azure" />{a.label}</Link>)}
        </div>
      </section>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {can('registrations') && (
          <Panel title="Recent registrations" to="/admin/registrations">
            {loading ? <None text="Loading…" /> : d?.registrations?.recent?.length ? d.registrations.recent.map((r) => (
              <Row key={r._id} title={r.name} sub={`${r.event?.title || 'Deleted event'} · ${fmtDateTime(r.createdAt)}`} right={<Badge status={r.status}>{r.status}</Badge>} />
            )) : <None text="No registrations yet." />}
          </Panel>
        )}
        {can('events') && (
          <Panel title="Recently added events" to="/admin/events">
            {loading ? <None text="Loading…" /> : d?.events?.recent?.length ? d.events.recent.map((e) => (
              <Row key={e._id} title={e.title} sub={fmtDate(e.date)} right={<Badge status={e.status}>{e.status}</Badge>} />
            )) : <None text="No events yet. Add your first one." />}
          </Panel>
        )}
        {can('messages') && (
          <Panel title={`Recent messages${d?.messages?.unread ? ` (${d.messages.unread} unread)` : ''}`} to="/admin/messages">
            {loading ? <None text="Loading…" /> : d?.messages?.recent?.length ? d.messages.recent.map((m) => (
              <Row key={m._id} title={`${m.name} — ${m.subject || label(m.type)}`} sub={fmtDateTime(m.createdAt)} right={<Badge status={m.status}>{m.status}</Badge>} />
            )) : <None text="Inbox is empty." />}
          </Panel>
        )}
        {can('recruitment') && (
          <Panel title="Recruitment applications" to="/admin/recruitment">
            {loading ? <None text="Loading…" /> : d?.recruitment?.recent?.length ? d.recruitment.recent.map((a) => (
              <Row key={a._id} title={a.name} sub={`${a.position?.title || 'Position removed'} · ${fmtDateTime(a.createdAt)}`} right={<Badge status={a.status}>{label(a.status)}</Badge>} />
            )) : <None text="No applications yet." />}
          </Panel>
        )}
      </div>
    </>
  );
}

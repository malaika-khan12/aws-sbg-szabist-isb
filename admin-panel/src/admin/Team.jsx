import { useState } from 'react';
import { History, Users } from 'lucide-react';
import { useApi } from '../lib/hooks.js';
import CrudPage from '../components/CrudPage.jsx';
import { Badge, Button, Empty, Modal, Skeleton } from '../components/ui.jsx';
import { fmtDateTime, img, initials } from '../lib/format.js';
import { PageHeader } from './AdminLayout.jsx';
import { LEADERSHIP_CATEGORIES, teamGroup, teamGroupHistoryLabel } from './teamGroups.js';

/** Shows the member's initials when there's no photo or it can't load (e.g. a private Drive link). */
function MemberPhoto({ m }) {
  const [failed, setFailed] = useState(false);
  return m.photo?.url && !failed
    ? <img src={img(m.photo.url, 80)} alt="" referrerPolicy="no-referrer" onError={() => setFailed(true)} className="h-9 w-9 shrink-0 rounded-full object-cover" />
    : <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-azure-50 text-xs font-bold text-azure">{initials(m.name)}</span>;
}

const VERB = { created: 'added', updated: 'changed', deleted: 'removed' };
const activityValue = (field, value) => (field === 'Group' ? teamGroupHistoryLabel(value) : value) || 'empty';

function prepareTeamMember(member) {
  if (member.category !== 'leadership') return member;
  // The public profile and Card Studio still use the stored category for President styling.
  const isPresident = /^(president|chapter lead)$/i.test(member.designation.trim());
  return { ...member, category: isPresident ? 'lead' : 'vice_president' };
}

/** Who changed which member and when, newest first. Deleted members stay in the log.
    Opened from the Recent changes button so the list doesn't take up the page. */
function TeamActivity({ open, onClose, version }) {
  const [limit, setLimit] = useState(15);
  const { data, loading } = useApi(open ? '/admin/team/activity' : null, { limit, v: version }, { skip: !open });
  return (
    <Modal open={open} onClose={onClose} wide title="Recent changes" footer={<Button variant="secondary" onClick={onClose}>Close</Button>}>
      {loading && !data ? <Skeleton className="h-24" />
        : !data?.length ? <p className="py-4 text-sm text-slate-500">No changes yet. Every add, edit or removal made here is listed with who did it and when.</p>
        : (
          <ul className="divide-y divide-slate-100">
            {data.map((l) => (
              <li key={l._id} className="py-3 text-sm">
                <p className="break-words"><b>{l.by?.name || 'Someone'}</b> {VERB[l.action]} <b>{l.member?.name}</b></p>
                {l.changes?.length > 0 && (
                  <ul className="mt-1 space-y-0.5 text-xs text-slate-500">
                    {l.changes.map((c, i) => <li key={i} className="break-words">{c.field}: <s>{activityValue(c.field, c.from)}</s> → <span className="font-semibold text-slate-700">{activityValue(c.field, c.to)}</span></li>)}
                  </ul>
                )}
                <p className="mt-1 text-xs text-slate-400">{fmtDateTime(l.at)}</p>
              </li>
            ))}
          </ul>
        )}
      {data?.length >= limit && <div className="mt-2 text-center"><Button variant="ghost" size="sm" onClick={() => setLimit((n) => n + 30)}>Show more</Button></div>}
    </Modal>
  );
}

export default function Team() {
  const [version, setVersion] = useState(0);
  const [showChanges, setShowChanges] = useState(false);
  const { data: cats } = useApi('/admin/team/categories');
  const options = [{ value: 'leadership', label: 'Leadership' }, ...(cats || []).filter((c) => !LEADERSHIP_CATEGORIES.includes(c.value))];
  const name = (v) => options.find((c) => c.value === v)?.label || v;
  return (
    <>
      <TeamActivity open={showChanges} onClose={() => setShowChanges(false)} version={version} />
      <CrudPage endpoint="/admin/team" noun="Team member" onSaved={() => setVersion((n) => n + 1)}
        header={(add) => <PageHeader title="Team" subtitle="Everything here appears on the public Team page, grouped by category." actions={add} />}
        groupBy={(m) => teamGroup(m.category)}
        prepareEdit={(m) => ({ ...m, category: teamGroup(m.category) })}
        prepare={prepareTeamMember}
        extraActions={<Button variant="secondary" onClick={() => setShowChanges(true)}><History className="h-4 w-4" />Recent changes</Button>} searchPlaceholder="Search name or designation…"
        defaults={{ name: '', designation: '', category: 'technical', department: '', bio: '', photo: null, linkedin: '', github: '', order: 0, active: true }}
        filters={[{ name: 'category', label: 'All categories', options }, { name: 'active', label: 'Active & inactive', options: [{ value: 'true', label: 'Active' }, { value: 'false', label: 'Inactive' }] }]}
        empty={<Empty icon={Users} title="No team members yet" text="Add your core team so visitors can meet them." />}
        columns={[
          { key: 'name', label: 'Member', render: (m) => (
            <div className="flex items-center gap-3">
              <MemberPhoto m={m} />
              {/* Who edited whom and when is in the Recent changes panel, not on each row */}
              <div className="min-w-0"><p className="font-semibold">{m.name}</p><p className="text-xs text-slate-500">{m.designation}</p></div>
            </div>) },
          { key: 'category', label: 'Category', render: (m) => name(teamGroup(m.category)) },
          { key: 'order', label: 'Order' },
          { key: 'active', label: 'Status', render: (m) => <Badge status={m.active ? 'active' : 'inactive'}>{m.active ? 'Active' : 'Inactive'}</Badge> },
        ]}
        fields={[
          { name: 'name', label: 'Name', required: true }, { name: 'designation', label: 'Designation', required: true },
          { name: 'category', label: 'Group', type: 'select', options },
          { name: 'order', label: 'Display order', type: 'number', help: 'Lower numbers appear first within the group.' },
          { name: 'active', label: 'Visibility', type: 'checkbox', checkLabel: 'Active (shown on the website)' },
          { name: 'photo', label: 'Photo', type: 'image', folder: 'team', editable: true }, { name: 'bio', label: 'Bio', type: 'textarea', rows: 3 },
          { name: 'linkedin', label: 'LinkedIn URL' }, { name: 'github', label: 'GitHub URL' },
        ]} />
    </>
  );
}

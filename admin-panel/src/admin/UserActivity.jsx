import { useEffect, useState } from 'react';
import { Activity } from 'lucide-react';
import { api } from '../lib/api.js';
import { Button, ErrorState, Modal } from '../components/ui.jsx';
import { cx, fmtDate } from '../lib/format.js';
import { teamGroupHistoryLabel } from './teamGroups.js';

/* Admin users > Activity (Super Admins only): what one admin changed anywhere in the panel, plus CSV exports and
   ID card downloads. The backend records it (middleware/activity.js) and keeps each entry for a year. */

export const SECTION_NAMES = {
  events: 'Events', registrations: 'Registrations', team: 'Team', cards: 'Card Studio', sponsors: 'Sponsors',
  settings: 'Settings', recruitment: 'Recruitment', messages: 'Messages', media: 'Media', users: 'Admin users',
};

const timeOf = (d) => new Date(d).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const dayOf = (d) => {
  const day = new Date(d); day.setHours(0, 0, 0, 0);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const diff = Math.round((today - day) / 86400000);
  return diff === 0 ? 'Today' : diff === 1 ? 'Yesterday' : fmtDate(d, { weekday: 'short' });
};

/** "12 min ago", "3 h ago", "2 days ago" */
export const since = (d) => {
  const mins = Math.max(0, Math.floor((Date.now() - new Date(d)) / 60000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const h = Math.floor(mins / 60);
  if (h < 24) return `${h} h ago`;
  const days = Math.floor(h / 24);
  return days === 1 ? '1 day ago' : `${days} days ago`;
};

/** Bulk card downloads arrive as one entry per card: show a run of them (same admin, within 10 minutes) as one line. */
function collapse(items) {
  const out = [];
  for (const it of items) {
    const prev = out[out.length - 1];
    if (prev && it.action === 'downloaded' && prev.action === 'downloaded' && new Date(prev.items.at(-1).at) - new Date(it.at) < 10 * 60000) prev.items.push(it);
    else out.push({ ...it, items: [it] });
  }
  return out;
}

function Entry({ e }) {
  const many = e.items.length > 1;
  const changeValue = (field, value) => e.section === 'team' && ['Category', 'Group'].includes(field) ? teamGroupHistoryLabel(value) : value;
  return (
    <li className="py-3 text-sm">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 break-words font-medium text-ink">{many ? `Downloaded ${e.items.length} ID cards` : e.title}</p>
        <span className="shrink-0 text-xs tabular-nums text-slate-400">{timeOf(e.at)}</span>
      </div>
      <p className="mt-0.5 text-xs text-slate-500">
        {SECTION_NAMES[e.section] || e.section}{e.summary && !many ? ` · ${e.summary}` : ''}
      </p>
      {many && (
        <details className="mt-1 text-xs text-slate-600">
          <summary className="cursor-pointer select-none text-slate-500 hover:text-ink">Show names</summary>
          <p className="mt-1 break-words">{e.items.map((x) => x.item?.name).filter(Boolean).join(', ')}</p>
        </details>
      )}
      {!many && e.changes?.length > 0 && (
        <ul className="mt-2 space-y-1 rounded-lg bg-slate-50 px-3 py-2 text-xs">
          {e.changes.map((c) => (
            <li key={c.field} className="break-words">
              <span className="font-semibold text-slate-600">{c.field}:</span>{' '}
              <span className="text-slate-400 line-through">{changeValue(c.field, c.from)}</span>
              <span className="text-slate-400"> → </span>
              <span className="font-medium text-ink">{changeValue(c.field, c.to)}</span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

/** The Activity window for one admin. */
export function UserActivity({ user, onClose }) {
  const open = !!user;
  const [section, setSection] = useState('');
  const [state, setState] = useState({ items: [], loading: false, error: null, hasMore: false, total: 0, sections: [] });
  const load = async (more = false) => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const last = more ? state.items.at(-1)?.at : undefined;
      const d = await api.get(`/admin/users/${user.id}/activity`, { limit: 50, ...(section ? { section } : {}), ...(last ? { before: last } : {}) });
      setState((s) => ({ items: more ? [...s.items, ...d.items] : d.items, loading: false, error: null, hasMore: d.hasMore, total: d.total, sections: d.sections }));
    } catch (error) { setState((s) => ({ ...s, loading: false, error })); }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (open) load(); }, [open, user?.id, section]);
  useEffect(() => { if (!open) { setSection(''); setState({ items: [], loading: false, error: null, hasMore: false, total: 0, sections: [] }); } }, [open]);

  const groups = [];
  for (const e of collapse(state.items)) {
    const d = dayOf(e.at);
    if (groups.at(-1)?.day !== d) groups.push({ day: d, entries: [] });
    groups.at(-1).entries.push(e);
  }
  const first = user?.name?.split(' ')[0] || 'This admin';

  return (
    <Modal open={open} onClose={onClose} wide title={user ? `${user.name}'s activity` : 'Activity'} footer={<Button variant="secondary" onClick={onClose}>Close</Button>}>
      <p className="mb-4 text-sm text-slate-500">Everything {first} changed in the admin panel, plus CSV exports and ID card downloads. Newest first. Entries are kept for a year.</p>
      {state.sections.length > 1 && (
        <div className="mb-4 flex flex-wrap gap-1.5" role="group" aria-label="Filter by section">
          {['', ...state.sections].map((s) => (
            <button key={s || 'all'} type="button" onClick={() => setSection(s)} aria-pressed={section === s}
              className={cx('rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset transition-colors', section === s ? 'bg-azure text-white ring-azure' : 'bg-white text-slate-600 ring-slate-200 hover:bg-slate-50')}>
              {s ? SECTION_NAMES[s] || s : 'All'}
            </button>
          ))}
        </div>
      )}
      {state.error ? <ErrorState error={state.error} onRetry={() => load()} />
        : state.loading && !state.items.length ? <p className="py-6 text-center text-sm text-slate-500">Loading…</p>
          : !state.items.length ? <p className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">No changes recorded for {first} yet.</p> : (
            <div className="space-y-5">
              {groups.map((g) => (
                <section key={g.day}>
                  <h3 className="sticky top-0 z-[1] -mx-1 bg-white px-1 py-1 text-xs font-semibold text-slate-500">{g.day}</h3>
                  <ul className="divide-y divide-slate-200">{g.entries.map((e) => <Entry key={e._id} e={e} />)}</ul>
                </section>
              ))}
            </div>
          )}
      {state.hasMore && <div className="mt-3 text-center"><Button variant="ghost" size="sm" loading={state.loading} onClick={() => load(true)}>Show older</Button></div>}
    </Modal>
  );
}

/** The button in each admin's row: how many changes they made this week, and when the last one was. */
export function ActivityButton({ stats, onClick }) {
  const week = stats?.week || 0;
  return (
    <div className="flex flex-col items-start gap-1">
      <Button variant="secondary" size="sm" onClick={onClick} aria-label={`Activity: ${week} change${week === 1 ? '' : 's'} this week`}>
        <span className="relative inline-flex">
          <Activity className="h-4 w-4" />
          {week > 0 && <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-azure ring-2 ring-white" aria-hidden />}
        </span>
        {week > 0 ? `${week} this week` : 'Activity'}
      </Button>
      <span className="text-xs text-slate-500">{stats?.lastAt ? `Last change ${since(stats.lastAt)}` : 'No changes yet'}</span>
    </div>
  );
}

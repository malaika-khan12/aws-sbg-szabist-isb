import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { useApi } from '../lib/hooks.js';
import { ErrorState, Skeleton } from '../components/ui.jsx';

// The public roster already combines Leadership; ignore any legacy standalone entries.
const NOT_TEAMS = new Set(['lead', 'vice_president', 'executive']);

/** Members per team, as visitors see them on the website's Team page (active members only). */
export default function TeamChart() {
  const { data, loading, error, reload } = useApi('/public/team');
  const [ready, setReady] = useState(false);
  const [hover, setHover] = useState(null);

  const rows = (data?.groups || [])
    .filter((g) => !NOT_TEAMS.has(g.category))
    .map((g) => ({ key: g.category, label: g.label, count: g.members.length, leads: g.members.filter((m) => /lead/i.test(m.designation || '')).length }))
    .filter((r) => r.count > 0)
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  const total = rows.reduce((n, r) => n + r.count, 0);
  const max = Math.max(1, ...rows.map((r) => r.count));

  // Let the bars render at zero first, then grow them in.
  useEffect(() => {
    if (!rows.length) return undefined;
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setReady(true)));
    return () => cancelAnimationFrame(id);
  }, [rows.length]);

  return (
    <section className="card">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
        <div>
          <h2 className="font-display text-base font-bold">Members per team</h2>
          <p className="text-xs text-slate-500">{loading ? 'Loading…' : `${total} members across ${rows.length} groups`}</p>
        </div>
        <Link to="/admin/team" className="flex shrink-0 items-center gap-1 text-xs font-semibold text-azure">Manage team <ArrowUpRight className="h-3 w-3" /></Link>
      </div>
      <div className="px-4 py-4">
        {error ? <ErrorState error={error} onRetry={reload} />
          : loading ? <div className="space-y-3">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-5" />)}</div>
          : !rows.length ? <p className="py-6 text-center text-sm text-slate-400">No team members on the website yet.</p>
          : (
            <>
              <ul className="tc-chart space-y-2" data-ready={ready} aria-hidden="true">
                {rows.map((r, i) => (
                  <li key={r.key} className="tc-row grid grid-cols-[minmax(0,8.5rem)_1fr_2rem] items-center gap-3 rounded-md px-1 py-1 sm:grid-cols-[12rem_1fr_2.5rem]"
                    onMouseEnter={() => setHover(r.key)} onMouseLeave={() => setHover(null)}>
                    <span className="truncate text-sm text-ink-500" title={r.label}>{r.label}</span>
                    <span className="relative h-5">
                      <span className="tc-bar absolute inset-y-0 left-0 rounded-r bg-azure" style={{ width: `${(r.count / max) * 100}%`, '--i': i }} />
                      {hover === r.key && (
                        <span className="pointer-events-none absolute -top-9 left-0 z-10 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-xs font-semibold text-white shadow-lg">
                          {r.label}: {r.count} member{r.count === 1 ? '' : 's'}{r.leads ? ` · ${r.leads} lead${r.leads === 1 ? '' : 's'}` : ''}
                        </span>
                      )}
                    </span>
                    <span className="text-right font-display text-sm font-bold tabular-nums">{r.count}</span>
                  </li>
                ))}
              </ul>
              <table className="sr-only">
                <caption>Members per team on the website</caption>
                <thead><tr><th scope="col">Team</th><th scope="col">Members</th></tr></thead>
                <tbody>{rows.map((r) => <tr key={r.key}><th scope="row">{r.label}</th><td>{r.count}</td></tr>)}</tbody>
              </table>
            </>
          )}
      </div>
    </section>
  );
}

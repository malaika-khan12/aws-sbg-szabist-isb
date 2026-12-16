import { useEffect, useState } from 'react';
import { Skeleton, Empty } from './ui.jsx';

const PHONE = '(max-width: 639.98px)';
function usePhone() {
  const [phone, setPhone] = useState(() => typeof window !== 'undefined' && window.matchMedia(PHONE).matches);
  useEffect(() => {
    const mq = window.matchMedia(PHONE);
    const on = () => setPhone(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return phone;
}

/** Table on tablets and desktops; on phones each row becomes a card so nothing needs sideways scrolling. */
export function DataTable({ columns, rows, loading, empty, onRowClick, fixedLayout = false, columnLines = false, groupBy, minWidth, dense = false }) {
  const phone = usePhone();
  // groupBy(row): a row whose group differs from the row above starts a new group, marked with a thick line
  const startsGroup = (r, i) => Boolean(groupBy && i > 0 && groupBy(r) !== groupBy(rows[i - 1]));
  const none = !loading && (!rows || rows.length === 0) && (empty || <Empty title="Nothing here yet" />);

  if (phone) {
    const [first, ...rest] = columns;
    const fields = rest.filter((c) => c.label);
    const actions = rest.filter((c) => !c.label);
    return (
      <div className="card divide-y divide-slate-100">
        {loading && Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="space-y-2 p-4"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-1/2" /></div>
        ))}
        {!loading && rows?.map((r, i) => (
          <div key={r._id || r.id} onClick={onRowClick ? () => onRowClick(r) : undefined}
            className={`min-w-0 p-4 text-sm ${onRowClick ? 'cursor-pointer active:bg-slate-50' : ''} ${startsGroup(r, i) ? 'row-group-start' : ''}`}>
            <div className="min-w-0 break-words">{first.render ? first.render(r) : r[first.key]}</div>
            {fields.length > 0 && (
              <dl className="mt-3 grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2">
                {fields.map((c) => (
                  <div key={c.key} className="contents">
                    <dt className="text-xs font-semibold text-slate-500">{c.label}</dt>
                    <dd className="flex min-w-0 flex-wrap justify-end gap-1 break-words text-right">{c.render ? c.render(r) : r[c.key]}</dd>
                  </div>
                ))}
              </dl>
            )}
            {actions.map((c) => (
              <div key={c.key} className="mt-3 flex justify-end border-t border-slate-100 pt-2" onClick={(e) => e.stopPropagation()}>
                {c.render ? c.render(r) : r[c.key]}
              </div>
            ))}
          </div>
        ))}
        {none}
      </div>
    );
  }

  const cellPadding = `${fixedLayout || dense ? 'px-3 py-3' : 'px-4 py-3'}${columnLines ? ' border-l border-slate-200 first:border-l-0' : ''}`;
  return (
    <div className="card overflow-x-auto">
      <table className={`w-full text-left text-sm ${fixedLayout ? 'min-w-[860px] table-fixed' : 'min-w-[640px]'}`} style={minWidth ? { minWidth } : undefined}>
        <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
          {/* Headings may wrap onto two lines; they never take the cells' one-line/truncate rules, so they can't run into each other */}
          <tr>{columns.map((c) => <th key={c.key} className={`${cellPadding} align-middle leading-snug ${c.headClassName ?? (c.className || '').replace(/\b(truncate|whitespace-nowrap)\b/g, '')}`}>{c.label}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {loading && Array.from({ length: 5 }).map((_, i) => (
            <tr key={i}>{columns.map((c) => <td key={c.key} className={cellPadding}><Skeleton className="h-4 w-full max-w-[10rem]" /></td>)}</tr>
          ))}
          {!loading && rows?.map((r, i) => (
            <tr key={r._id || r.id} onClick={onRowClick ? () => onRowClick(r) : undefined} className={`${onRowClick ? 'cursor-pointer hover:bg-slate-50' : ''} ${startsGroup(r, i) ? 'row-group-start' : ''}`}>
              {columns.map((c) => <td key={c.key} className={`${cellPadding} align-middle ${c.className || ''}`}>{c.render ? c.render(r) : r[c.key]}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      {none}
    </div>
  );
}

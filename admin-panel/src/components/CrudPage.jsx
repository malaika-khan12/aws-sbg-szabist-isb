import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { useApi, useDebounced } from '../lib/hooks.js';
import { useToast } from '../lib/toast.jsx';
import { Button, Confirm, Empty, ErrorState, Modal, Pagination, Select } from './ui.jsx';
import { DataTable } from './DataTable.jsx';
import { FormFields, setIn } from './Form.jsx';

/**
 * Generic list + create/edit modal + delete for a REST resource.
 * props: endpoint, noun, columns, fields, defaults, filters:[{name,label,options}],
 * prepareEdit(item)->form values, prepare(item)->payload, embedded
 */
export default function CrudPage({ endpoint, noun, columns, fields, defaults = {}, filters = [], prepareEdit = (x) => x, prepare = (x) => x, searchPlaceholder, embedded, empty, onSaved, extraActions, groupBy, header }) {
  const toast = useToast();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [filterVals, setFilterVals] = useState({});
  const dq = useDebounced(q);
  const { data, loading, error, reload } = useApi(endpoint, { q: dq, page, limit: 15, ...filterVals });
  const [editing, setEditing] = useState(null); // item object (new => no _id)
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [sp, setSp] = useSearchParams();
  useEffect(() => {
    if (sp.get('new') && !embedded) { setEditing({ ...defaults }); sp.delete('new'); setSp(sp, { replace: true }); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      const body = prepare(editing);
      if (editing._id) await api.put(`${endpoint}/${editing._id}`, body); else await api.post(endpoint, body);
      toast.success(`${noun} saved`);
      setEditing(null);
      reload(); onSaved?.();
    } catch (e) { toast.error(e); } finally { setSaving(false); }
  };
  const remove = async () => {
    setSaving(true);
    try { await api.del(`${endpoint}/${deleting._id}`); toast.success(`${noun} deleted`); setDeleting(null); reload(); onSaved?.(); }
    catch (e) { toast.error(e); setDeleting(null); } finally { setSaving(false); }
  };

  const cols = [...columns, {
    key: '_actions', label: '', className: 'w-24 text-right',
    render: (r) => (
      <div className="flex justify-end gap-1">
        <Button variant="ghost" size="sm" aria-label={`Edit ${noun}`} onClick={() => setEditing(prepareEdit(r))}><Pencil className="h-4 w-4" /></Button>
        <Button variant="ghost" size="sm" aria-label={`Delete ${noun}`} onClick={() => setDeleting(r)}><Trash2 className="h-4 w-4 text-red-500" /></Button>
      </div>
    ),
  }];

  const addButton = <Button onClick={() => setEditing({ ...defaults })}><Plus className="h-4 w-4" />Add {noun.toLowerCase()}</Button>;
  return (
    <div className="space-y-4">
      {header?.(addButton) /* e.g. Team: the page header with the Add button at its top right */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[12rem] flex-1 max-sm:basis-full">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input className="input pl-9" placeholder={searchPlaceholder || 'Search…'} value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Search" />
        </div>
        {filters.map((f) => (
          <Select key={f.name} className="input w-auto" aria-label={f.label} value={filterVals[f.name] || ''} onChange={(e) => { setFilterVals({ ...filterVals, [f.name]: e.target.value }); setPage(1); }}>
            <option value="">{f.label}</option>
            {f.options.map((o) => { const v = typeof o === 'string' ? { value: o, label: o } : o; return <option key={v.value} value={v.value}>{v.label}</option>; })}
          </Select>
        ))}
        {extraActions /* e.g. Team: a Recent changes button */}
        {!header && addButton}
      </div>

      {error ? <div className="card"><ErrorState error={error} onRetry={reload} /></div> : (
        <>
          <DataTable columns={cols} rows={data?.items} loading={loading} groupBy={groupBy}
            empty={empty || <Empty title={`No ${noun.toLowerCase()}s yet`} text={`Add your first ${noun.toLowerCase()} to get started.`} action={<Button onClick={() => setEditing({ ...defaults })}><Plus className="h-4 w-4" />Add {noun.toLowerCase()}</Button>} />} />
          {!embedded && <Pagination page={data?.page} pages={data?.pages} total={data?.total} onChange={setPage} />}
        </>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?._id ? `Edit ${noun.toLowerCase()}` : `Add ${noun.toLowerCase()}`} wide
        footer={<><Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button><Button loading={saving} onClick={save}>Save {noun.toLowerCase()}</Button></>}>
        {editing && <FormFields fields={fields} value={editing} onChange={(name, v) => setEditing((cur) => setIn(cur, name, v))} />}
      </Modal>
      <Confirm open={!!deleting} title={`Delete ${noun.toLowerCase()}?`} message={`“${deleting?.name || deleting?.title}” will be removed permanently.`} loading={saving} onConfirm={remove} onClose={() => setDeleting(null)} />
    </div>
  );
}

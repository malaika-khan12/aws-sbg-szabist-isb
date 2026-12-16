import { useRef, useState } from 'react';
import { ArrowLeftToLine, Crop, ImagePlus, Plus, Trash2, Loader2, X } from 'lucide-react';
import { api } from '../lib/api.js';
import { useToast } from '../lib/toast.jsx';
import { fromLocalInput, toLocalInput } from '../lib/format.js';
import { Button, Field, PasswordInput, Select } from './ui.jsx';
import PhotoEditor from './PhotoEditor.jsx';

export const getIn = (o, path) => path.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
export function setIn(o, path, val) {
  const keys = path.split('.');
  const root = { ...o };
  let cur = root;
  keys.forEach((k, i) => {
    if (i === keys.length - 1) cur[k] = val;
    else { cur[k] = { ...(cur[k] || {}) }; cur = cur[k]; }
  });
  return root;
}

/** Single image: uploads to the media library and stores { url, publicId }. editable: an "Edit photo" button to zoom, move and crop it to a square. */
export function ImageField({ value, onChange, folder = 'general', compact, editable }) {
  const input = useRef(null);
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  // The editor always works from the first upload, so cropping again never loses quality
  const source = value?.original?.url ? value.original : value;
  const saveEdit = async (file, crop) => {
    const m = await api.upload('/admin/media/upload', file, { folder });
    onChange({ url: m.url, publicId: m.publicId, original: { url: source.url, publicId: source.publicId }, crop });
    setEditing(false);
    toast.success?.('Photo updated. Save the form to keep it.');
  };
  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      const m = await api.upload('/admin/media/upload', file, { folder });
      onChange({ url: m.url, publicId: m.publicId });
    } catch (err) { toast.error(err); } finally { setBusy(false); }
  };
  return (
    <div className="flex items-center gap-3">
      <div className={`flex ${compact ? 'h-14 w-14' : 'h-20 w-20'} shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed border-slate-300 bg-slate-50`}>
        {value?.url ? <img src={value.url} alt="" className="h-full w-full object-cover" /> : <ImagePlus className="h-5 w-5 text-slate-400" />}
      </div>
      <div className="flex flex-wrap gap-2">
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" className="sr-only" onChange={pick} />
        <Button type="button" variant="secondary" size="sm" onClick={() => input.current?.click()} disabled={busy}>
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImagePlus className="h-3.5 w-3.5" />}{value?.url ? 'Replace' : 'Upload'}
        </Button>
        {value?.url && <Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)}>Remove</Button>}
        {editable && value?.url && <Button type="button" variant="secondary" size="sm" className="basis-full sm:basis-auto" onClick={() => setEditing(true)} disabled={busy}><Crop className="h-3.5 w-3.5" />Edit photo</Button>}
      </div>
      {editing && <PhotoEditor src={source.url} initial={value.original?.url ? value.crop : null} onClose={() => setEditing(false)} onSave={saveEdit} />}
    </div>
  );
}

function GalleryField({ value = [], onChange, folder }) {
  const input = useRef(null);
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const add = async (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = '';
    if (!files.length) return;
    setBusy(true);
    try {
      const added = [];
      for (const f of files) { const m = await api.upload('/admin/media/upload', f, { folder }); added.push({ url: m.url, publicId: m.publicId }); } // eslint-disable-line no-await-in-loop
      onChange([...value, ...added]);
    } catch (err) { toast.error(err); } finally { setBusy(false); }
  };
  // The event page previews the first five photos (one large, four small), so the order matters
  const toFront = (i) => onChange([value[i], ...value.filter((_, j) => j !== i)]);
  return (
    <div>
      {value.length > 5 && <p className="mb-2 text-xs text-slate-500">The first 5 photos (marked Preview) show on the event page; the rest open in the photo viewer. Use the arrow on a photo to move it to the front.</p>}
      <div className="mb-2 flex flex-wrap gap-2">
        {value.map((g, i) => (
          <div key={g.publicId || i} className={`group relative h-20 w-20 overflow-hidden rounded-lg border ${value.length > 5 && i < 5 ? 'border-azure ring-1 ring-azure' : 'border-slate-200'}`}>
            <img src={g.url} alt="" className="h-full w-full object-cover" />
            {value.length > 5 && i < 5 && <span className="absolute bottom-1 left-1 rounded bg-azure px-1 text-[10px] font-semibold leading-4 text-white">{i === 0 ? 'Large' : 'Preview'}</span>}
            {i > 0 && <button type="button" aria-label={`Move photo ${i + 1} to the front`} title="Move to front" onClick={() => toFront(i)} className="absolute left-1 top-1 rounded-full bg-ink/70 p-0.5 text-white"><ArrowLeftToLine className="h-3 w-3" /></button>}
            <button type="button" aria-label="Remove image" onClick={() => onChange(value.filter((_, j) => j !== i))} className="absolute right-1 top-1 rounded-full bg-ink/70 p-0.5 text-white"><X className="h-3 w-3" /></button>
          </div>
        ))}
      </div>
      <input ref={input} type="file" multiple accept="image/*" className="sr-only" onChange={add} />
      <Button type="button" variant="secondary" size="sm" onClick={() => input.current?.click()} disabled={busy}>
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImagePlus className="h-3.5 w-3.5" />}Add images
      </Button>
    </div>
  );
}

function ListField({ f, value = [], onChange }) {
  const blank = () => Object.fromEntries(f.fields.map((s) => [s.name, s.type === 'checkbox' ? false : '']));
  const update = (i, item) => onChange(value.map((v, j) => (j === i ? item : v)));
  return (
    <div className="space-y-3">
      {value.map((item, i) => (
        <div key={item._id || i} className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
          <FormFields fields={f.fields} value={item} onChange={(name, v) => update(i, setIn(item, name, v))} />
          <div className="mt-2 text-right">
            <Button type="button" variant="ghost" size="sm" onClick={() => onChange(value.filter((_, j) => j !== i))}><Trash2 className="h-3.5 w-3.5" />Remove</Button>
          </div>
        </div>
      ))}
      <Button type="button" variant="secondary" size="sm" onClick={() => onChange([...value, blank()])}><Plus className="h-3.5 w-3.5" />{f.addLabel || 'Add item'}</Button>
    </div>
  );
}

function Control({ f, value, onChange }) {
  const common = { id: f.name, required: f.required, placeholder: f.placeholder };
  switch (f.type) {
    case 'textarea':
      return <textarea {...common} rows={f.rows || 4} className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value)} />;
    case 'select':
      return (
        <Select {...common} className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
          {f.allowEmpty && <option value="">{f.emptyLabel || '— None —'}</option>}
          {(f.options || []).map((o) => { const v = typeof o === 'string' ? { value: o, label: o } : o; return <option key={v.value} value={v.value}>{v.label}</option>; })}
        </Select>
      );
    case 'multiselect': {
      const sel = value || [];
      return (
        <div className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-slate-300 bg-white p-2">
          {(f.options || []).length === 0 && <p className="px-1 text-xs text-slate-400">Nothing to choose from yet.</p>}
          {(f.options || []).map((o) => (
            <label key={o.value} className="flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 text-sm hover:bg-slate-50">
              <input type="checkbox" className="rounded border-slate-300 text-azure" checked={sel.includes(o.value)} onChange={(e) => onChange(e.target.checked ? [...sel, o.value] : sel.filter((x) => x !== o.value))} />
              {o.label}
            </label>
          ))}
        </div>
      );
    }
    case 'checkbox':
      return (
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" className="h-4 w-4 rounded border-slate-300 text-azure" checked={!!value} onChange={(e) => onChange(e.target.checked)} />
          {f.checkLabel || f.label}
        </label>
      );
    case 'datetime':
      return <input {...common} type="datetime-local" className="input" value={toLocalInput(value)} onChange={(e) => onChange(fromLocalInput(e.target.value))} />;
    case 'password':
      return <PasswordInput {...common} value={value ?? ''} onChange={(e) => onChange(e.target.value)} autoComplete="new-password" />;
    case 'number':
      return <input {...common} type="number" min={f.min} className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))} />;
    case 'image':
      return <ImageField value={value} onChange={onChange} folder={f.folder} compact={f.compact} editable={f.editable} />;
    case 'images':
      return <GalleryField value={value} onChange={onChange} folder={f.folder} />;
    case 'list':
      return <ListField f={f} value={value} onChange={onChange} />;
    default:
      return <input {...common} type={f.type || 'text'} className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value)} maxLength={f.maxLength} />;
  }
}

/** Schema-driven form body. fields: [{ name (dot path), label, type, span: 2, help, ... }] */
export function FormFields({ fields, value, onChange }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {fields.map((f) => (
        <Field key={f.name} label={f.type === 'checkbox' ? undefined : f.label} help={f.help} className={f.span === 2 || ['textarea', 'list', 'images', 'multiselect'].includes(f.type) ? 'sm:col-span-2' : ''}>
          <Control f={f} value={getIn(value, f.name)} onChange={(v) => onChange(f.name, v)} />
        </Field>
      ))}
    </div>
  );
}

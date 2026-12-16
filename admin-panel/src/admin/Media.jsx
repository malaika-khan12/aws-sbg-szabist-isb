import { useRef, useState } from 'react';
import { Copy, ImagePlus, Images, Loader2, RefreshCw, Trash2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { useApi } from '../lib/hooks.js';
import { useToast } from '../lib/toast.jsx';
import { Button, Confirm, Empty, ErrorState, Pagination, Skeleton, Select } from '../components/ui.jsx';
import { label } from '../lib/format.js';
import { PageHeader } from './AdminLayout.jsx';

const FOLDERS = ['posters', 'banners', 'team', 'sponsors', 'gallery', 'community', 'general'];

export default function Media() {
  const toast = useToast();
  const [folder, setFolder] = useState(''); const [upFolder, setUpFolder] = useState('general'); const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useApi('/admin/media', { folder, page, limit: 24 });
  const [busy, setBusy] = useState(false); const [del, setDel] = useState(null);
  const up = useRef(null); const rep = useRef(null); const repId = useRef(null);

  const upload = async (e) => {
    const files = [...(e.target.files || [])]; e.target.value = '';
    if (!files.length) return;
    setBusy(true);
    try { for (const f of files) await api.upload('/admin/media/upload', f, { folder: upFolder }); toast.success(`${files.length} image${files.length > 1 ? 's' : ''} uploaded`); reload(); } // eslint-disable-line no-await-in-loop
    catch (err) { toast.error(err); } finally { setBusy(false); }
  };
  const replace = async (e) => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    setBusy(true);
    try { await api.upload(`/admin/media/${repId.current}/replace`, f, undefined, 'PUT'); toast.success('Image replaced everywhere it is used'); reload(); }
    catch (err) { toast.error(err); } finally { setBusy(false); }
  };
  const remove = async () => {
    setBusy(true);
    try { await api.del(`/admin/media/${del._id}`); toast.success('Image deleted'); setDel(null); reload(); }
    catch (err) { toast.error(err); setDel(null); } finally { setBusy(false); }
  };
  const copy = async (url) => { try { await navigator.clipboard.writeText(url); toast.success('Link copied'); } catch { toast.error('Could not copy the link'); } };

  return (
    <>
      <PageHeader title="Media library" subtitle="Images are optimized automatically. Replacing an image updates every place that uses it."
        actions={<>
          <Select className="input w-auto" value={upFolder} onChange={(e) => setUpFolder(e.target.value)} aria-label="Upload into folder">{FOLDERS.map((f) => <option key={f} value={f}>Upload to {label(f).toLowerCase()}</option>)}</Select>
          <Button loading={busy} onClick={() => up.current?.click()}><ImagePlus className="h-4 w-4" />Upload images</Button>
        </>} />
      <input ref={up} type="file" multiple accept="image/*" className="sr-only" onChange={upload} />
      <input ref={rep} type="file" accept="image/*" className="sr-only" onChange={replace} />
      <div className="mb-4 flex flex-wrap gap-1">
        {['', ...FOLDERS].map((f) => <button key={f} onClick={() => { setFolder(f); setPage(1); }} className={`rounded-full px-3 py-1 text-sm font-semibold ${folder === f ? 'bg-azure text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'}`}>{f ? label(f) : 'All'}</button>)}
      </div>
      {error ? <div className="card"><ErrorState error={error} onRetry={reload} /></div> : loading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">{Array.from({ length: 12 }).map((_, i) => <Skeleton key={i} className="aspect-square" />)}</div>
      ) : !data?.items?.length ? <div className="card"><Empty icon={Images} title="No images here" text="Upload posters, banners, team photos and logos. They can also be uploaded straight from any form." /></div> : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {data.items.map((m) => (
              <figure key={m._id} className="card group overflow-hidden">
                <div className="relative aspect-square bg-slate-100">
                  <img src={m.thumb} alt={m.filename || ''} loading="lazy" className="h-full w-full object-cover" />
                  <div className="absolute inset-0 flex items-end justify-center gap-1 bg-gradient-to-t from-ink/70 to-transparent p-2 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
                    <button className="rounded bg-white/90 p-1.5" onClick={() => copy(m.url)} aria-label="Copy link"><Copy className="h-4 w-4" /></button>
                    <button className="rounded bg-white/90 p-1.5" onClick={() => { repId.current = m._id; rep.current?.click(); }} aria-label="Replace image">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}</button>
                    <button className="rounded bg-white/90 p-1.5 text-red-600" onClick={() => setDel(m)} aria-label="Delete image"><Trash2 className="h-4 w-4" /></button>
                  </div>
                </div>
                <figcaption className="px-2 py-1.5 text-xs"><p className="truncate font-semibold">{m.filename}</p><p className="text-slate-500">{label(m.folder)} · {m.width}×{m.height}</p></figcaption>
              </figure>
            ))}
          </div>
          <div className="mt-4"><Pagination page={data.page} pages={data.pages} total={data.total} onChange={setPage} /></div>
        </>
      )}
      <Confirm open={!!del} title="Delete image?" message="If this image is still used on the website you’ll be told, and nothing is deleted." loading={busy} onConfirm={remove} onClose={() => setDel(null)} />
    </>
  );
}

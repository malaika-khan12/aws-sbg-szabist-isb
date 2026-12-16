import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BadgeCheck, Download, ExternalLink, Maximize2, RotateCcw, Search, ShieldOff, X } from 'lucide-react';
import { api } from '../lib/api.js';
import { useApi, useDebounced } from '../lib/hooks.js';
import { useToast } from '../lib/toast.jsx';
import { fmtDate, fmtDateTime, img, initials } from '../lib/format.js';
import { Badge, Button, Confirm, ErrorState, Skeleton } from '../components/ui.jsx';
import { ImageField } from '../components/Form.jsx';
import { useCard } from '../cards/useCard.js';
import { PageHeader } from './AdminLayout.jsx';
import { CARD_SITE } from '../cards/site.js';
import { cardFile } from '../cards/useCard.js';
import { makeZip, saveBlob } from '../lib/zip.js';
import { TEAM_GROUPS, teamCategoryRank, teamGroup, teamGroupLabel } from './teamGroups.js';

const DESIGN = { lead: 'AWS SBG SZABIST', vice_president: 'AWS SBG SZABIST', technical: 'Technical', event_management: 'Events & Operations', social_media: 'Social Media', outreach: 'Outreach', creative: 'Design & Content', marketing: 'Marketing', sponsorship: 'Sponsorship' };
const NO_CROP = { zoom: 1, x: 0, y: 0, brightness: 0, contrast: 0, saturation: 0 };
const FILTERS = [['all', 'All'], ['none', 'Not issued'], ['active', 'Issued'], ['revoked', 'Revoked']];
const TEAMS = [['all', 'All teams'], ...TEAM_GROUPS];
const inTeam = (m, t) => t === 'all' || teamGroup(m.category) === t;
const status = (m) => m.card?.status || 'none';
const STATUS = { none: ['slate', 'Not issued'], active: ['green', 'Issued'], revoked: ['red', 'Revoked'] };
const DOT = { none: 'bg-slate-300', active: 'bg-emerald-500', revoked: 'bg-red-500' };

const draftOf = (m) => ({ role: m?.card?.role || '', photo: m?.card?.photo?.url ? m.card.photo : null, crop: { ...NO_CROP, ...(m?.card?.crop || {}) } });
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const ago = (d) => {
  const s = Math.max(0, (Date.now() - new Date(d)) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return fmtDateTime(d);
};

function Seg({ label, value, onChange, options }) {
  return (
    <span className="inline-flex rounded-lg bg-slate-100 p-0.5 text-sm font-semibold" role="group" aria-label={label}>
      {options.map(([v, l]) => (
        <button key={v} type="button" onClick={() => onChange(v)} aria-pressed={value === v}
          className={`rounded-md px-3 py-1 ${value === v ? 'bg-white text-ink shadow-sm' : 'text-slate-500 hover:text-ink'}`}>{l}</button>
      ))}
    </span>
  );
}

function Slider({ label, value, min, max, step = 1, onChange, show }) {
  return (
    <label className="block">
      <span className="flex justify-between text-xs text-slate-500"><span>{label}</span><span className="tabular-nums">{show ? show(value) : value}</span></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-1 w-full accent-[#7C3AED]" />
    </label>
  );
}

const Section = ({ title, action, children }) => (
  <section className="border-t border-slate-100 px-5 py-4 first:border-t-0">
    <div className="mb-3 flex items-center justify-between gap-2"><h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</h3>{action}</div>
    {children}
  </section>
);

function MemberList({ items, selected, onSelect, picked, onPick }) {
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const [team, setTeam] = useState('all');
  const inView = items.filter((m) => inTeam(m, team)); // status counts follow the chosen team
  const shown = inView.filter((m) => (filter === 'all' || status(m) === filter) && (!q || m.name.toLowerCase().includes(q.toLowerCase())));
  return (
    <div className="card flex min-h-0 flex-col overflow-hidden">
      <div className="space-y-2 border-b border-slate-100 p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className="input pl-9" placeholder="Search members" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search members" />
        </div>
        <select className="input py-1.5 text-sm" value={team} onChange={(e) => setTeam(e.target.value)} aria-label="Filter by team">
          {TEAMS.map(([v, l]) => <option key={v} value={v}>{l} ({items.filter((m) => inTeam(m, v)).length})</option>)}
        </select>
        <div className="flex flex-wrap gap-1">
          {FILTERS.map(([v, l]) => (
            <button key={v} type="button" onClick={() => setFilter(v)} aria-pressed={filter === v}
              className={`rounded-md px-2 py-0.5 text-xs font-semibold ${filter === v ? 'bg-azure-50 text-azure-700' : 'text-slate-500 hover:text-ink'}`}>
              {l} <span className="tabular-nums opacity-70">{v === 'all' ? inView.length : inView.filter((m) => status(m) === v).length}</span>
            </button>
          ))}
        </div>
      </div>
      {/* Select several members: issue or download their cards together */}
      <div className="border-b border-slate-100 px-3 py-1.5 text-xs">
        <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-slate-600">
          <input type="checkbox" className="h-4 w-4 accent-[#7C3AED]" disabled={!shown.length}
            checked={shown.length > 0 && shown.every((m) => picked.has(m._id))}
            ref={(el) => { if (el) el.indeterminate = shown.some((m) => picked.has(m._id)) && !shown.every((m) => picked.has(m._id)); }}
            onChange={(e) => onPick(shown.map((m) => m._id), e.target.checked)} />
          Select all shown
        </label>
      </div>
      <ul className="thin-scroll min-h-0 flex-1 overflow-y-auto py-1" role="listbox" aria-label="Team members">
        {shown.length === 0 && <li className="px-4 py-6 text-center text-sm text-slate-500">No members match.</li>}
        {shown.map((m) => (
          <li key={m._id} role="option" aria-selected={selected === m._id} className={`flex items-center ${selected === m._id ? 'bg-azure-50' : 'hover:bg-slate-50'}`}>
            <input type="checkbox" className="ml-3 h-4 w-4 shrink-0 cursor-pointer accent-[#7C3AED]" aria-label={`Select ${m.name}`}
              checked={picked.has(m._id)} onChange={(e) => onPick([m._id], e.target.checked)} />
            <button type="button" onClick={() => onSelect(m._id)}
              className="flex min-w-0 flex-1 items-center gap-2.5 py-2 pl-2.5 pr-3 text-left text-sm">
              {m.photo?.url ? <img src={img(m.photo.url, 80)} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" />
                : <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-slate-100 text-[11px] font-bold text-slate-500">{initials(m.name)}</span>}
              <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{m.name}</span><span className="block truncate text-xs text-slate-500">{[teamGroupLabel(m.category), m.designation, m.active === false && 'hidden'].filter(Boolean).join(' · ')}</span></span>
              {m.card?.downloads > 0 && <span className="text-[11px] tabular-nums text-slate-400" title={`${m.card.downloads} download${m.card.downloads === 1 ? '' : 's'}`}><Download className="mr-0.5 inline h-3 w-3" />{m.card.downloads}</span>}
              {status(m) === 'revoked'
                ? <span className="shrink-0 rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-red-700">Revoked</span>
                : <span className={`h-2 w-2 shrink-0 rounded-full ${DOT[status(m)]}`} title={STATUS[status(m)][1]} />}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Who downloaded whose card, newest first. Refreshes after each download and every 20 seconds. */
function Downloads({ version, onNew }) {
  const [tick, setTick] = useState(0);
  useEffect(() => { const t = setInterval(() => setTick((n) => n + 1), 20000); return () => clearInterval(t); }, []);
  const { data } = useApi('/admin/cards/downloads', { limit: 8, v: version, t: tick });
  const total = data?.total;
  const [seen, setSeen] = useState(null);
  useEffect(() => { // another admin downloaded a card: refresh the counts in the member list
    if (total == null) return;
    if (seen != null && total !== seen) onNew();
    setSeen(total);
  }, [total]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Section title={`Downloads${data?.total ? ` · ${data.total}` : ''}`}>
      {!data ? <Skeleton className="h-16" /> : !data.items.length ? <p className="text-sm text-slate-500">No cards downloaded yet. Every download from this page is listed here.</p> : (
        <ul className="space-y-2.5">
          {data.items.map((d) => (
            <li key={d._id} className="text-sm leading-snug">
              <span className={`font-semibold ${d.memberRemoved ? 'text-slate-400 line-through' : ''}`}>{d.member?.name}</span> <span className="text-slate-500">· {d.layout === 'wide' ? 'wide card' : 'ID card'}</span>
              {d.memberRemoved && <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-500">removed from team</span>}
              <span className="block text-xs text-slate-500">by {d.by?.name || 'an admin'}, {ago(d.at)}</span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

/** Who downloaded the selected member's card: each admin, which layout and when, newest first. */
function MemberDownloads({ memberId, version }) {
  const [limit, setLimit] = useState(5);
  const { data } = useApi('/admin/cards/downloads', { member: memberId, limit, v: version });
  return (
    <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
      <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Downloaded by{data?.total ? ` · ${data.total}` : ''}</p>
      {!data ? <Skeleton className="mt-2 h-8" /> : !data.items.length ? <p className="mt-1.5 text-sm text-slate-500">No one has downloaded this card yet.</p> : (
        <ul className="mt-2 space-y-2">
          {data.items.map((d) => (
            <li key={d._id} className="text-sm leading-snug">
              <span className="font-semibold">{d.by?.name || 'An admin'}</span> <span className="text-slate-500">· {d.layout === 'wide' ? 'wide card' : 'ID card'}</span>
              <span className="block text-xs text-slate-500" title={fmtDateTime(d.at)}>{d.by?.email ? `${d.by.email} · ` : ''}{ago(d.at)}</span>
            </li>
          ))}
        </ul>
      )}
      {data?.total > data?.items.length && <button type="button" className="mt-2 text-xs font-semibold text-azure" onClick={() => setLimit((n) => n + 20)}>Show more</button>}
    </div>
  );
}

/** Full-screen view: Portrait shows back and front together (as downloaded), Wide shows the card. */
function FullView({ card, layout, name, onClose, onDownload, busy }) {
  useEffect(() => {
    const key = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);
  const pics = layout === 'wide' ? [[card.front, 'Wide card']] : [[card.back, 'Back'], [card.front, 'Front']];
  return (
    <div role="dialog" aria-modal="true" aria-label={`${name}'s card`} className="fixed inset-0 z-[60] flex flex-col bg-slate-950/90 p-4 sm:p-6" onClick={onClose}>
      <div className="flex items-center justify-between gap-3 text-white" onClick={(e) => e.stopPropagation()}>
        <p className="min-w-0 truncate font-semibold">{name} <span className="font-normal text-white/60">· {layout === 'wide' ? 'Wide card' : 'ID card, back and front'}</span></p>
        <div className="flex gap-2">
          <Button onClick={onDownload} loading={busy}><Download className="h-4 w-4" />Download JPG</Button>
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-10 w-10 place-items-center rounded-lg bg-white/10 hover:bg-white/20"><X className="h-5 w-5" /></button>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center gap-4 pt-4 sm:gap-8">
        {pics.map(([src, l]) => src && (
          <figure key={l} className="flex h-full min-w-0 flex-col items-center justify-center" onClick={(e) => e.stopPropagation()}>
            <img src={src} alt={`${l} of ${name}'s card`} className="min-h-0 max-w-full flex-1 object-contain drop-shadow-2xl" />
            <figcaption className="mt-2 text-xs font-semibold uppercase tracking-wide text-white/60">{l}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}

/** Card Studio: core team membership cards. */
export default function Cards() {
  const header = (actions) => <PageHeader title="Card Studio" actions={actions} subtitle="Core team membership cards. Members come from the Team page." />;
  return <TeamCards header={header} />;
}

function TeamCards({ header }) {
  const toast = useToast();
  const [sp, setSp] = useSearchParams();
  const { data, loading, error, reload, updateData } = useApi('/admin/cards');
  const items = useMemo(() => [...(data?.items || [])]
    .sort((a, b) => teamCategoryRank(a.category) - teamCategoryRank(b.category) || (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name)), [data]);
  // The chosen member, or the first one if none is chosen or they've since been removed from the team
  const m = items.find((x) => x._id === sp.get('m')) || items[0];

  const [draft, setDraft] = useState(draftOf(m));
  useEffect(() => setDraft(draftOf(m)), [m?._id]); // eslint-disable-line react-hooks/exhaustive-deps
  const dirty = m && !same(draft, draftOf(m));
  const setCrop = (k, v) => setDraft((d) => ({ ...d, crop: { ...d.crop, [k]: v } }));

  const [side, setSide] = useState('front');
  const [layout, setLayout] = useState('portrait'); // 'portrait' (ID card with QR back) | 'wide'
  const [busy, setBusy] = useState('');
  const [confirm, setConfirm] = useState(null); // 'revoke' | 'all'
  const [full, setFull] = useState(false);
  const [downloadsVersion, setDownloadsVersion] = useState(0);
  const [picked, setPicked] = useState(() => new Set()); // members ticked in the list
  const [progress, setProgress] = useState(''); // bulk download: "3 of 8"
  const pick = (ids, on) => setPicked((s) => { const n = new Set(s); ids.forEach((id) => (on ? n.add(id) : n.delete(id))); return n; });
  useEffect(() => { // someone removed from the team drops out of the selection
    setPicked((s) => { const ids = new Set(items.map((x) => x._id)); const n = new Set([...s].filter((id) => ids.has(id))); return n.size === s.size ? s : n; });
  }, [items]);

  const siteUrl = CARD_SITE; // QR codes always open the .dev site
  const preview = useDebounced(m ? {
    name: m.name, role: draft.role || m.designation, category: m.category, slug: m.slug,
    photoUrl: draft.photo?.url || m.photo?.url || null, crop: draft.crop, site: siteUrl, linkedin: m.linkedin || '', github: m.github || '',
  } : null, 60);
  const card = useCard(preview, { layout });

  const replace = (doc) => updateData((d) => ({ ...d, items: d.items.map((x) => (x._id === doc._id ? doc : x)) }));
  const run = async (what, fn) => {
    setBusy(what);
    try { await fn(); } catch (e) { toast.error(e); } finally { setBusy(''); }
  };
  const save = () => run('save', async () => { replace(await api.put(`/admin/cards/${m._id}`, draft)); toast.success('Card design saved'); });
  const issue = () => run('issue', async () => {
    if (dirty) replace(await api.put(`/admin/cards/${m._id}`, draft));
    const doc = await api.post(`/admin/cards/${m._id}/issue`);
    replace(doc);
    toast.success(`Card ${doc.card.id} issued to ${doc.name}`);
  });
  const revoke = () => run('revoke', async () => { replace(await api.post(`/admin/cards/${m._id}/revoke`)); setConfirm(null); toast.success('Card revoked. Their page on the website now says so and shows them as unverified.'); });
  const issueAll = () => run('all', async () => { const r = await api.post('/admin/cards/issue-all'); setConfirm(null); reload(); toast.success(`${r.issued} card${r.issued === 1 ? '' : 's'} issued`); });
  const download = () => run('download', async () => {
    await card.download(`${m.slug}-mlsa-${layout === 'wide' ? 'wide-card' : 'id-card'}.jpg`);
    try { replace(await api.post(`/admin/cards/${m._id}/downloads`, { layout })); } catch { /* the file is saved; the log can miss one */ }
    setDownloadsVersion((n) => n + 1);
  });

  // Bulk: issue cards to everyone ticked who doesn't have one yet
  const issueSelected = () => run('bulk-issue', async () => {
    const r = await api.post('/admin/cards/issue-selected', { ids: [...picked] });
    reload();
    const notes = [r.skipped.already && `${r.skipped.already} already issued`, r.skipped.revoked && `${r.skipped.revoked} revoked (reactivate one by one)`, r.skipped.hidden && `${r.skipped.hidden} hidden from the Team page`].filter(Boolean);
    toast.success(`${r.issued} card${r.issued === 1 ? '' : 's'} issued${notes.length ? `. Skipped: ${notes.join(', ')}` : ''}`);
  });
  // Bulk: every ticked card in the current layout, using each member's saved card design, in one ZIP
  const downloadSelected = () => run('bulk-download', async () => {
    const list = items.filter((x) => picked.has(x._id));
    const kind = layout === 'wide' ? 'wide-card' : 'id-card';
    const files = [];
    for (const [i, x] of list.entries()) {
      setProgress(`${i + 1} of ${list.length}`);
      // eslint-disable-next-line no-await-in-loop
      const blob = await cardFile({
        name: x.name, role: x.card?.role || x.designation, category: x.category, slug: x.slug,
        photoUrl: x.card?.photo?.url || x.photo?.url || null, crop: { ...NO_CROP, ...(x.card?.crop || {}) }, linkedin: x.linkedin || '', github: x.github || '',
      }, layout);
      // eslint-disable-next-line no-await-in-loop
      files.push({ name: `${x.slug}-mlsa-${kind}.jpg`, data: new Uint8Array(await blob.arrayBuffer()) });
    }
    saveBlob(makeZip(files), `mlsa-${kind}s-${files.length}.zip`);
    await Promise.all(list.map((x) => api.post(`/admin/cards/${x._id}/downloads`, { layout }).catch(() => null))); // each one shows under "Downloaded by"
    reload(); setDownloadsVersion((n) => n + 1);
    toast.success(`${files.length} card${files.length === 1 ? '' : 's'} downloaded as one ZIP`);
  }).finally(() => setProgress(''));
  // Ticked members: actions sit in the page header, next to "Issue cards for everyone", so the list keeps its room
  const bulkActions = picked.size > 0 && (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-semibold text-slate-500">{picked.size} selected</span>
      <Button onClick={issueSelected} loading={busy === 'bulk-issue'} disabled={!!busy}><BadgeCheck className="h-4 w-4" />Issue selected</Button>
      <Button variant="secondary" onClick={downloadSelected} loading={busy === 'bulk-download'} disabled={!!busy}
        title={`Downloads the selected ${layout === 'wide' ? 'wide cards' : 'ID cards'} as one ZIP (switch layout above the card)`}>
        <Download className="h-4 w-4" />{busy === 'bulk-download' && progress ? `Drawing ${progress}` : 'Download selected'}
      </Button>
      <Button variant="ghost" onClick={() => setPicked(new Set())} disabled={!!busy}>Clear</Button>
    </div>
  );

  const waiting = items.filter((x) => x.active !== false && status(x) === 'none').length;
  const st = m ? status(m) : 'none';
  const both = layout === 'portrait' && side === 'both' && card.front && card.back;
  const shown = layout === 'portrait' && side === 'back' ? card.back : card.front;

  return (
    <>
      {header((bulkActions || waiting > 0) && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {bulkActions}
          {waiting > 0 && <Button variant="secondary" onClick={() => setConfirm('all')}><BadgeCheck className="h-4 w-4" />Issue cards for everyone ({waiting})</Button>}
        </div>
      ))}

      {error ? <ErrorState error={error} onRetry={reload} /> : loading && !data ? <Skeleton className="h-96" /> : !items.length ? (
        <div className="card p-8 text-center text-sm text-slate-500">Add people on the Team page first. Their cards appear here.</div>
      ) : (
        // Laptop width and up: three panes that fill the screen. Only the member list and the settings scroll.
        <div className="grid gap-4 lg:h-[calc(100dvh-14rem)] lg:grid-cols-[260px_minmax(0,1fr)_300px]">
          <MemberList items={items} selected={m?._id} onSelect={(id) => setSp({ m: id }, { replace: true })} picked={picked} onPick={pick} />

          {m && (
            <section className="card flex min-h-[28rem] min-w-0 flex-col lg:min-h-0">
              <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-3 py-2">
                <Seg label="Layout" value={layout} onChange={setLayout} options={[['portrait', 'ID card'], ['wide', 'Wide']]} />
                {layout === 'portrait' && <Seg label="Card side" value={side} onChange={setSide} options={[['front', 'Front'], ['back', 'Back'], ['both', 'Both']]} />}
                <div className="ml-auto flex gap-2">
                  <Button variant="ghost" size="sm" onClick={() => setFull(true)} disabled={!card.front} aria-label="View full size" title="View full size"><Maximize2 className="h-4 w-4" /></Button>
                  <Button size="sm" onClick={download} loading={busy === 'download'} disabled={!card.front}><Download className="h-4 w-4" />Download</Button>
                </div>
              </div>
              {st === 'revoked' && (
                <p className="flex items-center gap-2 border-b border-red-100 bg-red-50 px-4 py-2 text-sm text-red-700">
                  <ShieldOff className="h-4 w-4 shrink-0" />
                  <span><b>Card {m.card?.id} revoked</b>{m.card?.revokedAt ? ` on ${fmtDate(m.card.revokedAt)}` : ''}. Their page on the website says so and shows them as unverified. Reactivate to use it again.</span>
                </p>
              )}
              <div className="relative flex min-h-0 flex-1 items-center justify-center p-3">
                {card.error ? <p className="text-center text-sm text-red-600">Couldn’t draw the card: {card.error.message}</p>
                  : !shown ? <Skeleton className={layout === 'wide' ? 'aspect-[1080/1012] h-full max-h-full' : 'aspect-[1080/1700] h-full max-h-full'} />
                  : both ? (
                    // Back on the left, front on the right: the same arrangement as the downloaded image
                    <button type="button" onClick={() => setFull(true)} className="flex h-full max-h-full min-h-0 w-full items-center justify-center gap-3" aria-label="View the card full size">
                      {[[card.back, 'Back'], [card.front, 'Front']].map(([src, l]) => (
                        <img key={l} src={src} alt={`${l} of ${m.name}'s card`} className="max-h-full min-w-0 max-w-[calc(50%-0.375rem)] object-contain drop-shadow-xl" />
                      ))}
                    </button>
                  )
                  : <button type="button" onClick={() => setFull(true)} className="flex h-full max-h-full min-h-0 items-center justify-center" aria-label="View the card full size">
                      <img src={shown} alt={`${layout === 'wide' ? 'Wide card' : side === 'front' ? 'Front' : 'Back'} of ${m.name}`} className="max-h-full max-w-full object-contain drop-shadow-xl" />
                    </button>}
              </div>
              <p className="truncate border-t border-slate-100 px-4 py-1.5 text-xs text-slate-500" title={`The QR code opens ${siteUrl.replace(/\/+$/, '')}/user/${m.slug}`}>
                {layout === 'wide' ? 'Wide card' : 'Download: back left, front right'} · QR opens {siteUrl.replace(/^https?:\/\//, '').replace(/\/+$/, '')}/user/{m.slug}{dirty ? ' · unsaved changes included' : ''}
              </p>
            </section>
          )}

          {m && (
            <aside className="card thin-scroll relative min-h-0 overflow-y-auto">
              <Section title="Member">
                <p className="break-words font-display text-lg font-bold leading-tight">{m.name}</p>
                <p className="text-sm text-slate-500">{[teamGroupLabel(m.category), m.designation].filter(Boolean).join(' · ')}</p>
                <p className="text-xs text-slate-500">{DESIGN[m.category]} design</p>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                  <Badge tone={STATUS[st][0]}>{STATUS[st][1]}</Badge>
                  {m.card?.id && <span className="font-mono text-xs font-semibold">{m.card.id}</span>}
                  {st === 'revoked' ? m.card?.revokedAt && <span className="text-xs font-semibold text-red-700">revoked {fmtDate(m.card.revokedAt)}</span>
                    : m.card?.issuedAt && <span className="text-xs text-slate-500">since {fmtDate(m.card.issuedAt)}</span>}
                </div>
                {m.active === false && <p className="mt-2 text-xs text-amber-700">Hidden from the Team page. Show them again there to issue a card.</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  {st !== 'active' && <Button size="sm" onClick={issue} loading={busy === 'issue'} disabled={m.active === false}><BadgeCheck className="h-4 w-4" />{st === 'revoked' ? 'Reactivate' : 'Issue card'}</Button>}
                  {st === 'active' && <Button size="sm" variant="secondary" onClick={() => setConfirm('revoke')}><ShieldOff className="h-4 w-4" />Revoke</Button>}
                  {m.active !== false && <a className="btn btn-ghost btn-sm" href={`/user/${m.slug}`} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" />Profile</a>}
                </div>
                <MemberDownloads key={m._id} memberId={m._id} version={downloadsVersion} />
              </Section>

              <Section title="Text">
                <label className="label" htmlFor="card-role">Role on the card</label>
                <input id="card-role" className="input" maxLength={60} value={draft.role} placeholder={m.designation} onChange={(e) => setDraft((d) => ({ ...d, role: e.target.value }))} />
                <p className="mt-1 text-xs text-slate-500">Empty uses their designation.</p>
              </Section>

              <Section title="Photo" action={!same(draft.crop, NO_CROP) && <button type="button" className="inline-flex items-center gap-1 text-xs font-semibold text-azure" onClick={() => setDraft((d) => ({ ...d, crop: { ...NO_CROP } }))}><RotateCcw className="h-3 w-3" />Reset</button>}>
                <ImageField compact folder="team" value={draft.photo} onChange={(v) => setDraft((d) => ({ ...d, photo: v }))} />
                <p className="mb-3 mt-1 text-xs text-slate-500">{draft.photo ? 'A photo just for the card.' : 'Using their Team page photo.'}</p>
                <div className="space-y-2.5">
                  <Slider label="Zoom" value={draft.crop.zoom} min={1} max={3} step={0.01} onChange={(v) => setCrop('zoom', v)} show={(v) => `${Math.round(v * 100)}%`} />
                  <Slider label="Left / right" value={draft.crop.x} min={-1} max={1} step={0.01} onChange={(v) => setCrop('x', v)} show={(v) => Math.round(v * 100)} />
                  <Slider label="Up / down" value={draft.crop.y} min={-1} max={1} step={0.01} onChange={(v) => setCrop('y', v)} show={(v) => Math.round(v * 100)} />
                  <Slider label="Brightness" value={draft.crop.brightness} min={-50} max={50} onChange={(v) => setCrop('brightness', v)} />
                  <Slider label="Contrast" value={draft.crop.contrast} min={-50} max={50} onChange={(v) => setCrop('contrast', v)} />
                  <Slider label="Saturation" value={draft.crop.saturation} min={-100} max={100} onChange={(v) => setCrop('saturation', v)} />
                </div>
              </Section>

              {dirty && (
                <div className="sticky bottom-0 flex justify-end gap-2 border-t border-slate-100 bg-white/95 px-5 py-3 backdrop-blur">
                  <Button variant="ghost" size="sm" onClick={() => setDraft(draftOf(m))}>Undo</Button>
                  <Button size="sm" onClick={save} loading={busy === 'save'}>Save design</Button>
                </div>
              )}

              <Downloads version={downloadsVersion} onNew={reload} />
            </aside>
          )}
        </div>
      )}

      {full && m && card.front && <FullView card={card} layout={layout} name={m.name} onClose={() => setFull(false)} onDownload={download} busy={busy === 'download'} />}

      <Confirm open={confirm === 'revoke'} title="Revoke this card?" danger confirmLabel="Revoke card" loading={busy === 'revoke'} onClose={() => setConfirm(null)} onConfirm={revoke}
        message={`${m?.name}'s page on the website (where the card's QR code goes) will say the card was revoked, with the date and time, and show them as unverified. You can reactivate it later with the same ID.`} />
      <Confirm open={confirm === 'all'} title={`Issue ${waiting} card${waiting === 1 ? '' : 's'}?`} danger={false} confirmLabel="Issue cards" loading={busy === 'all'} onClose={() => setConfirm(null)} onConfirm={issueAll}
        message="Every visible member without a card gets one with a new ID. Revoked cards stay revoked." />
    </>
  );
}

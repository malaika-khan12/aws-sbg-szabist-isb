import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Save } from 'lucide-react';
import { api } from '../lib/api.js';
import { useApi } from '../lib/hooks.js';
import { useAuth } from '../lib/auth.jsx';
import { useToast } from '../lib/toast.jsx';
import { Badge, Button, ErrorState, Skeleton } from '../components/ui.jsx';
import { fmtDateTime } from '../lib/format.js';
import { FormFields, setIn } from '../components/Form.jsx';
import { PageHeader } from './AdminLayout.jsx';
import { RecruitmentStatus } from './Recruitment.jsx';

const ICONS = ['code', 'cloud', 'users', 'lightbulb', 'trophy', 'book', 'rocket', 'cpu'].map((v) => ({ value: v, label: v }));

function SectionForm({ section, fields, data, onSaved, normalize = (x) => x, note }) {
  const toast = useToast();
  const [val, setVal] = useState(data || {});
  const [busy, setBusy] = useState(false);
  useEffect(() => setVal(data || {}), [data]);
  const save = async () => {
    setBusy(true);
    try { await api.put(`/admin/settings/${section}`, normalize(val)); toast.success('Settings saved — the website is updated'); onSaved(); }
    catch (e) { toast.error(e); } finally { setBusy(false); }
  };
  return (
    <div className="card p-5">
      {note && <p className="mb-4 rounded-lg bg-azure-50 px-3 py-2 text-sm text-azure-700">{note}</p>}
      <FormFields fields={fields} value={val} onChange={(n, v) => setVal((c) => setIn(c, n, v))} />
      <div className="mt-5 flex justify-end"><Button loading={busy} onClick={save}><Save className="h-4 w-4" />Save {section} settings</Button></div>
    </div>
  );
}

function WebsiteStatus() {
  const { data: st } = useApi('/admin/settings/status');
  const Row = ({ title, sub, right }) => (
    <div className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
      <div className="min-w-0"><p className="truncate font-semibold">{title}</p><p className="truncate text-xs text-slate-500">{sub}</p></div>{right}
    </div>
  );
  return (
    <section className="card mb-5">
      <h2 className="border-b border-slate-100 px-4 py-3 font-display text-base font-bold">Website status</h2>
      {st ? (
        <div className="divide-y divide-slate-100">
          <Row title="Database" sub="MongoDB connection" right={<Badge tone={st.database === 'connected' ? 'green' : 'red'}>{st.database}</Badge>} />
          <Row title="Media storage" sub={st.mediaStorage === 'Cloudinary' ? 'Images are stored on Cloudinary' : 'Images are stored in the database'} right={<Badge tone="green">{st.mediaStorage === 'Cloudinary' ? 'Cloudinary' : 'working'}</Badge>} />
          <Row title="Published events" sub="Visible on the public site" right={<b className="text-sm">{st.publishedEvents}</b>} />
          <Row title="Settings last updated" sub={fmtDateTime(st.settingsUpdatedAt)} />
        </div>
      ) : <Skeleton className="m-4 h-24" />}
    </section>
  );
}

export default function Settings() {
  const { can } = useAuth();
  const [sp, setSp] = useSearchParams();
  const tabs = [['general', 'General'], ['homepage', 'Homepage'], ['community', 'Community'], ['social', 'Social media'], ['seo', 'SEO'], ...(can('recruitment') ? [['recruitment', 'Recruitment']] : [])];
  const tab = tabs.some(([k]) => k === sp.get('tab')) ? sp.get('tab') : 'general';
  const { data, loading, error, reload } = useApi('/admin/settings');
  const events = useApi('/admin/events', { limit: 100, sort: '-date' }, { skip: !can('events') });
  const published = (events.data?.items || []).filter((e) => e.status === 'published');
  const opt = (list) => list.map((e) => ({ value: e._id, label: e.title }));

  const props = { data: data?.[tab], onSaved: reload };
  return (
    <>
      <PageHeader title="Website settings" subtitle="Changes go live on the public site as soon as you save." />
      <div className="mb-5 flex gap-1 overflow-x-auto border-b border-slate-200" role="tablist">
        {tabs.map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setSp({ tab: k })}
            className={`whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold ${tab === k ? 'border-azure text-azure' : 'border-transparent text-slate-500 hover:text-ink'}`}>{l}</button>
        ))}
      </div>
      {error ? <div className="card"><ErrorState error={error} onRetry={reload} /></div> : loading && !data ? <Skeleton className="h-72 w-full" /> : (
        <>
          {tab === 'general' && <WebsiteStatus />}
          {tab === 'general' && <SectionForm section="general" {...props} fields={[
            { name: 'websiteName', label: 'Website name' }, { name: 'chapterName', label: 'Chapter name' }, { name: 'universityName', label: 'University name' },
            { name: 'contactEmail', label: 'Contact email', type: 'email' },
            { name: 'siteUrl', label: 'Site address', placeholder: 'https://www.aws-sbg-szabist.vercel.app', help: 'The public website address. Membership card QR codes always open https://www.aws-sbg-szabist.vercel.app/user/<member>, whatever is set here.' },
            { name: 'logo', label: 'Website logo', type: 'image', folder: 'general' }, { name: 'favicon', label: 'Favicon', type: 'image', folder: 'general' },
          ]} />}
          {tab === 'homepage' && <SectionForm section="homepage" {...props} normalize={(v) => ({ ...v, featuredEvent: v.featuredEvent || '' })} fields={[
            { name: 'hero.heading', label: 'Hero heading', span: 2 }, { name: 'hero.description', label: 'Hero description', type: 'textarea', rows: 3 },
            { name: 'hero.primaryCta.text', label: 'Primary button text' }, { name: 'hero.primaryCta.url', label: 'Primary button link', help: 'e.g. /events or a full URL' },
            { name: 'hero.secondaryCta.text', label: 'Secondary button text' }, { name: 'hero.secondaryCta.url', label: 'Secondary button link' },
            { name: 'featuredEvent', label: 'Featured event (hero ticket)', type: 'select', allowEmpty: true, emptyLabel: 'Automatic — next upcoming event', options: opt(published.filter((e) => e.phase === 'upcoming')), span: 2 },
            { name: 'about.title', label: 'About title' }, { name: 'about.image', label: 'About image', type: 'image', folder: 'general' },
            { name: 'about.body', label: 'About text', type: 'textarea', rows: 5 },
            { name: 'whatWeDo', label: 'What we do cards', type: 'list', addLabel: 'Add card', fields: [{ name: 'title', label: 'Title' }, { name: 'icon', label: 'Icon', type: 'select', options: ICONS }, { name: 'description', label: 'Description', type: 'textarea', rows: 2 }] },
            { name: 'stats', label: 'Statistics', type: 'list', addLabel: 'Add statistic', fields: [{ name: 'value', label: 'Value (e.g. 1,200+)' }, { name: 'label', label: 'Label' }] },
            { name: 'highlights', label: 'Past event highlights', type: 'multiselect', options: opt(published.filter((e) => e.phase === 'completed')) },
            { name: 'communityCta.heading', label: 'Community CTA heading' }, { name: 'communityCta.buttonText', label: 'Community button text' },
            { name: 'communityCta.text', label: 'Community CTA text', type: 'textarea', rows: 2 },
            { name: 'footer.text', label: 'Footer text', type: 'textarea', rows: 2 },
            { name: 'footer.links', label: 'Footer links', type: 'list', addLabel: 'Add link', fields: [{ name: 'text', label: 'Text' }, { name: 'url', label: 'URL' }] },
          ]} />}
          {tab === 'community' && <SectionForm section="community" {...props} note="The WhatsApp link is stored once — every “Join community” button on the website uses it." normalize={(v) => ({ ...v, memberCount: v.memberCount === '' || v.memberCount == null ? null : Number(v.memberCount) })} fields={[
            { name: 'whatsappUrl', label: 'WhatsApp community invite URL', span: 2 }, { name: 'qrCode', label: 'Community QR code', type: 'image', folder: 'community' },
            { name: 'memberCount', label: 'Community members', type: 'number', min: 0, help: 'Shown only if you enter a verified number.' },
            { name: 'description', label: 'Community description', type: 'textarea', rows: 3 }, { name: 'rules', label: 'Community rules', type: 'textarea', rows: 5 },
          ]} />}
          {tab === 'social' && <SectionForm section="social" {...props} fields={[
            { name: 'instagram', label: 'Instagram URL' }, { name: 'linkedin', label: 'LinkedIn URL' }, { name: 'facebook', label: 'Facebook URL' },
            { name: 'github', label: 'GitHub URL' }, { name: 'twitter', label: 'X / Twitter URL' }, { name: 'youtube', label: 'YouTube URL' },
            { name: 'other', label: 'Other links', type: 'list', addLabel: 'Add link', fields: [{ name: 'label', label: 'Label' }, { name: 'url', label: 'URL' }] },
          ]} />}
          {tab === 'seo' && <SectionForm section="seo" {...props} fields={[
            { name: 'metaTitle', label: 'Meta title', span: 2 }, { name: 'metaDescription', label: 'Meta description', type: 'textarea', rows: 3 }, { name: 'ogImage', label: 'Social sharing image', type: 'image', folder: 'general' },
          ]} />}
          {tab === 'recruitment' && <RecruitmentStatus />}
        </>
      )}
    </>
  );
}

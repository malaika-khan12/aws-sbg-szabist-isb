import { Handshake } from 'lucide-react';
import CrudPage from '../components/CrudPage.jsx';
import { Badge, Empty } from '../components/ui.jsx';
import { img } from '../lib/format.js';
import { PageHeader } from './AdminLayout.jsx';

export default function Sponsors() {
  return (
    <>
      <PageHeader title="Sponsors & partners" subtitle="Active sponsors appear on the homepage and the Sponsors page." />
      <CrudPage endpoint="/admin/sponsors" noun="Sponsor" searchPlaceholder="Search sponsors…"
        defaults={{ name: '', description: '', logo: null, website: '', socials: { linkedin: '', twitter: '', facebook: '', instagram: '' }, category: 'partner', order: 0, active: true }}
        empty={<Empty icon={Handshake} title="No sponsors yet" text="Add a sponsor with its logo and it shows up on the website right away." />}
        columns={[
          { key: 'name', label: 'Sponsor', render: (s) => (
            <div className="flex items-center gap-3"><div className="grid h-10 w-14 place-items-center overflow-hidden rounded border border-slate-200 p-1" style={{ background: '#fff' }} /* logos are made for white, dark mode too */>{s.logo?.url && <img src={img(s.logo.url, 120)} alt="" className="max-h-full max-w-full object-contain" />}</div><span className="font-semibold">{s.name}</span></div>) },
          { key: 'website', label: 'Website', render: (s) => s.website ? <a className="text-azure" href={s.website} target="_blank" rel="noreferrer">{s.website.replace(/^https?:\/\//, '')}</a> : '—' },
          { key: 'order', label: 'Order' },
          { key: 'active', label: 'Status', render: (s) => <Badge status={s.active ? 'active' : 'inactive'}>{s.active ? 'Active' : 'Disabled'}</Badge> },
        ]}
        fields={[
          { name: 'name', label: 'Company name', required: true }, // no tiers: everyone is listed as a sponsor/partner
          { name: 'logo', label: 'Logo', type: 'image', folder: 'sponsors' },
          { name: 'icon', label: 'Strip icon (logo only, no name)', type: 'image', folder: 'sponsors', help: 'Shown in the small scrolling tiles next to the name. Leave empty to use the logo.' },
          { name: 'logoFill', label: 'Logo tile', type: 'checkbox', checkLabel: 'Logo fills its tile (no white border; for logos with a coloured background)' },
          { name: 'order', label: 'Display order', type: 'number' },
          { name: 'website', label: 'Website' }, { name: 'active', label: 'Visibility', type: 'checkbox', checkLabel: 'Enabled (shown on the website)' },
          { name: 'description', label: 'Description', type: 'textarea', rows: 3 },
          { name: 'socials.linkedin', label: 'LinkedIn' }, { name: 'socials.twitter', label: 'Twitter / X' },
          { name: 'socials.facebook', label: 'Facebook' }, { name: 'socials.instagram', label: 'Instagram' },
        ]} />
    </>
  );
}

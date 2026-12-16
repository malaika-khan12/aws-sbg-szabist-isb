import { useAuth } from '../lib/auth.jsx';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, Save } from 'lucide-react';
import { api } from '../lib/api.js';
import { useApi } from '../lib/hooks.js';
import { useToast } from '../lib/toast.jsx';
import { Badge, Button, ErrorState, Skeleton } from '../components/ui.jsx';
import { FormFields, setIn } from '../components/Form.jsx';
import { PageHeader } from './AdminLayout.jsx';

const CATEGORIES = ['workshop', 'hackathon', 'seminar', 'bootcamp', 'competition', 'meetup', 'webinar', 'other'];
const person = (extra = []) => [
  { name: 'name', label: 'Name' }, { name: 'title', label: 'Title / role' }, { name: 'organization', label: 'Organization' }, { name: 'linkedin', label: 'LinkedIn URL' },
  { name: 'bio', label: 'Bio', type: 'textarea', rows: 2 }, { name: 'photo', label: 'Photo', type: 'image', folder: 'team', compact: true, editable: true }, ...extra,
];

const BLANK = {
  title: '', slug: '', category: 'workshop', status: 'draft', phase: 'upcoming', date: '', startTime: '', endTime: '', venue: '', description: '',
  poster: null, banner: null, gallery: [], agenda: [], speakers: [], judges: [], mentors: [], sponsors: [], organisers: [], extraInfo: '', submissionLink: '',
  externalLinks: [], winners: [], recap: '', certificates: '', fee: '', earlyFee: '', earlyUntil: '', isTeamEvent: false, teamSize: { min: 1, max: 4 },
  registration: { enabled: false, opensAt: '', closesAt: '', maxParticipants: 0, waitlistEnabled: false, seatsFilled: '' },
};

function Section({ title, hint, children }) {
  return (
    <section className="card p-5">
      <h2 className="font-display text-base font-bold">{title}</h2>
      {hint && <p className="mb-4 text-sm text-slate-500">{hint}</p>}
      <div className={hint ? '' : 'mt-4'}>{children}</div>
    </section>
  );
}

export default function EventEditor() {
  const { id } = useParams();
  const isNew = id === 'new';
  const nav = useNavigate();
  const toast = useToast();
  const { data, loading, error, reload } = useApi(`/admin/events/${id}`, undefined, { skip: isNew });
  const { can } = useAuth();
  const sponsors = useApi('/admin/sponsors', { limit: 100 }, { skip: !can('sponsors') });
  const team = useApi('/public/team'); // the core team, for "Who made this happen"
  const [ev, setEv] = useState(BLANK);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data) setEv({ ...BLANK, ...data, sponsors: (data.sponsors || []).map((s) => s._id || s), organisers: (data.organisers || []).map((m) => m._id || m), teamSize: { ...BLANK.teamSize, ...data.teamSize }, registration: { ...BLANK.registration, ...data.registration, seatsFilled: data.registration?.seatsFilled ?? '' } });
  }, [data]);

  const set = (name, v) => setEv((cur) => setIn(cur, name, v));
  const sponsorOptions = (sponsors.data?.items || []).map((s) => ({ value: s._id, label: s.name }));
  const organiserOptions = (team.data?.groups || []).flatMap((g) => g.members.map((m) => ({ value: m._id, label: `${m.name} · ${m.designation ? `${m.designation}, ` : ''}${g.label}` })));

  const save = async (overrides = {}) => {
    const body = { ...ev, ...overrides };
    if (!body.title.trim() || !body.date) { toast.error('Add a title and a date first.'); return; }
    body.registration = { ...body.registration, maxParticipants: Number(body.registration.maxParticipants) || 0 };
    body.teamSize = { min: Number(body.teamSize.min) || 1, max: Number(body.teamSize.max) || 1 };
    if (!body.slug) delete body.slug;
    setSaving(true);
    try {
      if (isNew) { const created = await api.post('/admin/events', body); toast.success('Event created'); nav(`/admin/events/${created._id}`, { replace: true }); }
      else { await api.put(`/admin/events/${id}`, body); toast.success(overrides.status === 'published' ? 'Event published' : overrides.status === 'draft' ? 'Event unpublished' : 'Event saved'); reload(); }
    } catch (e) { toast.error(e); } finally { setSaving(false); }
  };

  if (!isNew && error) return <div className="card"><ErrorState error={error} onRetry={reload} /></div>;
  if (!isNew && loading && !data) return <div className="space-y-4"><Skeleton className="h-10 w-64" /><Skeleton className="h-64 w-full" /></div>;

  const F = (fields) => <FormFields fields={fields} value={ev} onChange={set} />;
  const published = ev.status === 'published';

  return (
    <>
      <Link to="/admin/events" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-slate-500 hover:text-ink"><ArrowLeft className="h-4 w-4" />All events</Link>
      <PageHeader title={isNew ? 'New event' : ev.title || 'Edit event'}
        subtitle={isNew ? 'Saved as a draft until you publish it.' : <span className="flex items-center gap-2"><Badge status={ev.status}>{ev.status}</Badge><Badge status={ev.registrationStatus || 'closed'}>registration {ev.registrationStatus || 'closed'}</Badge>{ev.seatsLeft != null && <span>{ev.seatsLeft} seats left</span>}</span>}
        actions={<>
          {!isNew && published && ev.slug && <a className="btn btn-secondary" href={`/events/${ev.slug}`} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" />View on site</a>}
          <Button variant="secondary" loading={saving} onClick={() => save(published ? { status: 'draft' } : {})}>{published ? 'Unpublish' : 'Save draft'}</Button>
          <Button loading={saving} onClick={() => save(published ? {} : { status: 'published' })}><Save className="h-4 w-4" />{published ? 'Save changes' : 'Publish'}</Button>
        </>} />

      <div className="space-y-5">
        <Section title="Basics">
          {F([
            { name: 'title', label: 'Title', span: 2, required: true }, { name: 'slug', label: 'URL slug', help: 'Leave empty to generate from the title.' },
            { name: 'category', label: 'Category', type: 'select', options: CATEGORIES },
            { name: 'date', label: 'Date', type: 'datetime' }, { name: 'phase', label: 'Event is', type: 'select', options: [{ value: 'upcoming', label: 'Upcoming' }, { value: 'completed', label: 'Completed' }] },
            { name: 'startTime', label: 'Start time', type: 'time' }, { name: 'endTime', label: 'End time', type: 'time' },
            { name: 'venue', label: 'Venue', span: 2 }, { name: 'description', label: 'Description', type: 'textarea', rows: 6 },
          ])}
        </Section>

        <Section title="Poster, banner & gallery">
          {F([{ name: 'poster', label: 'Poster', type: 'image', folder: 'posters' }, { name: 'banner', label: 'Banner', type: 'image', folder: 'banners' }, { name: 'gallery', label: 'Gallery images', type: 'images', folder: 'gallery' }])}
        </Section>

        <Section title="Registration" hint="Status updates automatically: open, closed, full or upcoming. When the event is full, new sign-ups are rejected or added to the waitlist.">
          {!isNew && <p className="mb-3 rounded-lg bg-slate-50 px-3 py-2 text-sm">Confirmed: <b>{ev.counts?.confirmed || 0}</b> · Waitlisted: <b>{ev.counts?.waitlisted || 0}</b> · <Link className="font-semibold text-azure" to={`/admin/registrations?event=${id}`}>View participants</Link></p>}
          {F([
            { name: 'registration.enabled', label: 'Registration', type: 'checkbox', checkLabel: 'Registration is enabled', span: 2 },
            { name: 'registration.opensAt', label: 'Opens at (optional)', type: 'datetime' }, { name: 'registration.closesAt', label: 'Closes at', type: 'datetime' },
            { name: 'registration.maxParticipants', label: 'Maximum participants', type: 'number', min: 0, help: '0 means unlimited.' },
            { name: 'registration.seatsFilled', label: 'Seats filled (Google Form)', type: 'number', min: 0, help: 'Enter the Google Form sign-up count to track capacity. Leave empty to count sign-ups made on this site.' },
            { name: 'registration.waitlistEnabled', label: 'Waitlist', type: 'checkbox', checkLabel: 'Add people to a waitlist when full' },
            { name: 'isTeamEvent', label: 'Team event', type: 'checkbox', checkLabel: 'Competition / team registration (team name, leader, members, project)' },
            ...(ev.isTeamEvent ? [{ name: 'teamSize.min', label: 'Min team size (incl. leader)', type: 'number', min: 1 }, { name: 'teamSize.max', label: 'Max team size (incl. leader)', type: 'number', min: 1 }] : []),
            { name: 'submissionLink', label: 'Project submission link', type: 'text' },
            { name: 'externalLinks', label: 'External links (Google Form, Devpost…)', type: 'list', addLabel: 'Add link', fields: [{ name: 'label', label: 'Label' }, { name: 'url', label: 'URL' }] },
          ])}
        </Section>

        <Section title="Agenda, speakers, judges & mentors">
          {F([
            { name: 'agenda', label: 'Agenda', type: 'list', addLabel: 'Add agenda item', fields: [{ name: 'time', label: 'Time' }, { name: 'title', label: 'Title' }, { name: 'description', label: 'Description', type: 'textarea', rows: 2 }] },
            { name: 'speakers', label: 'Speakers', type: 'list', addLabel: 'Add speaker', fields: person() },
            { name: 'judges', label: 'Judges', type: 'list', addLabel: 'Add judge', fields: person() },
            { name: 'mentors', label: 'Mentors', type: 'list', addLabel: 'Add mentor', fields: person() },
            { name: 'sponsors', label: 'Event sponsors', type: 'multiselect', options: sponsorOptions },
            { name: 'organisers', label: 'Organised by (core team)', type: 'multiselect', options: organiserOptions, help: 'Shown on the event page under "The team behind this event", with their photos and profile links.' },
          ])}
        </Section>

        <Section title="More information, results & recap">
          {F([
            { name: 'extraInfo', label: 'Event-specific information', type: 'textarea', rows: 4, help: 'Rules, requirements, what to bring…' },
            { name: 'certificates', label: 'Certificates', type: 'textarea', rows: 2 },
            { name: 'fee', label: 'Fee', help: 'The normal price, e.g. “PKR 400”. Leave empty for free events. With a fee, the registration form asks everyone for a payment receipt.' },
            { name: 'earlyFee', label: 'Early-bird fee (optional)', help: 'e.g. “PKR 300”. Charged and shown until the time below, then the site switches to the normal fee on its own.' },
            { name: 'earlyUntil', label: 'Early bird ends at', type: 'datetime', help: 'e.g. 17 Dec, 11:59 PM. People see “PKR 300 early bird until 17 Dec, then PKR 400”.' },
            { name: 'paymentInfo', label: 'Where to pay', type: 'textarea', rows: 3, help: 'Shown on the registration form when there is a fee: the bank or JazzCash/Easypaisa account title and number.' },
            { name: 'winners', label: 'Winners & results', type: 'list', addLabel: 'Add winner', fields: [{ name: 'position', label: 'Position (e.g. 1st)' }, { name: 'name', label: 'Name / team' }, { name: 'project', label: 'Project' }] },
            { name: 'recap', label: 'Event recap', type: 'textarea', rows: 5 },
          ])}
        </Section>
      </div>
    </>
  );
}

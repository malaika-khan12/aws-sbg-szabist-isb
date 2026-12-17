import { fmtDate } from '../lib/format.js';
import { BtnLink, JoinLink, Plate, Sky } from './ui.jsx';

export const TEAMS = [
  ['technical', 'Technical Team', 'Builds workshop content and helps peers learn cloud, AI and software by doing.'],
  ['events', 'Events Team', 'Plans and runs workshops, talks and hackathons from the first idea to the last guest.'],
  ['operations', 'Operations Team', 'Keeps the chapter running: planning, logistics and day-to-day coordination.'],
  ['outreach', 'Outreach Team', 'Connects the chapter with speakers, sponsors, partners and other campuses.'],
  ['media', 'Media Team', "Design, photography and social content that tell the chapter's story."],
];

/** Members per team from the live roster, and everyone together */
export const LEADERSHIP = ['leadership', 'lead', 'vice_president', 'executive'];
// Someone with two roles (one entry per team) is still one person: count names, not entries
const personKey = (m) => String(m.name || m._id).toLowerCase().replace(/\s+/g, ' ').trim();

export function teamCounts(team) {
  const groups = team?.groups || [];
  const out = {
    total: new Set(groups.flatMap((g) => g.members.map(personKey))).size,
    teams: groups.filter((g) => !LEADERSHIP.includes(g.category) && g.members.length).length,
  };
  groups.forEach((g) => { out[g.category] = g.members.length; });
  return out;
}

/** "12 Jan 2027 · 4 PM · Room 301" */
export const eventWhen = (ev) => [fmtDate(ev.date), ev.startTime, ev.venue].filter(Boolean).join(' · ');

export const STATUS = { open: 'REGISTER', full: 'FULL', upcoming: 'SOON', closed: 'CLOSED' };

/** "Insert coin": the closing call to join, over the pixel hills */
export function JoinSection() {
  return (
    <section className="eb-join" aria-labelledby="join-title">
      <Sky seed={23} stars={36} clouds={[[20, 1, 90, -40]]} />
      <div className="eb-wrap">
        <div className="eb-join-copy">
          <Plate lg>INSERT COIN</Plate>
          <h2 id="join-title" className="eb-h2">Come build<br />with us.</h2>
          <p className="eb-lead">Open to SZABIST students of every degree and experience level. Join the community to hear about events first.</p>
          <div className="eb-actions">
            <JoinLink>Join the community →</JoinLink>
            <BtnLink to="/apply" kind="ghost">Join the core team</BtnLink>
          </div>
        </div>
      </div>
      <div className="eb-join-band" aria-hidden="true" />
    </section>
  );
}

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApi, useDebounced } from '../lib/hooks.js';
import { img, label } from '../lib/format.js';
import { JoinLink, PageHero, Steps, Titlebar } from './ui.jsx';
import { JoinSection, STATUS, eventWhen } from './parts.jsx';

const CATS = ['workshop', 'hackathon', 'seminar', 'bootcamp', 'competition', 'meetup', 'webinar', 'other'];
const yearOf = (d) => new Date(d).toLocaleDateString('en-GB', { year: 'numeric', timeZone: 'Asia/Karachi' });

function Stage({ ev, n }) {
  const poster = ev.poster?.url || ev.banner?.url;
  return (
    <Link to={`/events/${ev.slug}`} className="eb-stage" data-r>
      <Titlebar label={`STAGE ${n}`} />
      <div className={`eb-stage-poster${poster ? '' : ' eb-empty'}`}>
        <img referrerPolicy="no-referrer" src={poster ? img(poster, 800) : '/eb/sbg.svg'} alt="" loading={n > 3 ? 'lazy' : 'eager'} />
      </div>
      <div className="eb-stage-body">
        <p className="eb-stage-label">{label(ev.category).toUpperCase() || 'EVENT'}</p>
        <h3>{ev.title}</h3>
        <p className="eb-when">{eventWhen(ev)}</p>
        <div className="eb-stage-foot"><span className="eb-btn eb-btn-primary eb-btn-sm" aria-hidden="true">View stage →</span><span className="eb-status">{STATUS[ev.registrationStatus] || 'CLOSED'}</span></div>
      </div>
    </Link>
  );
}

function Locked({ n }) {
  return (
    <article className="eb-stage eb-locked" data-r>
      <Titlebar label={`STAGE ${n}`} />
      <div className="eb-stage-body">
        <p className="eb-stage-label">LOCKED</p>
        <h3>Stage locked</h3>
        <p className="eb-when">Opens when the team publishes the next event.</p>
        <div className="eb-stage-foot"><span className="eb-status">LOCKED</span></div>
      </div>
    </article>
  );
}

function Planned() {
  return (
    <article className="eb-stage" data-r>
      <Titlebar label="UPCOMING" />
      <div className="eb-stage-body">
        <p className="eb-stage-label">NEXT EVENT</p>
        <h3>Something is being planned</h3>
        <p className="eb-when">Join the community to hear first.</p>
        <div className="eb-stage-foot"><JoinLink sm>Join community</JoinLink><span className="eb-status">SOON</span></div>
      </div>
    </article>
  );
}

/** Past events as a log, newest first, grouped by year */
function Log({ items }) {
  const years = [];
  items.forEach((ev) => {
    const y = yearOf(ev.date);
    if (years.at(-1)?.year !== y) years.push({ year: y, events: [] });
    years.at(-1).events.push(ev);
  });
  return years.map(({ year, events }) => (
    <section key={year} aria-label={`Events in ${year}`}>
      <h2 className="eb-year">{year}</h2>
      <ol className="eb-log">
        {events.map((ev, i) => {
          const poster = ev.poster?.url || ev.banner?.url;
          return (
            <li key={ev._id} data-r>
              <Link to={`/events/${ev.slug}`}>
                <div className="eb-thumb">{poster && <img referrerPolicy="no-referrer" src={img(poster, 300)} alt="" loading={i > 3 ? 'lazy' : 'eager'} />}</div>
                <div>
                  <h3>{ev.title}</h3>
                  <p>{[eventWhen(ev), label(ev.category)].filter(Boolean).join(' · ')}</p>
                </div>
                <span className="eb-status">CLEARED</span>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  ));
}

export default function EventsPage() {
  const [phase, setPhase] = useState('upcoming');
  const [category, setCategory] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const dq = useDebounced(q);
  const past = phase === 'completed';
  const { data, loading, error, reload } = useApi('/public/events', { phase, category, q: dq, page: past ? 1 : page, limit: past ? 60 : 9 });
  const items = data?.items || [];
  const filtered = Boolean(category || dq);
  const pick = (p) => { setPhase(p); setPage(1); };

  // a short list of upcoming stages is topped up with locked ones, so the row always reads as a level select
  const locked = !past && !filtered && page === 1 ? Math.max(0, 3 - Math.max(items.length, 1)) : 0;

  return (
    <>
      <PageHero plate="LEVEL SELECT" title="Pick your next stage." intro="Workshops, hackathons and talks for students. New stages unlock as soon as the team publishes them." />

      <section className="eb-section eb-dark eb-tight" aria-label={past ? 'Past events' : 'Upcoming events'}>
        <div className="eb-wrap">
          <div className="eb-toolbar">
            <div className="eb-seg" role="tablist" aria-label="Which events">
              {[['upcoming', 'UPCOMING'], ['completed', 'PAST']].map(([k, l]) => (
                <button key={k} type="button" role="tab" aria-selected={phase === k} onClick={() => pick(k)}>{l}</button>
              ))}
            </div>
            <select className="eb-select" value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }} aria-label="Category">
              <option value="">All categories</option>
              {CATS.map((c) => <option key={c} value={c}>{label(c)}</option>)}
            </select>
            <input className="eb-input" type="search" placeholder="Search events…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Search events" />
          </div>

          {error ? (
            <div className="eb-empty-box" role="alert"><span>We couldn't load events just now.</span><button type="button" className="eb-btn eb-btn-ghost eb-btn-sm" onClick={reload}>Try again</button></div>
          ) : loading && !data ? (
            <div className="eb-stages" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="eb-skel" />)}</div>
          ) : past ? (
            items.length ? (
              <>
                <p className="eb-past">{items.length} {items.length === 1 ? 'event' : 'events'} cleared since {yearOf(items.at(-1).date)}.</p>
                <Log items={items} />
              </>
            ) : <div className="eb-empty-box"><span>{filtered ? 'No past events match that search.' : "Past events will be listed here once they're published."}</span></div>
          ) : items.length || !filtered ? (
            <>
              <div className="eb-stages">
                {items.length ? items.map((ev, i) => <Stage key={ev._id} ev={ev} n={(page - 1) * 9 + i + 1} />) : <Planned />}
                {Array.from({ length: locked }, (_, i) => <Locked key={i} n={Math.max(items.length, 1) + i + 1} />)}
              </div>
              {data?.pages > 1 && (
                <div className="eb-pager">
                  <button type="button" className="eb-btn eb-btn-ghost eb-btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>← Previous</button>
                  <span>Page {page} of {data.pages}</span>
                  <button type="button" className="eb-btn eb-btn-ghost eb-btn-sm" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next →</button>
                </div>
              )}
              <div className="eb-past"><span className="eb-plate">PAST EVENTS</span><span>See everything the chapter has run so far.</span><button type="button" className="eb-btn eb-btn-ghost eb-btn-sm" onClick={() => pick('completed')}>Show past events →</button></div>
            </>
          ) : (
            <div className="eb-empty-box"><span>No upcoming events match that search.</span><button type="button" className="eb-btn eb-btn-ghost eb-btn-sm" onClick={() => { setQ(''); setCategory(''); }}>Clear search</button></div>
          )}
        </div>
      </section>

      <Steps n={3} />
      <JoinSection />
    </>
  );
}


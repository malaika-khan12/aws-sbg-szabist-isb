import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { api } from '../lib/api.js';
import { fmtDate, img } from '../lib/format.js';
import { Button, ErrorState, Skeleton } from '../components/ui.jsx';
import { EventCard, Section } from './shared.jsx';

export const HOME_EVENTS_PAGE_SIZE = 12;

function EventFeed({ firstPage, phase, highlights = [] }) {
  const [extra, setExtra] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState('');
  const { data, error, loading, reload } = firstPage;
  const featuredSlugs = new Set(highlights.map((event) => event.slug));
  const events = new Map();
  for (const event of [...(data?.items || []), ...(extra?.items || [])]) {
    if (!featuredSlugs.has(event.slug)) events.set(event._id, event);
  }
  const currentPage = extra || data;

  async function showMore() {
    setLoadingMore(true);
    setLoadMoreError('');
    try {
      const page = await api.get('/public/events', {
        phase, limit: HOME_EVENTS_PAGE_SIZE, page: currentPage.page + 1,
      });
      setExtra((previous) => ({ ...page, items: [...(previous?.items || []), ...page.items] }));
    } catch {
      setLoadMoreError('More events could not be loaded. Please try again.');
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <>
      {highlights.length > 0 && (
        <div className="mb-6 divide-y divide-slate-200 border-y border-slate-200">
          {highlights.map((event) => (
            <Link key={event._id} to={`/events/${event.slug}`} className="group grid gap-4 py-5 sm:grid-cols-[10rem_1fr] sm:items-center">
              <div className="aspect-[16/10] overflow-hidden rounded-lg bg-ink">
                {event.poster?.url && <img src={img(event.poster.url, 400)} alt="" loading="lazy" className="h-full w-full object-cover" />}
              </div>
              <div>
                <p className="text-sm text-ink-500">{fmtDate(event.date)}</p>
                <h4 className="font-display text-xl font-semibold group-hover:text-azure">{event.title}</h4>
                {event.recap && <p className="mt-1 line-clamp-2 text-ink-500">{event.recap}</p>}
              </div>
            </Link>
          ))}
        </div>
      )}
      {loading ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-72" />)}</div>
        : error ? <ErrorState error={error} onRetry={reload} />
        : events.size > 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from(events.values(), (event, i) => <EventCard key={event._id} ev={event} i={i} heading="h4" />)}
          </div>
        ) : highlights.length === 0 && (
          <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-ink-500">
            {phase === 'upcoming' ? 'No upcoming events are scheduled yet. Join the community for the next announcement.' : 'Past events will be listed here once they’re published.'}
          </p>
        )}
      {currentPage && currentPage.page < currentPage.pages && (
        <div className="mt-5">
          {loadMoreError && <p role="alert" className="mb-2 text-sm text-ink-500">{loadMoreError}</p>}
          <Button variant="secondary" onClick={showMore} loading={loadingMore}>
            {phase === 'upcoming' ? 'Show more upcoming events' : 'Show more past events'}
          </Button>
        </div>
      )}
    </>
  );
}

/** On the home page: upcoming events (when there are any) and the three latest past events; the full list is on /events. */
export const HOME_PAST_SHOWN = 3;

export default function HomeEvents({ upcoming, past, highlights }) {
  const hasUpcoming = upcoming.loading || upcoming.error || upcoming.data?.items?.length > 0;
  const recent = past.data ? { ...past, data: { ...past.data, items: past.data.items.slice(0, HOME_PAST_SHOWN), page: 1, pages: 1 } } : past;
  const morePast = (past.data?.total ?? past.data?.items?.length ?? 0) - HOME_PAST_SHOWN;
  return (
    <Section id="events" title="Events" intro="Workshops, hackathons, and talks for students." action={(
      <Link to="/events" className="inline-flex items-center gap-1 font-semibold text-azure">Search and filter events <ArrowRight className="h-4 w-4" /></Link>
    )}>
      <div className="space-y-10">
        {/* Nothing scheduled: the hero ticket already says the next event is being planned, so no second empty box here */}
        {hasUpcoming && (
          <section aria-labelledby="upcoming-events-title">
            <h3 id="upcoming-events-title" className="mb-4 font-display text-2xl font-bold">Upcoming events</h3>
            <EventFeed firstPage={upcoming} phase="upcoming" />
          </section>
        )}
        <section aria-labelledby="past-events-title">
          <h3 id="past-events-title" className="mb-4 font-display text-2xl font-bold">{hasUpcoming ? 'Past events' : 'Recent events'}</h3>
          <EventFeed firstPage={recent} phase="completed" highlights={highlights} />
          {morePast > 0 && (
            <Link to="/events" className="btn btn-secondary mt-5">See all past events<ArrowRight className="h-4 w-4" /></Link>
          )}
        </section>
      </div>
    </Section>
  );
}

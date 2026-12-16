import { Link } from 'react-router-dom';
import { CalendarDays, Code2, Megaphone, Settings2, Video } from 'lucide-react';
import { useApi } from '../lib/hooks.js';
import { Reveal } from './fx.jsx';

/* The five teams that run the chapter. The text is a starting point; the member count comes from the live Team data
   and shows once people are added in the admin panel. The keys match the team categories in the backend. */
const TEAMS = [
  { key: 'technical', name: 'Technical', Icon: Code2, text: 'Builds workshop content and helps peers learn cloud, AI and software by doing.' },
  { key: 'events', name: 'Events', Icon: CalendarDays, text: 'Plans and runs workshops, talks and hackathons from the first idea to the last guest.' },
  { key: 'operations', name: 'Operations', Icon: Settings2, text: 'Keeps the chapter running: planning, logistics and day-to-day coordination.' },
  { key: 'outreach', name: 'Outreach', Icon: Megaphone, text: 'Connects the chapter with speakers, sponsors, partners and other campuses.' },
  { key: 'media', name: 'Media', Icon: Video, text: 'Design, photography and social content that tell the chapter’s story.' },
];

export default function HomeTeams() {
  const { data } = useApi('/public/team');
  const count = (key) => data?.groups?.find((g) => g.category === key)?.members?.length || 0;
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
      {TEAMS.map(({ key, name, Icon, text }, i) => {
        const n = count(key);
        return (
          <Reveal key={key} delay={i * 0.07} className={`h-full ${i < 3 ? 'lg:col-span-2' : 'lg:col-span-3'}`}>
            <Link to="/team" className="aw-team group">
              <span className="aw-team-icon"><Icon className="h-6 w-6" aria-hidden="true" /></span>
              <h3 className="font-display">{name} Team</h3>
              <p>{text}</p>
              {n > 0 && <span className="aw-team-count">{n} {n === 1 ? 'MEMBER' : 'MEMBERS'}</span>}
            </Link>
          </Reveal>
        );
      })}
    </div>
  );
}

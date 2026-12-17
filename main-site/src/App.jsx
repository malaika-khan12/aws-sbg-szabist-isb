import { Navigate, Route, Routes, useParams } from 'react-router-dom';
import EightBitLayout from './eightbit/Layout.jsx';
import Home from './eightbit/Home.jsx';
import EventsPage from './eightbit/EventsPage.jsx';
import TeamPage from './eightbit/TeamPage.jsx';
import SponsorsPage from './eightbit/SponsorsPage.jsx';
import ContactPage from './eightbit/ContactPage.jsx';
import { EventDetail } from './public/Events.jsx';
import { Apply } from './public/Pages.jsx';
import NotFound from './public/NotFound.jsx';
import TeamProfile from './public/TeamProfile.jsx';
import Verify from './public/Verify.jsx';
import Ticket from './public/Ticket.jsx';

// Earlier member-page addresses (/profile/<name>, /team/<name>) forward to /user/<name>
const OldProfile = () => <Navigate to={`/user/${useParams().slug}`} replace />;
// A fresh page for each member, so moving from one profile to another never shows the previous person
const Profile = () => <TeamProfile key={useParams().slug} />;

export default function App() {
  return (
    <Routes>
      <Route element={<EightBitLayout />}>
        <Route index element={<Home />} />
        <Route path="events" element={<EventsPage />} />
        <Route path="events/:slug" element={<EventDetail />} />
        <Route path="team" element={<TeamPage />} />
        <Route path="user/:slug" element={<Profile />} />
        <Route path="sponsors" element={<SponsorsPage />} />
        <Route path="community" element={<Navigate to="/" replace />} />
        <Route path="contact" element={<ContactPage />} />
        <Route path="apply" element={<Apply />} />
        <Route path="verify" element={<Verify />} />
        <Route path="verify/:code" element={<Verify />} />
        <Route path="ticket/:code" element={<Ticket />} />
        <Route path="*" element={<NotFound />} />
      </Route>

      {/* Member pages live at /user/<name> (inside the site above); these older addresses forward there */}
      <Route path="/profile/:slug" element={<OldProfile />} />
      <Route path="/team/:slug" element={<OldProfile />} />
    </Routes>
  );
}

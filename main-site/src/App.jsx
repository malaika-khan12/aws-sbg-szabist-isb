import { Navigate, Route, Routes, useParams } from 'react-router-dom';
import PublicLayout from './public/PublicLayout.jsx';
import Home from './public/Home.jsx';
import { Events, EventDetail } from './public/Events.jsx';
import { Apply, Contact, Sponsors, Team } from './public/Pages.jsx';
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
      <Route element={<PublicLayout />}>
        <Route index element={<Home />} />
        <Route path="events" element={<Events />} />
        <Route path="events/:slug" element={<EventDetail />} />
        <Route path="team" element={<Team />} />
        <Route path="user/:slug" element={<Profile />} />
        <Route path="sponsors" element={<Sponsors />} />
        <Route path="community" element={<Navigate to="/" replace />} />
        <Route path="contact" element={<Contact />} />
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

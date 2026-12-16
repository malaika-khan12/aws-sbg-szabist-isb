import { Navigate, Route, Routes } from 'react-router-dom';
import AdminLayout, { Guard } from './admin/AdminLayout.jsx';
import Login from './admin/Login.jsx';
import { ForgotPassword, ResetPassword } from './admin/PasswordReset.jsx';
import Dashboard from './admin/Dashboard.jsx';
import AdminEvents from './admin/Events.jsx';
import EventEditor from './admin/EventEditor.jsx';
import Registrations from './admin/Registrations.jsx';
import AdminTeam from './admin/Team.jsx';
import Cards from './admin/Cards.jsx';
import AdminSponsors from './admin/Sponsors.jsx';
import Recruitment from './admin/Recruitment.jsx';
import Messages from './admin/Messages.jsx';
import Media from './admin/Media.jsx';
import Settings from './admin/Settings.jsx';
import Users from './admin/Users.jsx';

const g = (perm, el) => <Guard perm={perm}>{el}</Guard>;

// Executives-only panel. Every page lives under /admin; the bare address forwards there.
export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/admin" replace />} />
      <Route path="/admin/login" element={<Login />} />
      <Route path="/admin/forgot-password" element={<ForgotPassword />} />
      <Route path="/admin/reset-password" element={<ResetPassword />} />
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={g('dashboard', <Dashboard />)} />
        <Route path="events" element={g('events', <AdminEvents />)} />
        <Route path="events/:id" element={g('events', <EventEditor />)} />
        <Route path="registrations" element={g('registrations', <Registrations />)} />
        <Route path="team" element={g('team', <AdminTeam />)} />
        <Route path="cards" element={g('cards', <Cards />)} />
        <Route path="certificates" element={<Navigate to="/admin/cards" replace />} />
        <Route path="sponsors" element={g('sponsors', <AdminSponsors />)} />
        <Route path="recruitment" element={g('recruitment', <Recruitment />)} />
        <Route path="messages" element={g('messages', <Messages />)} />
        <Route path="media" element={g('media', <Media />)} />
        <Route path="settings" element={g('settings', <Settings />)} />
        <Route path="users" element={g('users', <Users />)} />
      </Route>
      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  );
}

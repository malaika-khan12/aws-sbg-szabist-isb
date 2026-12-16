import { Link } from 'react-router-dom';
import { Mark } from './shared.jsx';

export default function NotFound() {
  return (
    <div className="container-x grid place-items-center py-12 text-center sm:py-16">
      <Mark className="h-14 w-14" size={56} />
      <h1 className="mt-6 font-display text-4xl font-bold">Page not found</h1>
      <p className="mt-2 text-ink-500">That link may have moved or the event may no longer be published.</p>
      <Link to="/" className="btn btn-primary mt-6">Back to home</Link>
    </div>
  );
}

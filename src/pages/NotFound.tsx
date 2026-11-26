import { Link } from 'react-router-dom';
import { pillButton } from '../components/ui';

export default function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center p-6 text-center">
      <div><h1 className="text-3xl font-extrabold">Page not found</h1><p className="mb-5 mt-2 text-sm text-ink/70">The page you opened does not exist in the customer app.</p><Link to="/dashboard" className={pillButton}>Go to dashboard</Link></div>
    </div>
  );
}

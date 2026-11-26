import { NavLink, Outlet, useOutletContext } from 'react-router-dom';
import { Activity, ClipboardCheck, FileText, FlaskConical, Folder, Gauge, Search, Settings, ShieldCheck, Users } from 'lucide-react';
import { Brand } from '../Navigation';
import { DEMO_MODE } from '../../services/runtime';
import type { AdminMe } from '../../services/adminApi';

const nav = [
  { to: 'dashboard', label: 'Dashboard', icon: Gauge },
  { to: 'meters', label: 'Meters', icon: Activity },
  { to: 'anomalies', label: 'Anomalies', icon: Search },
  { to: 'investigations', label: 'Investigations', icon: Folder },
  { to: 'evidence', label: 'Evidence', icon: ShieldCheck },
  { to: 'reports', label: 'Reports', icon: FileText },
  { to: 'users', label: 'Users', icon: Users },
  { to: 'registry', label: 'Registry', icon: ClipboardCheck },
  { to: 'demo-lab', label: 'Demo Lab', icon: FlaskConical },
  { to: 'settings', label: 'Settings', icon: Settings },
];

export function AdminShell() {
  const me = useOutletContext<AdminMe>();
  return (
    <div className="min-h-screen md:flex">
      <aside className="top-0 z-20 bg-cloud/90 p-3 backdrop-blur md:sticky md:h-screen md:w-64 md:shrink-0 md:p-5">
        <div className="hidden md:mb-6 md:block"><Brand /></div>
        <nav aria-label="Admin" className="flex gap-1 overflow-x-auto md:flex-col">
          {nav.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={`/admin/${to}`} className={({ isActive }) => `flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition ${isActive ? 'bg-brand text-white shadow-bubble' : 'text-ink/70 hover:bg-peach'}`}><Icon className="h-4 w-4" aria-hidden />{label}</NavLink>
          ))}
        </nav>
      </aside>
      <div className="min-w-0 flex-1">
        {DEMO_MODE && <p role="note" className="bg-brand px-4 py-1.5 text-center text-xs font-semibold text-white">Demo mode: admin data on screen is sample data, not backend results.</p>}
        <main className="mx-auto max-w-6xl px-5 pb-10 pt-6"><Outlet context={me} /></main>
      </div>
    </div>
  );
}

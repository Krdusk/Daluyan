import { NavLink } from 'react-router-dom';
import { Bell, Building2, FileText, LayoutDashboard, LineChart, Settings, Sun, UserRound, Zap } from 'lucide-react';

const items = [
  { to: '/dashboard', label: 'Home', icon: LayoutDashboard },
  { to: '/consumption', label: 'Usage', icon: LineChart },
  { to: '/solar', label: 'Solar', icon: Sun },
  { to: '/alerts', label: 'Alerts', icon: Bell },
  { to: '/reports', label: 'Reports', icon: FileText },
  { to: '/service-accounts', label: 'Service', icon: Building2 },
];
const account = [
  { to: '/profile', label: 'Profile', icon: UserRound },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function Brand() {
  return (
    <div className="flex items-center gap-2">
      <span className="grid h-9 w-9 place-items-center rounded-2xl bg-brand text-white"><Zap className="h-5 w-5" aria-hidden /></span>
      <div className="leading-tight">
        <p className="font-extrabold tracking-wide">DALUYAN</p>
        <p className="text-[11px] text-ink/60">Secure Data. Smarter Grid.</p>
      </div>
    </div>
  );
}

const link = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 rounded-full px-4 py-2.5 text-sm font-semibold transition ${isActive ? 'bg-brand text-white shadow-bubble' : 'text-ink/70 hover:bg-peach'}`;

export function AppSidebar() {
  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col gap-6 p-5 md:flex">
      <Brand />
      <nav aria-label="Main" className="flex flex-col gap-1">
        {[...items, ...account].map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} className={link}><Icon className="h-4 w-4" aria-hidden />{label}</NavLink>
        ))}
      </nav>
    </aside>
  );
}

export function FloatingNavbar() {
  return (
    <nav aria-label="Main" className="fixed inset-x-4 bottom-4 z-30 flex justify-around rounded-full bg-white/90 p-2 shadow-bubble backdrop-blur md:hidden">
      {items.map(({ to, label, icon: Icon }) => (
        <NavLink key={to} to={to} aria-label={label} className={({ isActive }) => `flex flex-col items-center rounded-full px-3 py-1.5 text-[10px] font-semibold ${isActive ? 'bg-brand text-white' : 'text-ink/60'}`}>
          <Icon className="h-5 w-5" aria-hidden />{label}
        </NavLink>
      ))}
    </nav>
  );
}

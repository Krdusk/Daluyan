import { Link, Outlet } from 'react-router-dom';
import { Settings, UserRound } from 'lucide-react';
import { AppSidebar, Brand, FloatingNavbar } from './Navigation';
import { DEMO_MODE } from '../services/runtime';

export function AppShell() {
  return (
    <div className="flex min-h-screen">
      <AppSidebar />
      <div className="min-w-0 flex-1">
        {DEMO_MODE && <p role="note" className="bg-brand px-4 py-1.5 text-center text-xs font-semibold text-white">Demo mode: all data on screen is sample data, not your real meter records.</p>}
        <header className="flex items-center justify-between px-5 pt-5 md:hidden">
          <Brand />
          <div className="flex gap-2">
            <Link to="/profile" aria-label="Profile" className="rounded-full bg-white p-2 shadow-bubble"><UserRound className="h-4 w-4" /></Link>
            <Link to="/settings" aria-label="Settings" className="rounded-full bg-white p-2 shadow-bubble"><Settings className="h-4 w-4" /></Link>
          </div>
        </header>
        <main className="mx-auto max-w-5xl px-5 pb-28 pt-6 md:pb-10"><Outlet /></main>
      </div>
      <FloatingNavbar />
    </div>
  );
}

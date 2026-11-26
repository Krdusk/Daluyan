import { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { Bell, FileText, LineChart, Sun } from 'lucide-react';
import { api } from '../../services/api';
import { useAsync } from '../../hooks/useAsync';
import { useAuth } from '../../auth/AuthContext';
import { useReducedMotion } from '../../hooks/usePrefs';
import { BubbleCard, EmptyState, ErrorState, LoadingSkeleton, StatusPill } from '../../components/ui';
import { MeterSummary } from '../../components/MeterSummary';
import { ConsumptionChart } from '../../components/ConsumptionChart';

const SolarHouse3D = lazy(() => import('../../components/SolarHouse3D'));

const iso = (d: Date) => d.toISOString().slice(0, 10);
const greeting = () => (new Date().getHours() < 12 ? 'Magandang umaga' : new Date().getHours() < 18 ? 'Magandang hapon' : 'Magandang gabi');
const quick = [
  { to: '/consumption', label: 'View usage', icon: LineChart },
  { to: '/solar', label: 'Solar info', icon: Sun },
  { to: '/alerts', label: 'Alerts', icon: Bell },
  { to: '/reports', label: 'Reports', icon: FileText },
];

export default function Dashboard() {
  const { user } = useAuth();
  const reduced = useReducedMotion();
  const summary = useAsync(api.summary, []);
  const trend = useAsync(() => api.consumption(iso(new Date(Date.now() - 29 * 86_400_000)), iso(new Date())), []);
  const alerts = useAsync(api.alerts, []);
  const unread = alerts.data?.filter((a) => !a.read).slice(0, 3) ?? [];

  return (
    <div className="space-y-5">
      <motion.h1 initial={reduced ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="text-3xl font-extrabold tracking-tight sm:text-4xl">
        {greeting()}, {user?.name.split(' ')[0]}.
      </motion.h1>

      {summary.loading ? <LoadingSkeleton className="h-36" /> : summary.error ? <ErrorState message={summary.error} onRetry={summary.reload} /> : summary.data && <MeterSummary summary={summary.data} />}

      <BubbleCard>
        <h2 className="mb-3 font-bold">Last 30 days</h2>
        {trend.loading ? <LoadingSkeleton className="h-64" /> : trend.error ? <ErrorState message={trend.error} onRetry={trend.reload} /> : trend.data?.length ? <ConsumptionChart readings={trend.data} /> : <EmptyState title="No readings yet" hint="Readings appear here once your meter reports data." />}
      </BubbleCard>

      <div className="grid gap-5 lg:grid-cols-2">
        <Suspense fallback={<LoadingSkeleton className="h-96" />}><SolarHouse3D /></Suspense>
        <BubbleCard>
          <h2 className="mb-3 font-bold">Unread alerts</h2>
          {alerts.loading ? <LoadingSkeleton className="h-24" /> : alerts.error ? <ErrorState message={alerts.error} onRetry={alerts.reload} /> : unread.length === 0 ? <p className="text-sm text-ink/70">You are all caught up.</p> : (
            <ul className="space-y-3">{unread.map((a) => <li key={a.id} className="flex items-start justify-between gap-3 text-sm"><span>{a.title}</span><StatusPill tone={a.priority === 'high' ? 'bad' : a.priority === 'medium' ? 'warn' : 'info'}>{a.priority}</StatusPill></li>)}</ul>
          )}
          <div className="mt-5 grid grid-cols-2 gap-2">
            {quick.map(({ to, label, icon: Icon }) => <Link key={to} to={to} className="flex items-center gap-2 rounded-full bg-peach px-4 py-2.5 text-sm font-semibold transition active:scale-95"><Icon className="h-4 w-4 text-brand" aria-hidden />{label}</Link>)}
          </div>
        </BubbleCard>
      </div>
    </div>
  );
}

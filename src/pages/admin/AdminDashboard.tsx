import { lazy, Suspense, useEffect } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { adminApi } from '../../services/adminApi';
import { useAsync } from '../../hooks/useAsync';
import { useAdminPrefs } from '../../hooks/useAdminPrefs';
import { BubbleCard, ErrorState, LoadingSkeleton, PageHeader } from '../../components/ui';

const Grid3D = lazy(() => import('../../components/admin/Grid3D'));

export default function AdminDashboard() {
  const stats = useAsync(adminApi.stats, []);
  const meters = useAsync(() => adminApi.meters({ page: 1 }), []);
  const [auto] = useAdminPrefs();
  const reload = stats.reload;
  useEffect(() => {
    if (!auto) return;
    const t = setInterval(reload, 30_000);
    return () => clearInterval(t);
  }, [auto, reload]);

  const s = stats.data;
  const cards = s ? [
    ['Monitored meters', s.meters, 'sky'], ['Active anomalies', s.activeAnomalies, 'peach'], ['Verified records', s.verifiedRecords, 'mint'],
    ['Integrity failures', s.integrityFailures, 'peach'], ['Pending investigations', s.pendingInvestigations, 'sky'],
  ] as const : [];

  return (
    <div className="space-y-5">
      <PageHeader title="Operations dashboard" subtitle="Evidence integrity and anomaly activity across monitored meters." />
      {stats.loading ? <LoadingSkeleton className="h-28" /> : stats.error ? <ErrorState message={stats.error} onRetry={stats.reload} /> : s && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            {cards.map(([label, value, tone]) => <BubbleCard key={label} tone={tone}><p className="text-xs text-ink/70">{label}</p><p className="mt-1 text-3xl font-extrabold">{value}</p></BubbleCard>)}
          </div>
          <BubbleCard>
            <h2 className="mb-3 font-bold">Last 14 days</h2>
            <div role="img" aria-label="Stacked bar chart of verified records, anomalies, and integrity failures per day" className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={s.daily} margin={{ left: -16 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#23262D14" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} /><YAxis tick={{ fontSize: 11 }} />
                  <Tooltip contentStyle={{ borderRadius: 16, border: 'none' }} /><Legend />
                  <Bar dataKey="verified" name="Verified" stackId="a" fill="#34C77B" />
                  <Bar dataKey="anomalies" name="Anomalies" stackId="a" fill="#FFB020" />
                  <Bar dataKey="failures" name="Integrity failures" stackId="a" fill="#E5484D" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </BubbleCard>
        </>
      )}
      {meters.error ? <ErrorState message={meters.error} onRetry={meters.reload} /> : meters.loading || !meters.data ? <LoadingSkeleton className="h-96" /> : <Suspense fallback={<LoadingSkeleton className="h-96" />}><Grid3D meters={meters.data.items} /></Suspense>}
    </div>
  );
}

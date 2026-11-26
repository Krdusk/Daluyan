import { lazy, Suspense } from 'react';
import { api } from '../../services/api';
import { useAsync } from '../../hooks/useAsync';
import { BubbleCard, EmptyState, ErrorState, LoadingSkeleton, PageHeader, StatusPill } from '../../components/ui';
import type { Reading } from '../../types';

const SolarHouse3D = lazy(() => import('../../components/SolarHouse3D'));
const iso = (d: Date) => d.toISOString().slice(0, 10);
const avg = (r: Reading[]) => r.reduce((s, x) => s + x.kwh, 0) / r.length;

export default function Solar() {
  const solar = useAsync(api.solar, []);
  const history = useAsync(() => api.consumption(iso(new Date(Date.now() - 89 * 86_400_000)), iso(new Date())), []);
  const installed = solar.data?.installedOn ?? null;
  const before = installed ? history.data?.filter((r) => r.date < installed) ?? [] : [];
  const after = installed ? history.data?.filter((r) => r.date >= installed) ?? [] : [];

  return (
    <div className="space-y-5">
      <PageHeader title="Solar" subtitle="What you declared when you registered your solar system." />
      {solar.loading ? <LoadingSkeleton className="h-40" /> : solar.error ? <ErrorState message={solar.error} onRetry={solar.reload} /> : !solar.data?.registered ? (
        <EmptyState title="No solar system registered" hint="Contact your utility to register a solar installation on your account." />
      ) : (
        <BubbleCard tone="peach">
          <div className="mb-3"><StatusPill tone="info">Declared, not measured</StatusPill></div>
          <dl className="grid gap-4 sm:grid-cols-2">
            <div><dt className="text-sm text-ink/70">Declared installation date</dt><dd className="text-xl font-bold">{solar.data.installedOn ? new Date(solar.data.installedOn).toLocaleDateString() : 'Not provided'}</dd></div>
            <div><dt className="text-sm text-ink/70">Declared capacity</dt><dd className="text-xl font-bold">{solar.data.capacityKw != null ? `${solar.data.capacityKw} kW` : 'Not provided'}</dd></div>
          </dl>
        </BubbleCard>
      )}
      <BubbleCard>
        <h2 className="mb-2 font-bold">Consumption context</h2>
        {history.loading ? <LoadingSkeleton className="h-16" /> : history.error ? <ErrorState message={history.error} onRetry={history.reload} /> : before.length && after.length ? (
          <p className="text-sm">Average recorded usage was {avg(before).toFixed(1)} kWh per day before the declared installation date and {avg(after).toFixed(1)} kWh per day since. Many things affect this, so treat it as context only. We do not have measured solar production.</p>
        ) : <p className="text-sm text-ink/70">There is not enough history on both sides of the installation date to compare usage.</p>}
      </BubbleCard>
      <Suspense fallback={<LoadingSkeleton className="h-96" />}><SolarHouse3D /></Suspense>
    </div>
  );
}

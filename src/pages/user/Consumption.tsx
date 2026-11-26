import { useState } from 'react';
import { api } from '../../services/api';
import { useAsync } from '../../hooks/useAsync';
import { BubbleCard, EmptyState, ErrorState, EvidencePill, inputClass, LoadingSkeleton, PageHeader } from '../../components/ui';
import { ConsumptionChart } from '../../components/ConsumptionChart';

const iso = (d: Date) => d.toISOString().slice(0, 10);

export default function Consumption() {
  const [from, setFrom] = useState(iso(new Date(Date.now() - 29 * 86_400_000)));
  const [to, setTo] = useState(iso(new Date()));
  const valid = from <= to;
  const { data, error, loading, reload } = useAsync(() => (valid ? api.consumption(from, to) : Promise.resolve([])), [from, to]);

  return (
    <div className="space-y-5">
      <PageHeader title="Consumption" subtitle="Recorded usage compared with the range we expected." />
      <BubbleCard className="flex flex-wrap items-end gap-4">
        <label className="text-sm font-semibold">From<input type="date" className={`${inputClass} mt-1`} value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="text-sm font-semibold">To<input type="date" className={`${inputClass} mt-1`} value={to} min={from} max={iso(new Date())} onChange={(e) => setTo(e.target.value)} /></label>
        {!valid && <p role="alert" className="text-sm text-red-700">The start date must be before the end date.</p>}
      </BubbleCard>
      {loading ? <LoadingSkeleton className="h-80" /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.length ? <EmptyState title="No readings in this range" hint="Choose a wider date range to see more readings." /> : (
        <>
          <BubbleCard><ConsumptionChart readings={data} height={300} /></BubbleCard>
          <BubbleCard className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Daily readings</caption>
              <thead><tr className="text-ink/60"><th className="pb-2">Date</th><th>Recorded</th><th>Expected</th><th>Data quality</th></tr></thead>
              <tbody>{[...data].reverse().map((r) => <tr key={r.date} className="border-t border-ink/5"><td className="py-2">{r.date}</td><td>{r.kwh} kWh</td><td>{r.expectedKwh} kWh</td><td><EvidencePill value={r.quality} /></td></tr>)}</tbody>
            </table>
          </BubbleCard>
        </>
      )}
    </div>
  );
}

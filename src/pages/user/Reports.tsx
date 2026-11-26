import { useState } from 'react';
import { Download } from 'lucide-react';
import { api } from '../../services/api';
import { useAsync } from '../../hooks/useAsync';
import { BubbleCard, EmptyState, ErrorState, LoadingSkeleton, PageHeader, pillButton } from '../../components/ui';
import type { Report } from '../../types';

export default function Reports() {
  const { data, error, loading, reload } = useAsync(api.reports, []);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  async function download(r: Report) {
    setBusyId(r.id);
    setFailure(null);
    try {
      const url = URL.createObjectURL(await api.downloadReport(r));
      const a = document.createElement('a');
      a.href = url;
      a.download = `daluyan-${r.id}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setFailure(e instanceof Error ? e.message : 'The download failed.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Reports" subtitle="Analysis reports your utility has shared with you." />
      {failure && <p role="alert" className="rounded-2xl bg-red-50 p-3 text-sm text-red-800">{failure}</p>}
      {loading ? <LoadingSkeleton className="h-40" /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.length ? <EmptyState title="No reports yet" hint="Reports appear here once an analysis is ready for you." /> : (
        <ul className="space-y-3">
          {data.map((r) => (
            <li key={r.id}><BubbleCard className="flex items-center justify-between gap-3">
              <div><p className="font-bold">{r.title}</p><p className="text-sm text-ink/60">{r.period} · {new Date(r.createdAt).toLocaleDateString()}</p></div>
              <button className={`${pillButton} flex items-center gap-2`} disabled={busyId === r.id} onClick={() => void download(r)}><Download className="h-4 w-4" aria-hidden />{busyId === r.id ? 'Preparing…' : 'Download'}</button>
            </BubbleCard></li>
          ))}
        </ul>
      )}
    </div>
  );
}

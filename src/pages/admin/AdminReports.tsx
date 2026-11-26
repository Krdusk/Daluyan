import { useState } from 'react';
import { Download } from 'lucide-react';
import { adminApi, type ReportItem } from '../../services/adminApi';
import { useAsync } from '../../hooks/useAsync';
import { BubbleCard, EmptyState, ErrorState, inputClass, LoadingSkeleton, PageHeader, pillButton } from '../../components/ui';
import { saveBlob } from '../../components/admin/bits';

const kinds = ['monthly_integrity', 'anomaly_summary', 'investigation_summary'];

export default function AdminReports() {
  const { data, error, loading, reload } = useAsync(adminApi.reports, []);
  const [kind, setKind] = useState(kinds[0]!);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setFailure(null);
    try { await fn(); } catch (e) { setFailure(e instanceof Error ? e.message : 'The request failed.'); } finally { setBusy(false); }
  }
  const generate = () => run(async () => { await adminApi.createReport(kind); reload(); });
  const download = (r: ReportItem) => run(async () => saveBlob(await adminApi.downloadFile('reports', r.id), `${r.kind}-${r.id}`));

  return (
    <div className="space-y-5">
      <PageHeader title="Reports" subtitle="Generate a report on the backend, then download the file." />
      <BubbleCard className="flex flex-wrap items-end gap-4">
        <label className="text-sm font-semibold">Report type<select className={`${inputClass} mt-1`} value={kind} onChange={(e) => setKind(e.target.value)}>{kinds.map((k) => <option key={k} value={k}>{k.replace(/_/g, ' ')}</option>)}</select></label>
        <button className={pillButton} disabled={busy} onClick={() => void generate()}>{busy ? 'Working…' : 'Generate report'}</button>
      </BubbleCard>
      {failure && <p role="alert" className="rounded-2xl bg-red-50 p-3 text-sm text-red-800">{failure}</p>}
      {loading ? <LoadingSkeleton className="h-40" /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.length ? <EmptyState title="No reports yet" hint="Generate a report to see it here." /> : (
        <ul className="space-y-3">{data.map((r) => <li key={r.id}><BubbleCard className="flex items-center justify-between gap-3"><div><p className="font-bold capitalize">{r.title}</p><p className="text-sm text-ink/60">{r.id} · {new Date(r.createdAt).toLocaleString()}</p></div><button className={`${pillButton} flex items-center gap-2`} disabled={busy} onClick={() => void download(r)}><Download className="h-4 w-4" aria-hidden />Download</button></BubbleCard></li>)}</ul>
      )}
    </div>
  );
}

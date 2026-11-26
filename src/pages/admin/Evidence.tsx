import { useDeferredValue, useState } from 'react';
import { Download } from 'lucide-react';
import { adminApi, PAGE_SIZE, type EvidenceItem } from '../../services/adminApi';
import { useAsync } from '../../hooks/useAsync';
import { BubbleCard, EmptyState, ErrorState, inputClass, LoadingSkeleton, PageHeader } from '../../components/ui';
import { FilterSelect, saveBlob, SigPill } from '../../components/admin/bits';
import { Pager } from '../../components/admin/Pager';

export default function Evidence() {
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('');
  const [page, setPage] = useState(1);
  const [failure, setFailure] = useState<string | null>(null);
  const dq = useDeferredValue(q);
  const list = useAsync(() => adminApi.evidence({ page, q: dq, filter }), [page, dq, filter]);

  async function download(e: EvidenceItem) {
    setFailure(null);
    try { saveBlob(await adminApi.downloadFile('evidence', e.id), `evidence-${e.id}`); } catch (err) { setFailure(err instanceof Error ? err.message : 'The download failed.'); }
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Evidence vault" subtitle="Hashes, signature checks, and provenance for stored records." />
      <BubbleCard className="flex flex-wrap items-end gap-4">
        <label className="text-sm font-semibold">Search<input className={`${inputClass} mt-1`} placeholder="Record, meter, or hash" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></label>
        <FilterSelect label="Signature" value={filter} options={['valid', 'invalid', 'missing']} onChange={(v) => { setFilter(v); setPage(1); }} />
      </BubbleCard>
      {failure && <p role="alert" className="rounded-2xl bg-red-50 p-3 text-sm text-red-800">{failure}</p>}
      {list.loading ? <LoadingSkeleton className="h-64" /> : list.error ? <ErrorState message={list.error} onRetry={list.reload} /> : !list.data?.items.length ? <EmptyState title="No evidence found" hint="Clear the search or filter to see all records." /> : (
        <BubbleCard className="overflow-x-auto">
          <table className="w-full text-left text-sm"><caption className="sr-only">Evidence records</caption>
            <thead><tr className="text-ink/60"><th className="pb-2">Record</th><th>Meter</th><th>Recorded</th><th>SHA-256</th><th>Signature</th><th>Provenance</th><th><span className="sr-only">Download</span></th></tr></thead>
            <tbody>{list.data.items.map((e) => <tr key={e.id} className="border-t border-ink/5"><td className="py-2 font-semibold">{e.id}</td><td>{e.meterId}</td><td>{new Date(e.recordedAt).toLocaleDateString()}</td><td className="font-mono text-xs" title={e.hash}>{e.hash.slice(0, 16)}…</td><td><SigPill value={e.signature} /></td><td>{e.provenance}</td><td><button aria-label={`Download ${e.id}`} className="rounded-full bg-peach p-2" onClick={() => void download(e)}><Download className="h-4 w-4 text-brand" /></button></td></tr>)}</tbody>
          </table>
          <Pager page={page} pageSize={PAGE_SIZE} total={list.data.total} onPage={setPage} />
        </BubbleCard>
      )}
    </div>
  );
}

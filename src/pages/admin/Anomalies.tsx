import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { adminApi, PAGE_SIZE } from '../../services/adminApi';
import { useAsync } from '../../hooks/useAsync';
import { BubbleCard, EmptyState, ErrorState, EvidencePill, LoadingSkeleton, PageHeader, pillButton } from '../../components/ui';
import { FilterSelect, SeverityPill } from '../../components/admin/bits';
import { Pager } from '../../components/admin/Pager';

export default function Anomalies() {
  const [filter, setFilter] = useState('');
  const [page, setPage] = useState(1);
  const [failure, setFailure] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const navigate = useNavigate();
  const list = useAsync(() => adminApi.anomalies({ page, filter, sort: 'detectedAt', dir: 'desc' }), [page, filter]);

  async function createCase(id: string) {
    setBusyId(id);
    setFailure(null);
    try {
      navigate(`/admin/investigations/${(await adminApi.createCase(id)).id}`);
    } catch (e) {
      setFailure(e instanceof Error ? e.message : 'Could not create the case.');
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Anomalies" subtitle="Newest first. Open a case to start an investigation." />
      <BubbleCard><FilterSelect label="Severity" value={filter} options={['high', 'medium', 'low']} onChange={(v) => { setFilter(v); setPage(1); }} /></BubbleCard>
      {failure && <p role="alert" className="rounded-2xl bg-red-50 p-3 text-sm text-red-800">{failure}</p>}
      {list.loading ? <LoadingSkeleton className="h-64" /> : list.error ? <ErrorState message={list.error} onRetry={list.reload} /> : !list.data?.items.length ? <EmptyState title="No anomalies" hint="Detected anomalies will be listed here." /> : (
        <>
          <ul className="space-y-3">{list.data.items.map((a) => (
            <li key={a.id}><BubbleCard className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 font-bold">{a.id} · {a.meterId} <SeverityPill value={a.severity} /><EvidencePill value={a.integrity} /></p>
                <p className="mt-1 text-sm">{a.explanation}</p>
                <p className="mt-1 text-xs text-ink/60">{new Date(a.detectedAt).toLocaleString()}</p>
              </div>
              {a.caseId ? <Link to={`/admin/investigations/${a.caseId}`} className="text-sm font-semibold text-brand">Open {a.caseId}</Link> : <button className={pillButton} disabled={busyId === a.id} onClick={() => void createCase(a.id)}>{busyId === a.id ? 'Creating…' : 'Create case'}</button>}
            </BubbleCard></li>
          ))}</ul>
          <Pager page={page} pageSize={PAGE_SIZE} total={list.data.total} onPage={setPage} />
        </>
      )}
    </div>
  );
}

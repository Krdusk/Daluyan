import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownUp } from 'lucide-react';
import { adminApi, caseStatuses, PAGE_SIZE } from '../../services/adminApi';
import { useAsync } from '../../hooks/useAsync';
import { BubbleCard, EmptyState, ErrorState, LoadingSkeleton, PageHeader, StatusPill } from '../../components/ui';
import { FilterSelect, SeverityPill } from '../../components/admin/bits';
import { Pager } from '../../components/admin/Pager';

export default function Investigations() {
  const [filter, setFilter] = useState('');
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState('createdAt');
  const [dir, setDir] = useState<'asc' | 'desc'>('desc');
  const list = useAsync(() => adminApi.investigations({ page, filter, sort, dir }), [page, filter, sort, dir]);
  const head = (key: string, label: string) => (
    <th aria-sort={sort === key ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'} className="pb-2"><button className="flex items-center gap-1" onClick={() => { setDir(sort === key && dir === 'asc' ? 'desc' : 'asc'); setSort(key); }}>{label}<ArrowDownUp className="h-3 w-3" aria-hidden /></button></th>
  );

  return (
    <div className="space-y-5">
      <PageHeader title="Investigations" subtitle="Case queue with priority, assignee, and workflow status." />
      <BubbleCard><FilterSelect label="Status" value={filter} options={caseStatuses} onChange={(v) => { setFilter(v); setPage(1); }} /></BubbleCard>
      {list.loading ? <LoadingSkeleton className="h-64" /> : list.error ? <ErrorState message={list.error} onRetry={list.reload} /> : !list.data?.items.length ? <EmptyState title="No cases" hint="Create a case from an anomaly to start an investigation." /> : (
        <BubbleCard className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Investigation queue</caption>
            <thead><tr className="text-ink/60">{head('id', 'Case')}{head('meterId', 'Meter')}{head('priority', 'Priority')}{head('assignee', 'Investigator')}{head('status', 'Status')}{head('createdAt', 'Opened')}<th className="pb-2">Evidence</th></tr></thead>
            <tbody>{list.data.items.map((i) => (
              <tr key={i.id} className="border-t border-ink/5"><td className="py-2"><Link className="font-semibold text-brand" to={`/admin/investigations/${i.id}`}>{i.id}</Link></td><td>{i.meterId}</td><td><SeverityPill value={i.priority} /></td><td>{i.assignee}</td><td><StatusPill tone={i.status === 'closed' ? 'good' : i.status === 'escalated' ? 'bad' : 'info'}>{i.status.replace('_', ' ')}</StatusPill></td><td>{new Date(i.createdAt).toLocaleDateString()}</td><td className="max-w-[14rem] text-ink/70">{i.evidenceSummary}</td></tr>
            ))}</tbody>
          </table>
          <Pager page={page} pageSize={PAGE_SIZE} total={list.data.total} onPage={setPage} />
        </BubbleCard>
      )}
    </div>
  );
}

import { useDeferredValue, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi, PAGE_SIZE } from '../../services/adminApi';
import { useAsync } from '../../hooks/useAsync';
import { BubbleCard, EmptyState, ErrorState, inputClass, LoadingSkeleton, PageHeader } from '../../components/ui';
import { Pager } from '../../components/admin/Pager';

export default function Users() {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const dq = useDeferredValue(q);
  const list = useAsync(() => adminApi.users({ page, q: dq }), [page, dq]);
  return (
    <div className="space-y-5">
      <PageHeader title="Customers" subtitle="Customer accounts and their associated meters. Roles are managed on the server." />
      <BubbleCard><label className="text-sm font-semibold">Search<input className={`${inputClass} mt-1 max-w-sm`} placeholder="Name or email" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></label></BubbleCard>
      {list.loading ? <LoadingSkeleton className="h-64" /> : list.error ? <ErrorState message={list.error} onRetry={list.reload} /> : !list.data?.items.length ? <EmptyState title="No customers match" hint="Try a different name or email." /> : (
        <BubbleCard className="overflow-x-auto">
          <table className="w-full text-left text-sm"><caption className="sr-only">Customers</caption>
            <thead><tr className="text-ink/60"><th className="pb-2">Name</th><th>Email</th><th>Phone</th><th>Joined</th><th>Meters</th></tr></thead>
            <tbody>{list.data.items.map((u) => <tr key={u.id} className="border-t border-ink/5"><td className="py-2 font-semibold">{u.name}</td><td>{u.email}</td><td>{u.phone || 'Not provided'}</td><td>{new Date(u.createdAt).toLocaleDateString()}</td><td className="space-x-2">{u.meterIds.map((m) => <Link key={m} className="font-semibold text-brand" to={`/admin/meters?q=${m}`}>{m}</Link>)}</td></tr>)}</tbody>
          </table>
          <Pager page={page} pageSize={PAGE_SIZE} total={list.data.total} onPage={setPage} />
        </BubbleCard>
      )}
    </div>
  );
}

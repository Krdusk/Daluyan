import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { api } from '../../services/api';
import { useAsync } from '../../hooks/useAsync';
import { BubbleCard, EmptyState, ErrorState, LoadingSkeleton, PageHeader, pillButton, StatusPill } from '../../components/ui';
import type { Alert } from '../../types';

type Filter = 'all' | 'unread' | Alert['priority'];
const filters: Filter[] = ['all', 'unread', 'high', 'medium', 'low'];
const tone = { high: 'bad', medium: 'warn', low: 'info' } as const;

export default function Alerts() {
  const { data, setData, error, loading, reload } = useAsync(api.alerts, []);
  const [filter, setFilter] = useState<Filter>('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const shown = (data ?? []).filter((a) => filter === 'all' || (filter === 'unread' ? !a.read : a.priority === filter));
  const open = data?.find((a) => a.id === openId) ?? null;

  async function toggle(a: Alert, read: boolean) {
    setActionError(null);
    try {
      await api.setAlertRead(a.id, read);
      setData((d) => d && d.map((x) => (x.id === a.id ? { ...x, read } : x)));
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Could not update the alert.');
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Alerts" subtitle="Notices about your usage and data evidence." />
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter alerts">
        {filters.map((f) => <button key={f} onClick={() => setFilter(f)} aria-pressed={filter === f} className={`rounded-full px-4 py-2 text-sm font-semibold capitalize ${filter === f ? 'bg-brand text-white' : 'bg-white shadow-bubble'}`}>{f}</button>)}
      </div>
      {actionError && <p role="alert" className="rounded-2xl bg-red-50 p-3 text-sm text-red-800">{actionError}</p>}
      {loading ? <LoadingSkeleton className="h-48" /> : error ? <ErrorState message={error} onRetry={reload} /> : shown.length === 0 ? <EmptyState title="No alerts here" hint="Alerts that match this filter will show up here." /> : (
        <ul className="space-y-3">
          {shown.map((a) => (
            <li key={a.id}>
              <button onClick={() => { setOpenId(a.id); if (!a.read) void toggle(a, true); }} className="block w-full text-left">
                <BubbleCard className="flex items-center justify-between gap-3">
                  <span className={a.read ? 'text-ink/60' : 'font-bold'}>{!a.read && <span className="mr-2 inline-block h-2 w-2 rounded-full bg-brand" aria-label="Unread" />}{a.title}</span>
                  <StatusPill tone={tone[a.priority]}>{a.priority}</StatusPill>
                </BubbleCard>
              </button>
            </li>
          ))}
        </ul>
      )}
      <AnimatePresence>
        {open && (
          <motion.aside role="dialog" aria-label="Alert details" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', damping: 28, stiffness: 260 }} className="fixed inset-y-0 right-0 z-40 w-full max-w-md overflow-y-auto rounded-l-[32px] bg-white p-6 shadow-2xl">
            <button onClick={() => setOpenId(null)} aria-label="Close details" className="float-right rounded-full bg-cloud p-2"><X className="h-4 w-4" /></button>
            <StatusPill tone={tone[open.priority]}>{open.priority} priority</StatusPill>
            <h2 className="mt-3 text-xl font-bold">{open.title}</h2>
            <p className="mt-1 text-xs text-ink/60">{new Date(open.createdAt).toLocaleString()}</p>
            <p className="mt-4 text-sm">{open.detail}</p>
            <button className={`${pillButton} mt-6`} onClick={() => void toggle(open, !open.read)}>{open.read ? 'Mark as unread' : 'Mark as read'}</button>
          </motion.aside>
        )}
      </AnimatePresence>
    </div>
  );
}

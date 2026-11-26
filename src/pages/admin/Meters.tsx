import { useDeferredValue, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Pencil, Trash2, X } from 'lucide-react';
import { adminApi, PAGE_SIZE, type AdminMeter, type AdminReading } from '../../services/adminApi';
import { useAsync } from '../../hooks/useAsync';
import { DEMO_MODE } from '../../services/runtime';
import { BubbleCard, EmptyState, ErrorState, EvidencePill, inputClass, LoadingSkeleton, PageHeader, pillButton } from '../../components/ui';
import { ConsumptionChart } from '../../components/ConsumptionChart';
import { FilterSelect } from '../../components/admin/bits';
import { Pager } from '../../components/admin/Pager';

const qualityOptions = ['verified', 'insufficient_evidence', 'integrity_failure'] as const;

export default function Meters() {
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [filter, setFilter] = useState('');
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);
  const [serviceAccountId, setServiceAccountId] = useState('');
  const [newMeterId, setNewMeterId] = useState('');
  const [readingId, setReadingId] = useState<string | null>(null);
  const [readingDate, setReadingDate] = useState(new Date().toISOString().slice(0, 10));
  const [readingKwh, setReadingKwh] = useState('');
  const [expectedKwh, setExpectedKwh] = useState('');
  const [quality, setQuality] = useState<(typeof qualityOptions)[number]>('verified');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const dq = useDeferredValue(q);
  const list = useAsync(() => adminApi.meters({ page, q: dq, filter }), [page, dq, filter]);
  const detail = useAsync(() => (openId ? adminApi.meter(openId) : Promise.resolve(null)), [openId]);
  const serviceAccounts = useAsync(() => adminApi.serviceAccounts({ page: 1, pageSize: 100 }), []);

  function showFailure(error: unknown) {
    setFailure(error instanceof Error ? error.message : 'The change could not be saved.');
    setNotice(null);
  }

  async function createMeter(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFailure(null);
    setNotice(null);
    try {
      const meter = await adminApi.createMeter(serviceAccountId, newMeterId.trim() || undefined);
      setNewMeterId('');
      setNotice(`Meter ${meter.id} was created.`);
      setOpenId(meter.id);
      list.reload();
    } catch (error) {
      showFailure(error);
    } finally {
      setBusy(false);
    }
  }

  async function assignCustomer(nextCustomerId: string) {
    if (!openId) return;
    setBusy(true);
    setFailure(null);
    setNotice(null);
    try {
      await adminApi.updateMeter(openId, nextCustomerId);
      detail.reload();
      list.reload();
      setNotice('Meter assignment updated.');
    } catch (error) {
      showFailure(error);
    } finally {
      setBusy(false);
    }
  }

  async function saveReading(event: FormEvent) {
    event.preventDefault();
    if (!openId) return;
    const kwh = Number(readingKwh);
    const expected = Number(expectedKwh);
    if (!readingDate || !Number.isFinite(kwh) || kwh < 0 || !Number.isFinite(expected) || expected < 0) {
      setFailure('Enter a date and non-negative usage values.');
      return;
    }
    setBusy(true);
    setFailure(null);
    setNotice(null);
    try {
      const reading = { date: readingDate, kwh, expectedKwh: expected, quality };
      if (readingId) await adminApi.updateReading(readingId, reading);
      else await adminApi.createReading(openId, reading);
      setReadingId(null);
      setReadingDate(new Date().toISOString().slice(0, 10));
      setReadingKwh('');
      setExpectedKwh('');
      detail.reload();
      list.reload();
      setNotice(readingId ? 'Reading updated.' : 'Reading created.');
    } catch (error) {
      showFailure(error);
    } finally {
      setBusy(false);
    }
  }

  function editReading(reading: AdminReading) {
    setReadingId(reading.id);
    setReadingDate(reading.date);
    setReadingKwh(String(reading.kwh));
    setExpectedKwh(String(reading.expectedKwh));
    setQuality(reading.quality);
    setFailure(null);
    setNotice(null);
  }

  async function removeReading(reading: AdminReading) {
    if (!window.confirm(`Delete the reading for ${reading.date}?`)) return;
    setBusy(true);
    setFailure(null);
    setNotice(null);
    try {
      await adminApi.deleteReading(reading.id);
      if (readingId === reading.id) setReadingId(null);
      detail.reload();
      list.reload();
      setNotice('Reading deleted.');
    } catch (error) {
      showFailure(error);
    } finally {
      setBusy(false);
    }
  }

  async function removeMeter(meterId = openId) {
    if (!meterId || !window.confirm(`Delete meter ${meterId}? Meters with linked readings or audit records cannot be deleted.`)) return;
    setBusy(true);
    setFailure(null);
    setNotice(null);
    try {
      await adminApi.deleteMeter(meterId);
      if (openId === meterId) setOpenId(null);
      list.reload();
      setNotice(`Meter ${meterId} was deleted.`);
    } catch (error) {
      showFailure(error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Meters" subtitle="Manage meters, customer assignments, and stored readings." />
      {DEMO_MODE ? (
        <BubbleCard tone="peach"><p className="text-sm">Demo data is read-only. Turn off demo mode to manage MongoDB records.</p></BubbleCard>
      ) : (
        <BubbleCard>
          <h2 className="mb-3 font-bold">Add meter</h2>
          {serviceAccounts.error && <p role="alert" className="mb-3 text-sm text-red-700">{serviceAccounts.error}</p>}
          <form onSubmit={(event) => void createMeter(event)} className="grid gap-3 md:grid-cols-[1fr_1fr_auto] md:items-end">
            <label className="text-sm font-semibold">Verified service account
              <select className={`${inputClass} mt-1`} required value={serviceAccountId} onChange={(event) => setServiceAccountId(event.target.value)} disabled={serviceAccounts.loading}>
                <option value="">{serviceAccounts.loading ? 'Loading accounts…' : 'Select a verified account'}</option>
                {serviceAccounts.data?.items.filter((account) => account.reviewStatus === 'verified' && account.serviceStatus === 'active').map((account) => <option key={account.recordId} value={account.recordId}>{account.customerName} · {account.provider} · {account.accountNumber}</option>)}
              </select>
            </label>
            <label className="text-sm font-semibold">Meter ID <span className="font-normal text-ink/60">(optional)</span>
              <input className={`${inputClass} mt-1`} value={newMeterId} onChange={(event) => setNewMeterId(event.target.value)} placeholder="Generated if blank" maxLength={80} />
            </label>
            <button className={pillButton} disabled={busy || serviceAccounts.loading || !serviceAccounts.data?.items.some((account) => account.reviewStatus === 'verified' && account.serviceStatus === 'active')}>{busy ? 'Saving…' : 'Create meter'}</button>
          </form>
        </BubbleCard>
      )}
      {failure && <p role="alert" className="rounded-2xl bg-red-50 p-3 text-sm text-red-800">{failure}</p>}
      {notice && <p role="status" className="rounded-2xl bg-mint p-3 text-sm">{notice}</p>}
      <BubbleCard className="flex flex-wrap items-end gap-4">
        <label className="text-sm font-semibold">Search<input className={`${inputClass} mt-1`} placeholder="Meter or customer" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></label>
        <FilterSelect label="Data quality" value={filter} options={['verified', 'insufficient_evidence', 'integrity_failure']} onChange={(v) => { setFilter(v); setPage(1); }} />
      </BubbleCard>
      {list.loading ? <LoadingSkeleton className="h-64" /> : list.error ? <ErrorState message={list.error} onRetry={list.reload} /> : !list.data?.items.length ? <EmptyState title="No meters match" hint="Clear the search or filter to see all meters." /> : (
        <BubbleCard className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Meters</caption>
            <thead><tr className="text-ink/60"><th className="pb-2">Meter</th><th>Customer</th><th>Last reading</th><th>Data quality</th><th>Actions</th></tr></thead>
            <tbody>{list.data.items.map((meter: AdminMeter) => (
              <tr key={meter.id} className="border-t border-ink/5">
                <td className="py-2"><button className="font-semibold text-brand" onClick={() => setOpenId(meter.id)}>{meter.id}</button></td>
                <td>{meter.customer}</td>
                <td>{meter.lastReadingAt ? new Date(meter.lastReadingAt).toLocaleString() : 'No readings'}</td>
                <td><EvidencePill value={meter.integrity} /></td>
                <td><button className="rounded-full bg-cloud p-2 text-red-700 disabled:opacity-50" aria-label={`Delete meter ${meter.id}`} disabled={DEMO_MODE || busy} onClick={() => void removeMeter(meter.id)}><Trash2 className="h-4 w-4" /></button></td>
              </tr>
            ))}</tbody>
          </table>
          <Pager page={page} pageSize={PAGE_SIZE} total={list.data.total} onPage={setPage} />
        </BubbleCard>
      )}
      <AnimatePresence>
        {openId && (
          <motion.aside role="dialog" aria-label="Meter details" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', damping: 28, stiffness: 260 }} className="fixed inset-y-0 right-0 z-40 w-full max-w-2xl overflow-y-auto rounded-l-[32px] bg-white p-6 shadow-2xl">
            <button onClick={() => { setOpenId(null); setReadingId(null); }} aria-label="Close details" className="float-right rounded-full bg-cloud p-2"><X className="h-4 w-4" /></button>
            <h2 className="text-xl font-bold">{openId}</h2>
            {failure && <p role="alert" className="mt-3 rounded-2xl bg-red-50 p-3 text-sm text-red-800">{failure}</p>}
            {notice && <p role="status" className="mt-3 rounded-2xl bg-mint p-3 text-sm">{notice}</p>}
            {detail.loading ? <LoadingSkeleton className="mt-4 h-48" /> : detail.error ? <ErrorState message={detail.error} onRetry={detail.reload} /> : detail.data && (
              <div className="mt-3 space-y-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="min-w-60 flex-1 font-semibold">Assigned customer
                    <select className={`${inputClass} mt-1`} value={detail.data.serviceAccountId ?? ''} disabled={DEMO_MODE || busy || serviceAccounts.loading} onChange={(event) => void assignCustomer(event.target.value)}>
                      <option value="">No verified service account</option>
                      {serviceAccounts.data?.items.filter((account) => account.reviewStatus === 'verified' && account.serviceStatus === 'active').map((account) => <option key={account.recordId} value={account.recordId}>{account.customerName} · {account.provider} · {account.accountNumber}</option>)}
                    </select>
                  </label>
                  <EvidencePill value={detail.data.integrity} />
                </div>
                <h3 className="font-bold">Reading history</h3>
                <ConsumptionChart readings={detail.data.readings} height={200} />
                {!DEMO_MODE && (
                  <>
                    <form onSubmit={(event) => void saveReading(event)} className="grid gap-3 rounded-2xl bg-cloud p-4 sm:grid-cols-2">
                      <h3 className="font-bold sm:col-span-2">{readingId ? 'Edit reading' : 'Add reading'}</h3>
                      <label className="font-semibold">Date<input className={`${inputClass} mt-1`} type="date" required value={readingDate} onChange={(event) => setReadingDate(event.target.value)} /></label>
                      <label className="font-semibold">Usage (kWh)<input className={`${inputClass} mt-1`} type="number" min="0" step="0.01" required value={readingKwh} onChange={(event) => setReadingKwh(event.target.value)} /></label>
                      <label className="font-semibold">Expected (kWh)<input className={`${inputClass} mt-1`} type="number" min="0" step="0.01" required value={expectedKwh} onChange={(event) => setExpectedKwh(event.target.value)} /></label>
                      <label className="font-semibold">Data quality<select className={`${inputClass} mt-1`} value={quality} onChange={(event) => setQuality(event.target.value as (typeof qualityOptions)[number])}>{qualityOptions.map((option) => <option key={option} value={option}>{option.replace(/_/g, ' ')}</option>)}</select></label>
                      <div className="flex flex-wrap gap-2 sm:col-span-2">
                        <button className={pillButton} disabled={busy}>{busy ? 'Saving…' : readingId ? 'Save changes' : 'Add reading'}</button>
                        {readingId && <button type="button" className="rounded-full bg-white px-5 py-3 font-semibold" onClick={() => setReadingId(null)}>Cancel edit</button>}
                      </div>
                    </form>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <caption className="sr-only">Stored meter readings</caption>
                        <thead><tr className="text-ink/60"><th className="py-2">Date</th><th>kWh</th><th>Expected</th><th>Quality</th><th>Actions</th></tr></thead>
                        <tbody>{detail.data.readings.map((reading) => (
                          <tr key={reading.id} className="border-t border-ink/5">
                            <td className="py-2">{reading.date}</td><td>{reading.kwh}</td><td>{reading.expectedKwh}</td><td>{reading.quality.replace(/_/g, ' ')}</td>
                            <td className="whitespace-nowrap">
                              <button className="rounded-full bg-cloud p-2" aria-label={`Edit reading ${reading.date}`} disabled={busy} onClick={() => editReading(reading)}><Pencil className="h-4 w-4" /></button>
                              <button className="ml-1 rounded-full bg-cloud p-2 text-red-700" aria-label={`Delete reading ${reading.date}`} disabled={busy} onClick={() => void removeReading(reading)}><Trash2 className="h-4 w-4" /></button>
                            </td>
                          </tr>
                        ))}</tbody>
                      </table>
                      {!detail.data.readings.length && <p className="py-3 text-ink/60">No readings have been recorded for this meter.</p>}
                    </div>
                    <button className="rounded-full bg-red-50 px-5 py-3 font-semibold text-red-700 disabled:opacity-50" disabled={busy} onClick={() => void removeMeter()}>Delete meter</button>
                  </>
                )}
              </div>
            )}
          </motion.aside>
        )}
      </AnimatePresence>
    </div>
  );
}

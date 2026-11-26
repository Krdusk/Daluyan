import { useState, type FormEvent } from 'react';
import { api } from '../../services/api';
import { useAsync } from '../../hooks/useAsync';
import { DEMO_MODE } from '../../services/runtime';
import { BubbleCard, EmptyState, ErrorState, inputClass, LoadingSkeleton, PageHeader, pillButton, StatusPill } from '../../components/ui';
import type { ServiceAccount, ServiceAddress, SolarInstallation } from '../../types';

const emptyAddress: ServiceAddress = { line1: '', line2: '', barangay: '', city: '', province: '', postalCode: '' };
const emptySolar = { serviceAccountId: '', capacityKw: '', installedOn: '' };

function reviewPill(status: ServiceAccount['reviewStatus'] | SolarInstallation['reviewStatus']) {
  if (status === 'verified') return <StatusPill tone="good">Verified</StatusPill>;
  if (status === 'rejected') return <StatusPill tone="bad">Needs changes</StatusPill>;
  return <StatusPill tone="warn">Pending admin review</StatusPill>;
}

export default function ServiceAccounts() {
  const accounts = useAsync(api.serviceAccounts, []);
  const installations = useAsync(api.solarInstallations, []);
  const [provider, setProvider] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [address, setAddress] = useState<ServiceAddress>(emptyAddress);
  const [editingAccount, setEditingAccount] = useState<string | null>(null);
  const [solarDraft, setSolarDraft] = useState(emptySolar);
  const [editingSolar, setEditingSolar] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function reportError(value: unknown) {
    setError(value instanceof Error ? value.message : 'The request could not be completed.');
    setNotice(null);
  }

  function resetAccountForm() {
    setEditingAccount(null);
    setProvider('');
    setAccountNumber('');
    setAddress(emptyAddress);
  }

  async function saveAccount(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const data = { provider, accountNumber, serviceAddress: address };
      if (editingAccount) await api.updateServiceAccount(editingAccount, data);
      else await api.createServiceAccount(data);
      resetAccountForm();
      accounts.reload();
      setNotice(editingAccount ? 'Service account resubmitted for review.' : 'Service account submitted for review.');
    } catch (reason) {
      reportError(reason);
    } finally {
      setBusy(false);
    }
  }

  function editAccount(account: ServiceAccount) {
    setEditingAccount(account.id);
    setProvider(account.provider);
    setAccountNumber(account.accountNumber);
    setAddress({ ...emptyAddress, ...account.serviceAddress });
    setError(null);
    setNotice(null);
  }

  async function removeAccount(account: ServiceAccount) {
    if (!window.confirm(`Delete service account ${account.accountNumber}?`)) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await api.deleteServiceAccount(account.id);
      accounts.reload();
      setNotice('Service account deleted.');
    } catch (reason) {
      reportError(reason);
    } finally {
      setBusy(false);
    }
  }

  async function saveSolar(event: FormEvent) {
    event.preventDefault();
    const capacityKw = Number(solarDraft.capacityKw);
    if (!Number.isFinite(capacityKw) || capacityKw < 0.1) {
      setError('Enter a solar capacity of at least 0.1 kW.');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const data = { serviceAccountId: solarDraft.serviceAccountId, capacityKw, installedOn: solarDraft.installedOn };
      if (editingSolar) await api.updateSolarInstallation(editingSolar, data);
      else await api.createSolarInstallation(data);
      setEditingSolar(null);
      setSolarDraft(emptySolar);
      installations.reload();
      setNotice(editingSolar ? 'Solar installation resubmitted for review.' : 'Solar installation submitted for review.');
    } catch (reason) {
      reportError(reason);
    } finally {
      setBusy(false);
    }
  }

  function editInstallation(installation: SolarInstallation) {
    setEditingSolar(installation.id);
    setSolarDraft({
      serviceAccountId: installation.serviceAccountId,
      capacityKw: String(installation.capacityKw),
      installedOn: installation.installedOn,
    });
    setError(null);
    setNotice(null);
  }

  async function removeInstallation(installation: SolarInstallation) {
    if (!window.confirm('Delete this solar installation request?')) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await api.deleteSolarInstallation(installation.id);
      installations.reload();
      setNotice('Solar installation request deleted.');
    } catch (reason) {
      reportError(reason);
    } finally {
      setBusy(false);
    }
  }

  const verifiedAccounts = accounts.data?.filter((account) => account.reviewStatus === 'verified' && account.serviceStatus === 'active') ?? [];

  return (
    <div className="space-y-5">
      <PageHeader title="Service accounts" subtitle="Submit utility account details and solar declarations. Administrators verify each submission." />
      {DEMO_MODE && <BubbleCard tone="peach"><p className="text-sm">Registry changes are disabled in demo mode. Use the connected MongoDB backend to submit real records.</p></BubbleCard>}
      {error && <p role="alert" className="rounded-2xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {notice && <p role="status" className="rounded-2xl bg-mint p-3 text-sm">{notice}</p>}

      <BubbleCard>
        <h2 className="mb-1 font-bold">{editingAccount ? 'Edit service account' : 'Register a utility service account'}</h2>
        <p className="mb-4 text-sm text-ink/70">Account details stay pending until an administrator verifies them.</p>
        <form onSubmit={(event) => void saveAccount(event)} className="grid gap-3 md:grid-cols-2">
          <label className="text-sm font-semibold">Utility provider<input className={`${inputClass} mt-1`} required maxLength={120} value={provider} onChange={(event) => setProvider(event.target.value)} placeholder="Utility provider" /></label>
          <label className="text-sm font-semibold">Account number<input className={`${inputClass} mt-1`} required maxLength={80} value={accountNumber} onChange={(event) => setAccountNumber(event.target.value)} /></label>
          <label className="text-sm font-semibold md:col-span-2">Service address<input className={`${inputClass} mt-1`} required maxLength={160} value={address.line1} onChange={(event) => setAddress({ ...address, line1: event.target.value })} placeholder="House/lot, street, subdivision" /></label>
          <label className="text-sm font-semibold">Address line 2<input className={`${inputClass} mt-1`} maxLength={160} value={address.line2} onChange={(event) => setAddress({ ...address, line2: event.target.value })} /></label>
          <label className="text-sm font-semibold">Barangay<input className={`${inputClass} mt-1`} maxLength={100} value={address.barangay} onChange={(event) => setAddress({ ...address, barangay: event.target.value })} /></label>
          <label className="text-sm font-semibold">City/Municipality<input className={`${inputClass} mt-1`} required maxLength={100} value={address.city} onChange={(event) => setAddress({ ...address, city: event.target.value })} /></label>
          <label className="text-sm font-semibold">Province<input className={`${inputClass} mt-1`} required maxLength={100} value={address.province} onChange={(event) => setAddress({ ...address, province: event.target.value })} /></label>
          <label className="text-sm font-semibold">Postal code<input className={`${inputClass} mt-1`} maxLength={20} value={address.postalCode} onChange={(event) => setAddress({ ...address, postalCode: event.target.value })} /></label>
          {!DEMO_MODE && <div className="flex items-center gap-2 md:col-span-2"><button className={pillButton} disabled={busy}>{busy ? 'Saving…' : editingAccount ? 'Resubmit account' : 'Submit account'}</button>{editingAccount && <button type="button" className="rounded-full bg-cloud px-5 py-3 font-semibold" onClick={resetAccountForm}>Cancel</button>}</div>}
        </form>
      </BubbleCard>

      {accounts.loading ? <LoadingSkeleton className="h-40" /> : accounts.error ? <ErrorState message={accounts.error} onRetry={accounts.reload} /> : !accounts.data?.length ? (
        <EmptyState title="No service accounts yet" hint="Add your utility account above. It will appear here for verification." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {accounts.data.map((account) => (
            <BubbleCard key={account.id} tone="sky">
              <div className="flex flex-wrap items-start justify-between gap-2"><h3 className="font-bold">{account.provider}</h3>{reviewPill(account.reviewStatus)}</div>
              <dl className="mt-3 space-y-1 text-sm"><div><dt className="inline text-ink/60">Account: </dt><dd className="inline font-semibold">{account.accountNumber}</dd></div><div><dt className="inline text-ink/60">Address: </dt><dd className="inline">{[account.serviceAddress.line1, account.serviceAddress.barangay, account.serviceAddress.city, account.serviceAddress.province, account.serviceAddress.postalCode].filter(Boolean).join(', ')}</dd></div></dl>
              {account.rejectionReason && <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">Admin note: {account.rejectionReason}</p>}
              {account.reviewStatus !== 'verified' && !DEMO_MODE && <div className="mt-3 flex gap-2"><button className="rounded-full bg-white px-4 py-2 text-sm font-semibold" disabled={busy} onClick={() => editAccount(account)}>Edit and resubmit</button><button className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-red-700" disabled={busy} onClick={() => void removeAccount(account)}>Delete</button></div>}
            </BubbleCard>
          ))}
        </div>
      )}

      <BubbleCard>
        <h2 className="font-bold">{editingSolar ? 'Edit solar declaration' : 'Register a solar installation'}</h2>
        <p className="mb-4 mt-1 text-sm text-ink/70">Only active, verified service accounts can be linked. Solar declarations require administrator approval.</p>
        {verifiedAccounts.length === 0 ? <p className="rounded-2xl bg-cloud p-3 text-sm">You need an active, verified service account before submitting a solar installation.</p> : (
          <form onSubmit={(event) => void saveSolar(event)} className="grid gap-3 md:grid-cols-3 md:items-end">
            <label className="text-sm font-semibold">Service account<select className={`${inputClass} mt-1`} required value={solarDraft.serviceAccountId} onChange={(event) => setSolarDraft({ ...solarDraft, serviceAccountId: event.target.value })}><option value="">Select verified account</option>{verifiedAccounts.map((account) => <option key={account.recordId} value={account.recordId}>{account.provider} · {account.accountNumber}</option>)}</select></label>
            <label className="text-sm font-semibold">Capacity (kW)<input className={`${inputClass} mt-1`} type="number" min="0.1" max="10000" step="0.1" required value={solarDraft.capacityKw} onChange={(event) => setSolarDraft({ ...solarDraft, capacityKw: event.target.value })} /></label>
            <label className="text-sm font-semibold">Installation date<input className={`${inputClass} mt-1`} type="date" required value={solarDraft.installedOn} onChange={(event) => setSolarDraft({ ...solarDraft, installedOn: event.target.value })} /></label>
            {!DEMO_MODE && <div className="flex gap-2 md:col-span-3"><button className={pillButton} disabled={busy}>{busy ? 'Saving…' : editingSolar ? 'Resubmit solar details' : 'Submit solar details'}</button>{editingSolar && <button type="button" className="rounded-full bg-cloud px-5 py-3 font-semibold" onClick={() => { setEditingSolar(null); setSolarDraft(emptySolar); }}>Cancel</button>}</div>}
          </form>
        )}
      </BubbleCard>
      {installations.loading ? <LoadingSkeleton className="h-32" /> : installations.error ? <ErrorState message={installations.error} onRetry={installations.reload} /> : installations.data?.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {installations.data.map((installation) => (
            <BubbleCard key={installation.id}>
              <div className="flex items-start justify-between gap-2"><h3 className="font-bold">{installation.capacityKw} kW solar system</h3>{reviewPill(installation.reviewStatus)}</div>
              <p className="mt-2 text-sm text-ink/70">Installed {installation.installedOn} · Account {accounts.data?.find((account) => account.recordId === installation.serviceAccountId)?.accountNumber ?? installation.serviceAccountId}</p>
              {installation.rejectionReason && <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">Admin note: {installation.rejectionReason}</p>}
              {installation.reviewStatus !== 'verified' && !DEMO_MODE && <div className="mt-3 flex gap-2"><button className="rounded-full bg-cloud px-4 py-2 text-sm font-semibold" disabled={busy} onClick={() => editInstallation(installation)}>Edit</button><button className="rounded-full bg-cloud px-4 py-2 text-sm font-semibold text-red-700" disabled={busy} onClick={() => void removeInstallation(installation)}>Delete</button></div>}
            </BubbleCard>
          ))}
        </div>
      ) : null}
    </div>
  );
}

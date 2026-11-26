import { useState, type FormEvent } from 'react';
import { adminApi, PAGE_SIZE, type AdminServiceAccount, type AdminSolarInstallation } from '../../services/adminApi';
import { useAsync } from '../../hooks/useAsync';
import { DEMO_MODE } from '../../services/runtime';
import { BubbleCard, EmptyState, ErrorState, inputClass, LoadingSkeleton, PageHeader, pillButton, StatusPill } from '../../components/ui';
import { Pager } from '../../components/admin/Pager';
import type { ReviewStatus, ServiceAddress } from '../../types';

const blankAddress: ServiceAddress = { line1: '', line2: '', barangay: '', city: '', province: '', postalCode: '' };
const blankSolar = { customerId: '', serviceAccountId: '', capacityKw: '', installedOn: '' };

function Review({ status }: { status: ReviewStatus }) {
  const tone = status === 'verified' ? 'good' : status === 'rejected' ? 'bad' : 'warn';
  return <StatusPill tone={tone}>{status === 'pending' ? 'Pending review' : status}</StatusPill>;
}

export default function Registry() {
  const [accountPage, setAccountPage] = useState(1);
  const [solarPage, setSolarPage] = useState(1);
  const customers = useAsync(() => adminApi.users({ page: 1, pageSize: 100 }), []);
  const accounts = useAsync(() => adminApi.serviceAccounts({ page: accountPage, pageSize: PAGE_SIZE }), [accountPage]);
  const allAccounts = useAsync(() => adminApi.serviceAccounts({ page: 1, pageSize: 100 }), []);
  const installations = useAsync(() => adminApi.solarInstallations({ page: solarPage, pageSize: PAGE_SIZE }), [solarPage]);
  const auditEvents = useAsync(() => adminApi.auditEvents({ page: 1, pageSize: PAGE_SIZE }), []);
  const [accountDraft, setAccountDraft] = useState({ customerId: '', provider: '', accountNumber: '' });
  const [address, setAddress] = useState<ServiceAddress>(blankAddress);
  const [editingAccount, setEditingAccount] = useState<string | null>(null);
  const [solarDraft, setSolarDraft] = useState(blankSolar);
  const [editingSolar, setEditingSolar] = useState<string | null>(null);
  const [rejectionReasons, setRejectionReasons] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function fail(reason: unknown) {
    setError(reason instanceof Error ? reason.message : 'The registry change could not be saved.');
    setNotice(null);
  }

  function refresh() {
    accounts.reload();
    allAccounts.reload();
    installations.reload();
    auditEvents.reload();
  }

  async function saveAccount(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const payload = { ...accountDraft, serviceAddress: address };
      if (editingAccount) await adminApi.updateServiceAccount(editingAccount, payload);
      else await adminApi.createServiceAccount(payload);
      setEditingAccount(null);
      setAccountDraft({ customerId: '', provider: '', accountNumber: '' });
      setAddress(blankAddress);
      refresh();
      setNotice(editingAccount ? 'Service account updated.' : 'Service account created.');
    } catch (reason) {
      fail(reason);
    } finally {
      setBusy(false);
    }
  }

  function editAccount(account: AdminServiceAccount) {
    setEditingAccount(account.id);
    setAccountDraft({ customerId: account.customerId, provider: account.provider, accountNumber: account.accountNumber });
    setAddress({ ...blankAddress, ...account.serviceAddress });
    setError(null);
    setNotice(null);
  }

  async function reviewAccount(account: AdminServiceAccount, reviewStatus: ReviewStatus) {
    const rejectionReason = reviewStatus === 'rejected' ? rejectionReasons[account.id]?.trim() ?? '' : '';
    if (reviewStatus === 'rejected' && !rejectionReason) {
      setError('Enter a reason before rejecting a service account.');
      setNotice(null);
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await adminApi.reviewServiceAccount(account.id, reviewStatus, rejectionReason);
      refresh();
      setNotice(`Service account ${account.id} marked ${reviewStatus}.`);
    } catch (reason) {
      fail(reason);
    } finally {
      setBusy(false);
    }
  }

  async function deleteAccount(account: AdminServiceAccount) {
    if (!window.confirm(`Delete service account ${account.accountNumber}?`)) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await adminApi.deleteServiceAccount(account.id);
      refresh();
      setNotice('Service account deleted.');
    } catch (reason) {
      fail(reason);
    } finally {
      setBusy(false);
    }
  }

  async function saveSolar(event: FormEvent) {
    event.preventDefault();
    const capacityKw = Number(solarDraft.capacityKw);
    if (!Number.isFinite(capacityKw) || capacityKw < 0.1) {
      setError('Solar capacity must be at least 0.1 kW.');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const payload = { ...solarDraft, capacityKw };
      if (editingSolar) await adminApi.updateSolarInstallation(editingSolar, payload);
      else await adminApi.createSolarInstallation(payload);
      setEditingSolar(null);
      setSolarDraft(blankSolar);
      refresh();
      setNotice(editingSolar ? 'Solar installation updated.' : 'Solar installation created.');
    } catch (reason) {
      fail(reason);
    } finally {
      setBusy(false);
    }
  }

  function editInstallation(installation: AdminSolarInstallation) {
    setEditingSolar(installation.id);
    setSolarDraft({
      customerId: installation.customerId,
      serviceAccountId: installation.serviceAccountId,
      capacityKw: String(installation.capacityKw),
      installedOn: installation.installedOn,
    });
    setError(null);
    setNotice(null);
  }

  async function reviewInstallation(installation: AdminSolarInstallation, reviewStatus: ReviewStatus) {
    const rejectionReason = reviewStatus === 'rejected' ? rejectionReasons[installation.id]?.trim() ?? '' : '';
    if (reviewStatus === 'rejected' && !rejectionReason) {
      setError('Enter a reason before rejecting a solar installation.');
      setNotice(null);
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await adminApi.reviewSolarInstallation(installation.id, reviewStatus, rejectionReason);
      refresh();
      setNotice(`Solar installation ${installation.id} marked ${reviewStatus}.`);
    } catch (reason) {
      fail(reason);
    } finally {
      setBusy(false);
    }
  }

  async function deleteInstallation(installation: AdminSolarInstallation) {
    if (!window.confirm(`Delete solar installation ${installation.id}?`)) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await adminApi.deleteSolarInstallation(installation.id);
      refresh();
      setNotice('Solar installation deleted.');
    } catch (reason) {
      fail(reason);
    } finally {
      setBusy(false);
    }
  }

  const customerAccounts = allAccounts.data?.items.filter((account) =>
    account.customerId === solarDraft.customerId && account.reviewStatus === 'verified' && account.serviceStatus === 'active',
  ) ?? [];

  return (
    <div className="space-y-5">
      <PageHeader title="Customer Registry" subtitle="Manage service-account and solar records. Admin review decisions are recorded in the audit log." />
      {DEMO_MODE && <BubbleCard tone="peach"><p className="text-sm">Registry data is read-only in demo mode.</p></BubbleCard>}
      {error && <p role="alert" className="rounded-2xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {notice && <p role="status" className="rounded-2xl bg-mint p-3 text-sm">{notice}</p>}

      <BubbleCard>
        <h2 className="mb-3 font-bold">{editingAccount ? 'Edit service account' : 'Create service account for a customer'}</h2>
        {customers.error && <p role="alert" className="mb-3 text-sm text-red-700">{customers.error}</p>}
        <form onSubmit={(event) => void saveAccount(event)} className="grid gap-3 md:grid-cols-2">
          <label className="text-sm font-semibold">Customer<select className={`${inputClass} mt-1`} required value={accountDraft.customerId} onChange={(event) => setAccountDraft({ ...accountDraft, customerId: event.target.value })}><option value="">Select customer</option>{customers.data?.items.map((customer) => <option key={customer.id} value={customer.id}>{customer.name} · {customer.email}</option>)}</select></label>
          <label className="text-sm font-semibold">Utility provider<input className={`${inputClass} mt-1`} required maxLength={120} value={accountDraft.provider} onChange={(event) => setAccountDraft({ ...accountDraft, provider: event.target.value })} /></label>
          <label className="text-sm font-semibold">Account number<input className={`${inputClass} mt-1`} required maxLength={80} value={accountDraft.accountNumber} onChange={(event) => setAccountDraft({ ...accountDraft, accountNumber: event.target.value })} /></label>
          <label className="text-sm font-semibold">Street address<input className={`${inputClass} mt-1`} required maxLength={160} value={address.line1} onChange={(event) => setAddress({ ...address, line1: event.target.value })} /></label>
          <label className="text-sm font-semibold">Barangay<input className={`${inputClass} mt-1`} maxLength={100} value={address.barangay} onChange={(event) => setAddress({ ...address, barangay: event.target.value })} /></label>
          <label className="text-sm font-semibold">City/Municipality<input className={`${inputClass} mt-1`} required maxLength={100} value={address.city} onChange={(event) => setAddress({ ...address, city: event.target.value })} /></label>
          <label className="text-sm font-semibold">Province<input className={`${inputClass} mt-1`} required maxLength={100} value={address.province} onChange={(event) => setAddress({ ...address, province: event.target.value })} /></label>
          <label className="text-sm font-semibold">Postal code<input className={`${inputClass} mt-1`} maxLength={20} value={address.postalCode} onChange={(event) => setAddress({ ...address, postalCode: event.target.value })} /></label>
          {!DEMO_MODE && <div className="flex gap-2 md:col-span-2"><button className={pillButton} disabled={busy || customers.loading}>{busy ? 'Saving…' : editingAccount ? 'Save account' : 'Create account'}</button>{editingAccount && <button type="button" className="rounded-full bg-cloud px-5 py-3 font-semibold" onClick={() => { setEditingAccount(null); setAccountDraft({ customerId: '', provider: '', accountNumber: '' }); setAddress(blankAddress); }}>Cancel</button>}</div>}
        </form>
      </BubbleCard>

      <BubbleCard>
        <h2 className="mb-3 font-bold">Service accounts</h2>
        {accounts.loading ? <LoadingSkeleton className="h-40" /> : accounts.error ? <ErrorState message={accounts.error} onRetry={accounts.reload} /> : !accounts.data?.items.length ? <EmptyState title="No service accounts" hint="Customers can submit their account details from the Service page." /> : (
          <div className="space-y-4">
            {accounts.data.items.map((account) => (
              <div key={account.id} className="rounded-2xl bg-cloud p-4">
                <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold">{account.customerName} · {account.provider}</h3><Review status={account.reviewStatus} /></div>
                <p className="mt-1 text-sm">Account {account.accountNumber} · {[account.serviceAddress.line1, account.serviceAddress.city, account.serviceAddress.province].filter(Boolean).join(', ')}</p>
                {account.rejectionReason && <p className="mt-2 text-sm text-red-700">Rejection reason: {account.rejectionReason}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  <button className="rounded-full bg-white px-4 py-2 text-sm font-semibold" disabled={busy || DEMO_MODE} onClick={() => editAccount(account)}>Edit</button>
                  {account.reviewStatus !== 'verified' && <button className="rounded-full bg-emerald-100 px-4 py-2 text-sm font-semibold text-emerald-900" disabled={busy || DEMO_MODE} onClick={() => void reviewAccount(account, 'verified')}>Verify</button>}
                  {account.reviewStatus !== 'rejected' && <button className="rounded-full bg-red-50 px-4 py-2 text-sm font-semibold text-red-800" disabled={busy || DEMO_MODE} onClick={() => void reviewAccount(account, 'rejected')}>Reject</button>}
                  <button className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-red-700" disabled={busy || DEMO_MODE} onClick={() => void deleteAccount(account)}>Delete</button>
                  {account.reviewStatus !== 'rejected' && <input aria-label={`Rejection reason for ${account.id}`} className={`${inputClass} max-w-sm`} maxLength={500} placeholder="Reason required to reject" value={rejectionReasons[account.id] ?? ''} onChange={(event) => setRejectionReasons({ ...rejectionReasons, [account.id]: event.target.value })} />}
                </div>
              </div>
            ))}
            <Pager page={accountPage} pageSize={accounts.data.pageSize} total={accounts.data.total} onPage={setAccountPage} />
          </div>
        )}
      </BubbleCard>

      <BubbleCard>
        <h2 className="mb-3 font-bold">{editingSolar ? 'Edit solar installation' : 'Create solar installation for a customer'}</h2>
        <form onSubmit={(event) => void saveSolar(event)} className="grid gap-3 md:grid-cols-2">
          <label className="text-sm font-semibold">Customer<select className={`${inputClass} mt-1`} required value={solarDraft.customerId} onChange={(event) => setSolarDraft({ ...solarDraft, customerId: event.target.value, serviceAccountId: '' })}><option value="">Select customer</option>{customers.data?.items.map((customer) => <option key={customer.id} value={customer.id}>{customer.name} · {customer.email}</option>)}</select></label>
          <label className="text-sm font-semibold">Verified service account<select className={`${inputClass} mt-1`} required value={solarDraft.serviceAccountId} onChange={(event) => setSolarDraft({ ...solarDraft, serviceAccountId: event.target.value })}><option value="">Select verified account</option>{customerAccounts.map((account) => <option key={account.recordId} value={account.recordId}>{account.provider} · {account.accountNumber}</option>)}</select></label>
          <label className="text-sm font-semibold">Capacity (kW)<input className={`${inputClass} mt-1`} type="number" min="0.1" max="10000" step="0.1" required value={solarDraft.capacityKw} onChange={(event) => setSolarDraft({ ...solarDraft, capacityKw: event.target.value })} /></label>
          <label className="text-sm font-semibold">Installation date<input className={`${inputClass} mt-1`} type="date" required value={solarDraft.installedOn} onChange={(event) => setSolarDraft({ ...solarDraft, installedOn: event.target.value })} /></label>
          {!DEMO_MODE && <div className="flex gap-2 md:col-span-2"><button className={pillButton} disabled={busy || customers.loading}>{busy ? 'Saving…' : editingSolar ? 'Save solar record' : 'Create solar record'}</button>{editingSolar && <button type="button" className="rounded-full bg-cloud px-5 py-3 font-semibold" onClick={() => { setEditingSolar(null); setSolarDraft(blankSolar); }}>Cancel</button>}</div>}
        </form>
      </BubbleCard>

      <BubbleCard>
        <h2 className="mb-3 font-bold">Solar installations</h2>
        {installations.loading ? <LoadingSkeleton className="h-40" /> : installations.error ? <ErrorState message={installations.error} onRetry={installations.reload} /> : !installations.data?.items.length ? <EmptyState title="No solar declarations" hint="Customer declarations and admin-created records will appear here." /> : (
          <div className="space-y-4">
            {installations.data.items.map((installation) => (
              <div key={installation.id} className="rounded-2xl bg-cloud p-4">
                <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold">{installation.customerName} · {installation.capacityKw} kW</h3><Review status={installation.reviewStatus} /></div>
                <p className="mt-1 text-sm">Installed {installation.installedOn} · Service account {installation.serviceAccountId}</p>
                {installation.rejectionReason && <p className="mt-2 text-sm text-red-700">Rejection reason: {installation.rejectionReason}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  <button className="rounded-full bg-white px-4 py-2 text-sm font-semibold" disabled={busy || DEMO_MODE} onClick={() => editInstallation(installation)}>Edit</button>
                  {installation.reviewStatus !== 'verified' && <button className="rounded-full bg-emerald-100 px-4 py-2 text-sm font-semibold text-emerald-900" disabled={busy || DEMO_MODE} onClick={() => void reviewInstallation(installation, 'verified')}>Verify</button>}
                  {installation.reviewStatus !== 'rejected' && <button className="rounded-full bg-red-50 px-4 py-2 text-sm font-semibold text-red-800" disabled={busy || DEMO_MODE} onClick={() => void reviewInstallation(installation, 'rejected')}>Reject</button>}
                  <button className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-red-700" disabled={busy || DEMO_MODE} onClick={() => void deleteInstallation(installation)}>Delete</button>
                  {installation.reviewStatus !== 'rejected' && <input aria-label={`Rejection reason for ${installation.id}`} className={`${inputClass} max-w-sm`} maxLength={500} placeholder="Reason required to reject" value={rejectionReasons[installation.id] ?? ''} onChange={(event) => setRejectionReasons({ ...rejectionReasons, [installation.id]: event.target.value })} />}
                </div>
              </div>
            ))}
            <Pager page={solarPage} pageSize={installations.data.pageSize} total={installations.data.total} onPage={setSolarPage} />
          </div>
        )}
      </BubbleCard>

      <BubbleCard>
        <h2 className="mb-3 font-bold">Admin audit trail</h2>
        {auditEvents.loading ? <LoadingSkeleton className="h-32" /> : auditEvents.error ? <ErrorState message={auditEvents.error} onRetry={auditEvents.reload} /> : !auditEvents.data?.items.length ? <p className="text-sm text-ink/70">Verification and registry actions will be recorded here.</p> : (
          <ul className="space-y-2 text-sm">{auditEvents.data.items.map((event) => <li key={event.id} className="rounded-2xl bg-cloud p-3"><span className="font-semibold">{event.action}</span> · {event.entityType} {event.entityId}<span className="block text-xs text-ink/60">{event.actorRole} · {new Date(event.createdAt).toLocaleString()}</span></li>)}</ul>
        )}
      </BubbleCard>
    </div>
  );
}

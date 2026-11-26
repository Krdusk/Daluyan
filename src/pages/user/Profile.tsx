import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../../services/api';
import { useAsync } from '../../hooks/useAsync';
import { BubbleCard, ErrorState, inputClass, LoadingSkeleton, PageHeader, pillButton } from '../../components/ui';

export default function Profile() {
  const { data, error, loading, reload } = useAsync(api.profile, []);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [preferredContactMethod, setPreferredContactMethod] = useState<'email' | 'phone'>('email');
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (data) { setName(data.fullName); setPhone(data.phone); setPreferredContactMethod(data.preferredContactMethod); }
  }, [data]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) return setStatus({ ok: false, text: 'Enter your full name.' });
    setBusy(true);
    try {
      await api.updateProfile({ fullName: name.trim(), phone: phone.trim(), preferredContactMethod });
      setStatus({ ok: true, text: 'Profile saved.' });
    } catch (err) {
      setStatus({ ok: false, text: err instanceof Error ? err.message : 'Could not save your profile.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Profile" subtitle="Keep your contact details current." />
      {loading ? <LoadingSkeleton className="h-64" /> : error ? <ErrorState message={error} onRetry={reload} /> : (
        <BubbleCard>
          <form onSubmit={submit} className="max-w-md space-y-4" noValidate>
            <label className="block text-sm font-semibold">Full name<input className={`${inputClass} mt-1`} value={name} onChange={(e) => setName(e.target.value)} /></label>
            <label className="block text-sm font-semibold">Email<input className={`${inputClass} mt-1 bg-cloud`} value={data?.email ?? ''} readOnly aria-describedby="email-note" /></label>
            <p id="email-note" className="-mt-2 text-xs text-ink/60">Your email is tied to your sign-in and cannot be changed here.</p>
            <label className="block text-sm font-semibold">Phone<input className={`${inputClass} mt-1`} type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
            <label className="block text-sm font-semibold">Preferred contact method<select className={`${inputClass} mt-1`} value={preferredContactMethod} onChange={(e) => setPreferredContactMethod(e.target.value as 'email' | 'phone')}><option value="email">Email</option><option value="phone">Phone</option></select></label>
            {status && <p role={status.ok ? 'status' : 'alert'} className={`rounded-2xl p-3 text-sm ${status.ok ? 'bg-mint' : 'bg-red-50 text-red-800'}`}>{status.text}</p>}
            <button className={pillButton} disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
          </form>
        </BubbleCard>
      )}
    </div>
  );
}

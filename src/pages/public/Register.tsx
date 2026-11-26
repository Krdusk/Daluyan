import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthLayout, Field } from '../../components/AuthLayout';
import { pillButton } from '../../components/ui';
import { useAuth } from '../../auth/AuthContext';

export default function Register() {
  const { signUp } = useAuth();
  const navigate = useNavigate();
  const [f, setF] = useState({ name: '', email: '', password: '', confirm: '', consent: false });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: k === 'consent' ? e.target.checked : e.target.value });

  async function submit(e: FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (f.name.trim().length < 2) next.name = 'Enter your full name.';
    if (!/^\S+@\S+\.\S+$/.test(f.email)) next.email = 'Enter a valid email address.';
    if (f.password.length < 12) next.password = 'Use at least 12 characters.';
    if (f.confirm !== f.password) next.confirm = 'Passwords do not match.';
    if (!f.consent) next.consent = 'Accept the data notice to continue.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      const { needsConfirmation } = await signUp(f.name.trim(), f.email.trim(), f.password);
      if (needsConfirmation) setNotice('Check your email to confirm your account, then sign in.');
      else navigate('/dashboard', { replace: true });
    } catch (err) {
      setErrors({ form: err instanceof Error ? err.message : 'Sign-up failed. Try again.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout title="Create your account" subtitle="Track and protect your electricity data.">
      {notice ? (
        <div role="status" className="space-y-4"><p className="rounded-2xl bg-mint p-4 text-sm">{notice}</p><Link to="/login" className={`${pillButton} block text-center`}>Go to sign in</Link></div>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Field label="Full name" autoComplete="name" value={f.name} onChange={set('name')} error={errors.name} />
          <Field label="Email" type="email" autoComplete="email" value={f.email} onChange={set('email')} error={errors.email} />
          <Field label="Password (12+ characters)" type="password" autoComplete="new-password" value={f.password} onChange={set('password')} error={errors.password} />
          <Field label="Confirm password" type="password" autoComplete="new-password" value={f.confirm} onChange={set('confirm')} error={errors.confirm} />
          <label className="flex items-start gap-2 text-xs">
            <input type="checkbox" checked={f.consent} onChange={set('consent')} className="mt-0.5 accent-brand" />
            <span>I understand that DALUYAN analyzes my electricity consumption data to detect anomalies and protect data integrity.</span>
          </label>
          {errors.consent && <p role="alert" className="text-xs text-red-700">{errors.consent}</p>}
          {errors.form && <p role="alert" className="rounded-2xl bg-red-50 p-3 text-sm text-red-800">{errors.form}</p>}
          <button className={`${pillButton} w-full`} disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
          <p className="text-center text-sm">Already registered? <Link to="/login" className="font-semibold text-brand">Sign in</Link></p>
        </form>
      )}
    </AuthLayout>
  );
}

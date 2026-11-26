import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthLayout, Field } from '../../components/AuthLayout';
import { pillButton } from '../../components/ui';
import { useAuth } from '../../auth/AuthContext';
import { adminApi } from '../../services/adminApi';

export default function AdminLogin() {
  const { signIn, signOut, error: sessionError } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email) || !password) return setError('Enter your administrator email and password.');
    setBusy(true);
    setError(null);
    try {
      await signIn(email.trim(), password);
      if ((await adminApi.me()).role !== 'admin') {
        await signOut();
        throw new Error('This account does not have administrator access.');
      }
      navigate('/admin/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout title="Administrator sign in" subtitle="Access is verified by the server. Accounts are issued by your organization.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {(error || sessionError) && <p role="alert" className="rounded-2xl bg-red-50 p-3 text-sm text-red-800">{error ?? sessionError}</p>}
        <button className={`${pillButton} w-full`} disabled={busy}>{busy ? 'Verifying…' : 'Sign in'}</button>
      </form>
    </AuthLayout>
  );
}

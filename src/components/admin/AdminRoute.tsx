import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { useAsync } from '../../hooks/useAsync';
import { adminApi } from '../../services/adminApi';
import { ErrorState, LoadingSkeleton } from '../ui';

export function AdminRoute() {
  const { user, loading, signOut } = useAuth();
  const me = useAsync(() => (user ? adminApi.me() : Promise.resolve(null)), [user?.id]);
  if (loading || (user && me.loading)) return <div className="p-6"><LoadingSkeleton className="h-64" /></div>;
  if (!user) return <Navigate to="/admin/login" replace />;
  if (me.error) return <div className="p-6"><ErrorState message={me.error} onRetry={me.reload} /><button onClick={() => void signOut()} className="mx-auto mt-4 block text-sm font-semibold text-brand">Sign out</button></div>;
  if (me.data?.role !== 'admin') return <Navigate to="/dashboard" replace />;
  return <Outlet context={me.data} />;
}

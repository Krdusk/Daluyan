import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import { EvidencePill } from '../components/ui';
import { ProtectedRoute } from '../components/ProtectedRoute';

const auth = vi.hoisted(() => ({ value: { user: null as null | { role: string }, loading: false } }));
vi.mock('../auth/AuthContext', () => ({ useAuth: () => auth.value }));

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<p>login page</p>} />
        <Route path="/admin/dashboard" element={<p>admin page</p>} />
        <Route element={<ProtectedRoute />}><Route path="/dashboard" element={<p>customer page</p>} /></Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe('EvidencePill', () => {
  it('preserves backend evidence statuses as distinct labels', () => {
    render(<><EvidencePill value="verified" /><EvidencePill value="insufficient_evidence" /><EvidencePill value="integrity_failure" /></>);
    expect(screen.getByText('Verified')).toBeTruthy();
    expect(screen.getByText('Insufficient evidence')).toBeTruthy();
    expect(screen.getByText('Integrity check failed')).toBeTruthy();
  });
});

describe('ProtectedRoute', () => {
  it('redirects unauthenticated users to login', () => {
    auth.value = { user: null, loading: false };
    renderAt('/dashboard');
    expect(screen.getByText('login page')).toBeTruthy();
  });
  it('redirects admins to the admin dashboard', () => {
    auth.value = { user: { role: 'admin' }, loading: false };
    renderAt('/dashboard');
    expect(screen.getByText('admin page')).toBeTruthy();
  });
  it('renders customer pages for customers', () => {
    auth.value = { user: { role: 'customer' }, loading: false };
    renderAt('/dashboard');
    expect(screen.getByText('customer page')).toBeTruthy();
  });
});

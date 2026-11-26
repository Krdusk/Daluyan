import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import { AdminRoute } from '../components/admin/AdminRoute';

const state = vi.hoisted(() => ({ auth: { user: null as null | { id: string }, loading: false, signOut: () => Promise.resolve() }, role: 'admin' }));
vi.mock('../auth/AuthContext', () => ({ useAuth: () => state.auth }));
vi.mock('../services/adminApi', () => ({ adminApi: { me: () => Promise.resolve({ id: '1', name: 'A', role: state.role }) } }));

function renderAdmin() {
  return render(
    <MemoryRouter initialEntries={['/admin/dashboard']}>
      <Routes>
        <Route path="/admin/login" element={<p>admin login</p>} />
        <Route path="/dashboard" element={<p>customer home</p>} />
        <Route element={<AdminRoute />}><Route path="/admin/dashboard" element={<p>admin home</p>} /></Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe('AdminRoute', () => {
  it('sends signed-out visitors to the admin login', () => {
    state.auth.user = null;
    renderAdmin();
    expect(screen.getByText('admin login')).toBeTruthy();
  });
  it('shows admin pages when the server confirms the admin role', async () => {
    state.auth.user = { id: 'u' };
    state.role = 'admin';
    renderAdmin();
    expect(await screen.findByText('admin home')).toBeTruthy();
  });
  it('sends customers away when the server reports a non-admin role', async () => {
    state.auth.user = { id: 'u2' };
    state.role = 'customer';
    renderAdmin();
    expect(await screen.findByText('customer home')).toBeTruthy();
  });
});

describe('adminApi demo mode', () => {
  it('filters and paginates meters and labels scenarios as simulated', async () => {
    vi.resetModules();
    vi.doUnmock('../services/adminApi');
    vi.stubEnv('VITE_DEMO_MODE', 'true');
    const { adminApi } = await vi.importActual<typeof import('../services/adminApi')>('../services/adminApi');
    const page = await adminApi.meters({ page: 2 });
    expect(page.items).toHaveLength(8);
    expect(page.total).toBe(24);
    const bad = await adminApi.meters({ page: 1, filter: 'integrity_failure' });
    expect(bad.items.every((m) => m.integrity === 'integrity_failure')).toBe(true);
    const run = await adminApi.runScenario('altered_data');
    expect(run.simulated).toBe(true);
    expect(run.steps.some((s) => s.status === 'integrity_failure')).toBe(true);
  });
});

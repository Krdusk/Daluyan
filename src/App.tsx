import { lazy, Suspense } from 'react';
import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { ProtectedRoute, PublicOnlyRoute } from './components/ProtectedRoute';
import { AppShell } from './components/AppShell';
import Login from './pages/public/Login';
import Register from './pages/public/Register';
import ForgotPassword from './pages/public/ForgotPassword';
import Dashboard from './pages/user/Dashboard';
import Consumption from './pages/user/Consumption';
import Solar from './pages/user/Solar';
import Alerts from './pages/user/Alerts';
import Reports from './pages/user/Reports';
import Profile from './pages/user/Profile';
import Settings from './pages/user/Settings';
import ServiceAccounts from './pages/user/ServiceAccounts';
import NotFound from './pages/NotFound';
import { AdminRoute } from './components/admin/AdminRoute';
import { AdminShell } from './components/admin/AdminShell';
import { LoadingSkeleton } from './components/ui';

const AdminLogin = lazy(() => import('./pages/admin/AdminLogin'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const Meters = lazy(() => import('./pages/admin/Meters'));
const Anomalies = lazy(() => import('./pages/admin/Anomalies'));
const Investigations = lazy(() => import('./pages/admin/Investigations'));
const InvestigationDetail = lazy(() => import('./pages/admin/InvestigationDetail'));
const Evidence = lazy(() => import('./pages/admin/Evidence'));
const AdminReports = lazy(() => import('./pages/admin/AdminReports'));
const Users = lazy(() => import('./pages/admin/Users'));
const DemoLab = lazy(() => import('./pages/admin/DemoLab'));
const AdminSettings = lazy(() => import('./pages/admin/AdminSettings'));
const Registry = lazy(() => import('./pages/admin/Registry'));

function AdminBoundary() {
  return <Suspense fallback={<div className="p-6"><LoadingSkeleton className="h-64" /></div>}><Outlet /></Suspense>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
      </Route>
      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/consumption" element={<Consumption />} />
          <Route path="/solar" element={<Solar />} />
          <Route path="/alerts" element={<Alerts />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/service-accounts" element={<ServiceAccounts />} />
        </Route>
      </Route>
      <Route path="/admin" element={<AdminBoundary />}>
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="login" element={<AdminLogin />} />
        <Route element={<AdminRoute />}>
          <Route element={<AdminShell />}>
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="meters" element={<Meters />} />
            <Route path="anomalies" element={<Anomalies />} />
            <Route path="investigations" element={<Investigations />} />
            <Route path="investigations/:id" element={<InvestigationDetail />} />
            <Route path="evidence" element={<Evidence />} />
            <Route path="reports" element={<AdminReports />} />
            <Route path="users" element={<Users />} />
            <Route path="registry" element={<Registry />} />
            <Route path="demo-lab" element={<DemoLab />} />
            <Route path="settings" element={<AdminSettings />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

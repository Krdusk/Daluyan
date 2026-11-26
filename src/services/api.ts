import type { Alert, Profile, Reading, Report, ServiceAccount, SolarInfo, SolarInstallation, Summary } from '../types';
import { DEMO_MODE } from './runtime';
import { request } from './http';
import { demoAlerts, demoProfile, demoReadings, demoReports, demoSolar, demoSummary } from './demoFixtures';

const base = '/user';

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function send(path: string, init: RequestInit = {}): Promise<Response> {
  try {
    return await request(`${base}${path}`, init);
  } catch (e) {
    const status = e && typeof e === 'object' && 'status' in e && typeof e.status === 'number' ? e.status : 0;
    if (status === 401) throw new ApiError('Your session has expired. Sign in again.', status);
    throw new ApiError(e instanceof Error ? e.message : 'The request failed.', status);
  }
}

const json = async <T>(path: string, init?: RequestInit): Promise<T> => (await send(path, init)).json() as Promise<T>;
const unavailableInDemo = (): never => { throw new ApiError('Customer registry changes require the MongoDB backend; demo data is read-only.', 503); };

function demoCsv(report: Report): Blob {
  const rows = demoReadings.map((r) => `${r.date},${r.kwh},${r.expectedKwh},${r.quality}`);
  return new Blob([`DEMO DATA - ${report.title}\ndate,kwh,expected_kwh,quality\n${rows.join('\n')}\n`], { type: 'text/csv' });
}

export const api = {
  summary: (): Promise<Summary> => (DEMO_MODE ? Promise.resolve(demoSummary) : json('/summary')),
  consumption: (from: string, to: string): Promise<Reading[]> =>
    DEMO_MODE ? Promise.resolve(demoReadings.filter((r) => r.date >= from && r.date <= to)) : json(`/consumption?from=${from}&to=${to}`),
  solar: (): Promise<SolarInfo> => (DEMO_MODE ? Promise.resolve(demoSolar) : json('/solar')),
  alerts: (): Promise<Alert[]> => (DEMO_MODE ? Promise.resolve(demoAlerts.map((a) => ({ ...a }))) : json('/alerts')),
  setAlertRead: async (id: string, read: boolean): Promise<void> => {
    if (DEMO_MODE) {
      const a = demoAlerts.find((x) => x.id === id);
      if (a) a.read = read;
      return;
    }
    await send(`/alerts/${id}/read`, { method: 'PATCH', body: JSON.stringify({ read }) });
  },
  reports: (): Promise<Report[]> => (DEMO_MODE ? Promise.resolve(demoReports) : json('/reports')),
  downloadReport: async (report: Report): Promise<Blob> => (DEMO_MODE ? demoCsv(report) : (await send(`/reports/${report.id}/download`)).blob()),
  profile: (): Promise<Profile> => (DEMO_MODE ? Promise.resolve({ ...demoProfile }) : json('/profile')),
  updateProfile: async (p: Pick<Profile, 'fullName' | 'phone' | 'preferredContactMethod'>): Promise<Profile> => {
    if (DEMO_MODE) {
      Object.assign(demoProfile, p);
      return { ...demoProfile };
    }
    return json('/profile', { method: 'PUT', body: JSON.stringify(p) });
  },
  serviceAccounts: (): Promise<ServiceAccount[]> => DEMO_MODE ? Promise.resolve([]) : json('/service-accounts'),
  createServiceAccount: (data: Omit<ServiceAccount, 'id' | 'recordId' | 'customerId' | 'reviewStatus' | 'serviceStatus' | 'reviewedAt' | 'rejectionReason' | 'createdAt'>): Promise<ServiceAccount> =>
    DEMO_MODE ? unavailableInDemo() : json('/service-accounts', { method: 'POST', body: JSON.stringify(data) }),
  updateServiceAccount: (id: string, data: Omit<ServiceAccount, 'id' | 'recordId' | 'customerId' | 'reviewStatus' | 'serviceStatus' | 'reviewedAt' | 'rejectionReason' | 'createdAt'>): Promise<ServiceAccount> =>
    DEMO_MODE ? unavailableInDemo() : json(`/service-accounts/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteServiceAccount: async (id: string): Promise<void> => {
    if (DEMO_MODE) unavailableInDemo();
    await send(`/service-accounts/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
  solarInstallations: (): Promise<SolarInstallation[]> => DEMO_MODE ? Promise.resolve([]) : json('/solar-installations'),
  createSolarInstallation: (data: Pick<SolarInstallation, 'serviceAccountId' | 'capacityKw' | 'installedOn'>): Promise<SolarInstallation> =>
    DEMO_MODE ? unavailableInDemo() : json('/solar-installations', { method: 'POST', body: JSON.stringify(data) }),
  updateSolarInstallation: (id: string, data: Pick<SolarInstallation, 'serviceAccountId' | 'capacityKw' | 'installedOn'>): Promise<SolarInstallation> =>
    DEMO_MODE ? unavailableInDemo() : json(`/solar-installations/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteSolarInstallation: async (id: string): Promise<void> => {
    if (DEMO_MODE) unavailableInDemo();
    await send(`/solar-installations/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
};

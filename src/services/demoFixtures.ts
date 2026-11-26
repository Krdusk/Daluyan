import type { Alert, Profile, Reading, Report, SolarInfo, Summary } from '../types';

const day = 86_400_000;

function buildReadings(): Reading[] {
  const today = new Date();
  return Array.from({ length: 90 }, (_, i) => {
    const d = new Date(today.getTime() - (89 - i) * day);
    const expected = 11 + 2.5 * Math.sin(i / 6);
    const recorded = expected + 1.4 * Math.sin(i * 1.7);
    const quality = i === 41 ? 'integrity_failure' : i % 17 === 0 ? 'insufficient_evidence' : 'verified';
    return { date: d.toISOString().slice(0, 10), kwh: Math.round(recorded * 10) / 10, expectedKwh: Math.round(expected * 10) / 10, quality };
  });
}

export const demoReadings = buildReadings();
export const demoSummary: Summary = { monthKwh: 318.4, previousMonthKwh: 341.9, anomaly: 'review', evidence: 'verified', updatedAt: new Date().toISOString() };
export const demoSolar: SolarInfo = { registered: true, installedOn: '2024-03-12', capacityKw: 3.3 };
export const demoProfile: Profile = { fullName: 'Demo Customer', email: 'demo@daluyan.example', phone: '', preferredContactMethod: 'email' };
export const demoAlerts: Alert[] = [
  { id: 'a1', title: 'Usage higher than expected', detail: 'Recorded consumption exceeded the expected range for three days.', priority: 'high', read: false, createdAt: new Date(Date.now() - 2 * day).toISOString() },
  { id: 'a2', title: 'Some readings lack evidence', detail: 'A few daily readings could not be fully verified.', priority: 'medium', read: false, createdAt: new Date(Date.now() - 6 * day).toISOString() },
  { id: 'a3', title: 'Monthly report ready', detail: 'Your latest analysis report is available to download.', priority: 'low', read: true, createdAt: new Date(Date.now() - 12 * day).toISOString() },
];
export const demoReports: Report[] = [
  { id: 'r1', title: 'Monthly analysis', period: 'Last 30 days', createdAt: new Date(Date.now() - day).toISOString() },
  { id: 'r2', title: 'Quarterly analysis', period: 'Last 90 days', createdAt: new Date(Date.now() - 9 * day).toISOString() },
];

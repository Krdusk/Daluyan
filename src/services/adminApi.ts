import type { Evidence, Reading, ReviewStatus, ServiceAccount, SolarInstallation } from '../types';
import { DEMO_MODE } from './runtime';
import { request } from './http';
import * as fx from './adminFixtures';

export interface Paged<T> { items: T[]; total: number; page: number; pageSize: number }
export interface ListParams { page: number; pageSize?: number; q?: string; filter?: string; sort?: string; dir?: 'asc' | 'desc' }
export interface AdminMe { id: string; name: string; role: 'admin' | 'customer' }
export interface AdminMeter { id: string; customer: string; customerId: string; serviceAccountId: string | null; integrity: Evidence; lastReadingAt: string; avgKwh: number }
export interface AdminReading extends Reading { id: string }
export interface MeterDetail extends AdminMeter { readings: AdminReading[] }
export interface Anomaly { id: string; meterId: string; severity: 'low' | 'medium' | 'high'; detectedAt: string; explanation: string; integrity: Evidence; caseId: string | null }
export type CaseStatus = 'open' | 'in_review' | 'escalated' | 'closed';
export const caseStatuses: CaseStatus[] = ['open', 'in_review', 'escalated', 'closed'];
export interface Investigation { id: string; meterId: string; priority: 'low' | 'medium' | 'high'; assignee: string; status: CaseStatus; createdAt: string; evidenceSummary: string }
export interface EvidenceItem { id: string; caseId: string | null; meterId: string; recordedAt: string; hash: string; signature: 'valid' | 'invalid' | 'missing'; provenance: string }
export interface InvestigationDetail extends Investigation {
  readings: Reading[];
  assessment: { label: string; score: number; model: string } | null;
  evidence: EvidenceItem[];
  timeline: { at: string; text: string }[];
  notes: { at: string; author: string; text: string }[];
  nextSteps: string[];
}
export interface ReportItem { id: string; kind: string; title: string; createdAt: string }
export interface AdminUser { id: string; name: string; email: string; phone: string; meterIds: string[]; createdAt: string }
export interface AdminServiceAccount extends ServiceAccount { customerName: string }
export interface AdminSolarInstallation extends SolarInstallation { customerName: string }
export interface AuditEvent { id: string; actorId: string; actorRole: 'admin' | 'customer'; action: string; entityType: string; entityId: string; createdAt: string }
export interface AdminStats { meters: number; activeAnomalies: number; verifiedRecords: number; integrityFailures: number; pendingInvestigations: number; daily: { date: string; verified: number; anomalies: number; failures: number }[] }
export type ScenarioId = 'solar_drop' | 'incomplete_data' | 'altered_data';
export interface ScenarioStep { stage: 'original_record' | 'anomaly_detection' | 'integrity_verification' | 'investigation' | 'report'; status: Evidence | 'info'; detail: string }
export interface ScenarioResult { scenario: ScenarioId; simulated: true; source: 'backend' | 'demo_fixture'; steps: ScenarioStep[]; investigationId: string | null; reportId: string | null }

export const PAGE_SIZE = 8;
const base = '/admin';

export class AdminApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function send(path: string, init: RequestInit = {}): Promise<Response> {
  try {
    return await request(`${base}${path}`, init);
  } catch (e) {
    const status = e && typeof e === 'object' && 'status' in e && typeof e.status === 'number' ? e.status : 0;
    const message = status === 401 || status === 403
      ? 'The server did not authorize this administrator session.'
      : e instanceof Error ? e.message : 'The request failed.';
    throw new AdminApiError(message, status);
  }
}
const get = async <T>(path: string): Promise<T> => (await send(path)).json() as Promise<T>;
const post = async <T>(path: string, body: unknown): Promise<T> => (await send(path, { method: 'POST', body: JSON.stringify(body) })).json() as Promise<T>;
const qs = (p: ListParams) => new URLSearchParams(Object.entries({ page: p.page, pageSize: p.pageSize ?? PAGE_SIZE, q: p.q, filter: p.filter, sort: p.sort, dir: p.dir }).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => [k, String(v)])).toString();

function slice<T>(all: T[], p: ListParams, text: (x: T) => string, field?: (x: T) => string): Paged<T> {
  let rows = all.filter((x) => (!p.q || text(x).toLowerCase().includes(p.q.toLowerCase())) && (!p.filter || !field || field(x) === p.filter));
  if (p.sort) {
    const key = p.sort as keyof T;
    rows = [...rows].sort((a, b) => String(a[key]).localeCompare(String(b[key])) * (p.dir === 'desc' ? -1 : 1));
  }
  return { items: rows.slice((p.page - 1) * PAGE_SIZE, p.page * PAGE_SIZE), total: rows.length, page: p.page, pageSize: PAGE_SIZE };
}

const demo = <T>(v: T): Promise<T> => Promise.resolve(v);
const unavailableInDemo = (): never => { throw new AdminApiError('Meter and reading changes require the MongoDB backend; demo data is read-only.', 503); };
const caseNotes = new Map<string, InvestigationDetail['notes']>();
const statusOverride = new Map<string, CaseStatus>();
const patch = async <T>(path: string, body: unknown): Promise<T> =>
  (await send(path, { method: 'PATCH', body: JSON.stringify(body) })).json() as Promise<T>;

function demoDetail(id: string): InvestigationDetail {
  const inv = fx.investigations.find((i) => i.id === id);
  if (!inv) throw new AdminApiError('Investigation not found.', 404);
  return {
    ...inv, status: statusOverride.get(id) ?? inv.status, readings: fx.readingsFor(Number(id.slice(4))), assessment: { label: 'Demo fixture, not an ML output', score: 0, model: 'none' },
    evidence: fx.evidence.filter((e) => e.caseId === id), timeline: [{ at: inv.createdAt, text: 'Case opened from an anomaly.' }], notes: caseNotes.get(id) ?? [],
    nextSteps: ['Review the linked evidence signatures.', 'Contact the customer if integrity checks fail.'],
  };
}

const scenarioFixtures: Record<ScenarioId, { evidence: Evidence; detail: string[] }> = {
  solar_drop: { evidence: 'verified', detail: ['Original record stored with a valid signature.', 'Usage drop flagged, then matched to the declared solar registration.', 'Hash and signature verified.', 'Case opened and closed as legitimate.', 'Summary report prepared.'] },
  incomplete_data: { evidence: 'insufficient_evidence', detail: ['Original record has gaps in the stored series.', 'Anomaly score withheld because data is incomplete.', 'Verification returned insufficient evidence.', 'Case opened for a data request.', 'Summary report prepared.'] },
  altered_data: { evidence: 'integrity_failure', detail: ['Original record stored with a valid signature.', 'Stored values differ from the original.', 'Hash mismatch and invalid signature.', 'Case escalated for review.', 'Summary report prepared.'] },
};

export const adminApi = {
  me: (): Promise<AdminMe> => (DEMO_MODE ? demo({ id: 'demo-admin', name: 'Demo Admin', role: 'admin' }) : get('/me')),
  stats: (): Promise<AdminStats> => DEMO_MODE
    ? demo({ meters: fx.meters.length, activeAnomalies: fx.anomalies.length, verifiedRecords: fx.meters.filter((m) => m.integrity === 'verified').length * 30, integrityFailures: fx.meters.filter((m) => m.integrity === 'integrity_failure').length, pendingInvestigations: fx.investigations.filter((i) => i.status !== 'closed').length, daily: Array.from({ length: 14 }, (_, i) => ({ date: new Date(Date.now() - (13 - i) * 86_400_000).toISOString().slice(5, 10), verified: 40 + ((i * 7) % 11), anomalies: (i * 3) % 5, failures: i % 6 === 0 ? 2 : 0 })) })
    : get('/stats'),
  meters: (p: ListParams): Promise<Paged<AdminMeter>> => (DEMO_MODE ? demo(slice(fx.meters, p, (m) => `${m.id} ${m.customer}`, (m) => m.integrity)) : get(`/meters?${qs(p)}`)),
  createMeter: (serviceAccountId: string, id?: string): Promise<AdminMeter> => DEMO_MODE
    ? unavailableInDemo()
    : post('/meters', { serviceAccountId, ...(id ? { id } : {}) }),
  updateMeter: (id: string, serviceAccountId: string): Promise<AdminMeter> => DEMO_MODE
    ? unavailableInDemo()
    : patch(`/meters/${encodeURIComponent(id)}`, { serviceAccountId }),
  deleteMeter: async (id: string): Promise<void> => {
    if (DEMO_MODE) unavailableInDemo();
    await send(`/meters/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
  addMeterReadings: (id: string, readings: Reading[]): Promise<{ saved: number; meterId: string }> => DEMO_MODE
    ? unavailableInDemo()
    : post(`/meters/${encodeURIComponent(id)}/readings`, { readings }),
  createReading: (meterId: string, reading: Omit<Reading, 'id'>): Promise<AdminReading> => DEMO_MODE
    ? unavailableInDemo()
    : post(`/meters/${encodeURIComponent(meterId)}/readings`, reading),
  updateReading: (id: string, reading: Omit<Reading, 'id'>): Promise<AdminReading> => DEMO_MODE
    ? unavailableInDemo()
    : patch(`/readings/${encodeURIComponent(id)}`, reading),
  deleteReading: async (id: string): Promise<void> => {
    if (DEMO_MODE) unavailableInDemo();
    await send(`/readings/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
  meter: (id: string): Promise<MeterDetail> => DEMO_MODE
    ? demo({ ...fx.meters.find((m) => m.id === id)!, readings: fx.readingsFor(Number(id.slice(4))).map((reading) => ({ ...reading, id: reading.date })) })
    : get(`/meters/${encodeURIComponent(id)}`),
  anomalies: (p: ListParams): Promise<Paged<Anomaly>> => (DEMO_MODE ? demo(slice(fx.anomalies, p, (a) => `${a.id} ${a.meterId}`, (a) => a.severity)) : get(`/anomalies?${qs(p)}`)),
  createCase: (anomalyId: string): Promise<{ id: string }> => (DEMO_MODE ? demo({ id: fx.anomalies.find((a) => a.id === anomalyId)?.caseId ?? 'INV-300' }) : post(`/anomalies/${anomalyId}/investigation`, {})),
  investigations: (p: ListParams): Promise<Paged<Investigation>> => (DEMO_MODE ? demo(slice(fx.investigations.map((i) => ({ ...i, status: statusOverride.get(i.id) ?? i.status })), p, (i) => `${i.id} ${i.meterId}`, (i) => i.status)) : get(`/investigations?${qs(p)}`)),
  investigation: (id: string): Promise<InvestigationDetail> => (DEMO_MODE ? Promise.resolve().then(() => demoDetail(id)) : get(`/investigations/${id}`)),
  setStatus: async (id: string, status: CaseStatus): Promise<void> => {
    if (DEMO_MODE) { statusOverride.set(id, status); return; }
    await send(`/investigations/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
  },
  addNote: async (id: string, text: string): Promise<void> => {
    if (DEMO_MODE) { caseNotes.set(id, [...(caseNotes.get(id) ?? []), { at: new Date().toISOString(), author: 'Demo Admin', text }]); return; }
    await send(`/investigations/${id}/notes`, { method: 'POST', body: JSON.stringify({ text }) });
  },
  evidence: (p: ListParams): Promise<Paged<EvidenceItem>> => (DEMO_MODE ? demo(slice(fx.evidence, p, (e) => `${e.id} ${e.meterId} ${e.hash}`, (e) => e.signature)) : get(`/evidence?${qs(p)}`)),
  users: (p: ListParams): Promise<Paged<AdminUser>> => (DEMO_MODE ? demo(slice(fx.users, p, (u) => `${u.name} ${u.email}`)) : get(`/users?${qs(p)}`)),
  serviceAccounts: (p: ListParams): Promise<Paged<AdminServiceAccount>> => DEMO_MODE
    ? demo({ items: [], total: 0, page: p.page, pageSize: PAGE_SIZE })
    : get(`/service-accounts?${qs(p)}`),
  createServiceAccount: (data: { customerId: string; provider: string; accountNumber: string; serviceAddress: ServiceAccount['serviceAddress'] }): Promise<ServiceAccount> =>
    post('/service-accounts', data),
  updateServiceAccount: (id: string, data: { customerId?: string; provider?: string; accountNumber?: string; serviceAddress?: ServiceAccount['serviceAddress']; serviceStatus?: ServiceAccount['serviceStatus'] }): Promise<ServiceAccount> =>
    patch(`/service-accounts/${encodeURIComponent(id)}`, data),
  reviewServiceAccount: (id: string, reviewStatus: ReviewStatus, rejectionReason = ''): Promise<ServiceAccount> =>
    patch(`/service-accounts/${encodeURIComponent(id)}`, { reviewStatus, rejectionReason }),
  deleteServiceAccount: async (id: string): Promise<void> => {
    await send(`/service-accounts/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
  solarInstallations: (p: ListParams): Promise<Paged<AdminSolarInstallation>> => DEMO_MODE
    ? demo({ items: [], total: 0, page: p.page, pageSize: PAGE_SIZE })
    : get(`/solar-installations?${qs(p)}`),
  createSolarInstallation: (data: { customerId: string; serviceAccountId: string; capacityKw: number; installedOn: string }): Promise<SolarInstallation> =>
    post('/solar-installations', data),
  updateSolarInstallation: (id: string, data: { customerId?: string; serviceAccountId?: string; capacityKw?: number; installedOn?: string }): Promise<SolarInstallation> =>
    patch(`/solar-installations/${encodeURIComponent(id)}`, data),
  reviewSolarInstallation: (id: string, reviewStatus: ReviewStatus, rejectionReason = ''): Promise<SolarInstallation> =>
    patch(`/solar-installations/${encodeURIComponent(id)}`, { reviewStatus, rejectionReason }),
  deleteSolarInstallation: async (id: string): Promise<void> => {
    await send(`/solar-installations/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
  auditEvents: (p: ListParams): Promise<Paged<AuditEvent>> => DEMO_MODE
    ? demo({ items: [], total: 0, page: p.page, pageSize: PAGE_SIZE })
    : get(`/audit-events?${qs(p)}`),
  reports: (): Promise<ReportItem[]> => (DEMO_MODE ? demo([...fx.reports]) : get('/reports')),
  createReport: async (kind: string): Promise<ReportItem> => {
    if (DEMO_MODE) { const r = { id: `RP-${fx.reports.length + 1}`, kind, title: kind.replace(/_/g, ' '), createdAt: new Date().toISOString() }; fx.reports.unshift(r); return r; }
    return post('/reports', { kind });
  },
  downloadFile: async (kind: 'reports' | 'evidence', id: string): Promise<Blob> => (DEMO_MODE ? new Blob([`DEMO FILE ${kind} ${id}\n`], { type: 'text/plain' }) : (await send(`/${kind}/${id}/download`)).blob()),
  runScenario: async (scenario: ScenarioId): Promise<ScenarioResult> => {
    try {
      return { ...(await post<ScenarioResult>(`/demo/scenarios/${scenario}`, {})), simulated: true, source: 'backend' };
    } catch (e) {
      if (!DEMO_MODE) throw e;
      const f = scenarioFixtures[scenario];
      const stages = ['original_record', 'anomaly_detection', 'integrity_verification', 'investigation', 'report'] as const;
      return { scenario, simulated: true, source: 'demo_fixture', steps: stages.map((stage, i) => ({ stage, status: i === 0 ? 'info' : f.evidence, detail: f.detail[i]! })), investigationId: 'INV-300', reportId: 'RP-1' };
    }
  },
};

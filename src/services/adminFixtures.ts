import type { Evidence, Reading } from '../types';
import type { AdminMeter, AdminUser, Anomaly, EvidenceItem, Investigation, ReportItem } from './adminApi';

const day = 86_400_000;
const ago = (n: number) => new Date(Date.now() - n * day).toISOString();
const names = ['Santos', 'Reyes', 'Cruz', 'Bautista', 'Ocampo', 'Garcia', 'Mendoza', 'Torres', 'Flores', 'Ramos', 'Aquino', 'Castro'];
const integrity = (i: number): Evidence => (i % 11 === 3 ? 'integrity_failure' : i % 5 === 2 ? 'insufficient_evidence' : 'verified');
const hex = (i: number) => Array.from({ length: 8 }, (_, k) => ((i * 2654435761 + k * 40503) >>> 0).toString(16).padStart(8, '0')).join('');

export const users: AdminUser[] = names.map((n, i) => ({ id: `u${i + 1}`, name: `${n} Household`, email: `${n.toLowerCase()}@example.test`, phone: '', meterIds: [`MTR-${1000 + i * 2}`, `MTR-${1001 + i * 2}`], createdAt: ago(300 - i * 9) }));
export const meters: AdminMeter[] = Array.from({ length: 24 }, (_, i) => ({ id: `MTR-${1000 + i}`, customerId: users[Math.floor(i / 2)]!.id, serviceAccountId: null, customer: users[Math.floor(i / 2)]!.name, integrity: integrity(i), lastReadingAt: ago(i % 4), avgKwh: 8 + ((i * 7) % 9) }));
const explanations = ['Usage dropped sharply without a matching solar registration.', 'Consecutive readings are missing from the stored series.', 'Stored values differ from the originally recorded values.', 'Usage is above the expected range for the season.'];
export const anomalies: Anomaly[] = Array.from({ length: 18 }, (_, i) => ({ id: `AN-${200 + i}`, meterId: meters[(i * 5) % 24]!.id, severity: (['high', 'medium', 'low'] as const)[i % 3]!, detectedAt: ago(i * 0.8), explanation: explanations[i % 4]!, integrity: meters[(i * 5) % 24]!.integrity, caseId: i < 7 ? `INV-${300 + i}` : null }));
export const investigations: Investigation[] = Array.from({ length: 7 }, (_, i) => ({ id: `INV-${300 + i}`, meterId: anomalies[i]!.meterId, priority: anomalies[i]!.severity, assignee: ['A. Lim', 'R. Dizon', 'Unassigned'][i % 3]!, status: (['open', 'in_review', 'escalated', 'closed'] as const)[i % 4]!, createdAt: ago(i + 1), evidenceSummary: `${2 + (i % 3)} evidence records linked to ${anomalies[i]!.meterId}.` }));
export const evidence: EvidenceItem[] = Array.from({ length: 14 }, (_, i) => ({ id: `EV-${500 + i}`, caseId: i < 7 ? `INV-${300 + i}` : null, meterId: meters[i % 24]!.id, recordedAt: ago(i), hash: hex(i + 1), signature: (['valid', 'valid', 'missing', 'invalid'] as const)[i % 4]!, provenance: i % 4 === 3 ? 'Provenance chain broken.' : 'Meter gateway to ingest service.' }));
export const reports: ReportItem[] = [{ id: 'RP-1', kind: 'monthly_integrity', title: 'Monthly integrity summary', createdAt: ago(2) }];

export function readingsFor(seed: number): Reading[] {
  return Array.from({ length: 30 }, (_, i) => {
    const expected = 10 + 2 * Math.sin((i + seed) / 5);
    return { date: new Date(Date.now() - (29 - i) * day).toISOString().slice(0, 10), kwh: Math.round((expected + Math.sin(i * 1.9 + seed)) * 10) / 10, expectedKwh: Math.round(expected * 10) / 10, quality: integrity(i + seed) };
  });
}
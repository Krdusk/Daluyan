export type Evidence = 'verified' | 'insufficient_evidence' | 'integrity_failure';
export interface Reading { date: string; kwh: number; expectedKwh: number; quality: Evidence }
export interface Alert { id: string; title: string; detail: string; priority: 'high' | 'medium' | 'low'; read: boolean; createdAt: string }
export interface Report { id: string; title: string; period: string; createdAt: string }
export interface SolarInfo { registered: boolean; installedOn: string | null; capacityKw: number | null }
export interface Summary { monthKwh: number; previousMonthKwh: number; anomaly: 'none' | 'review' | 'flagged'; evidence: Evidence; updatedAt: string }
export interface Profile { fullName: string; email: string; phone: string; preferredContactMethod: 'email' | 'phone' }
export type ReviewStatus = 'pending' | 'verified' | 'rejected';
export interface ServiceAddress {
  line1: string;
  line2: string;
  barangay: string;
  city: string;
  province: string;
  postalCode: string;
}
export interface ServiceAccount {
  id: string;
  recordId: string;
  customerId: string;
  provider: string;
  accountNumber: string;
  serviceAddress: ServiceAddress;
  reviewStatus: ReviewStatus;
  serviceStatus: 'active' | 'inactive';
  reviewedAt: string | null;
  rejectionReason: string;
  createdAt: string;
}
export interface SolarInstallation {
  id: string;
  customerId: string;
  serviceAccountId: string;
  capacityKw: number;
  installedOn: string;
  reviewStatus: ReviewStatus;
  reviewedAt: string | null;
  rejectionReason: string;
  createdAt: string;
}
export interface AppUser { id: string; email: string; name: string; role: 'customer' | 'admin' }

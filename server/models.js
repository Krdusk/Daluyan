import mongoose from 'mongoose';

const { Schema } = mongoose;

const userSchema = new Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['customer', 'admin'], default: 'customer', required: true },
  phone: { type: String, default: '' },
  solar: {
    registered: { type: Boolean, default: false },
    installedOn: { type: String, default: null },
    capacityKw: { type: Number, default: null },
  },
}, { timestamps: true });

const customerProfileSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  phone: { type: String, default: '', maxlength: 40 },
  preferredContactMethod: { type: String, enum: ['email', 'phone'], default: 'email' },
}, { timestamps: true });

const serviceAccountSchema = new Schema({
  id: { type: String, required: true, unique: true },
  customerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  provider: { type: String, required: true, trim: true, maxlength: 120 },
  accountNumber: { type: String, required: true, trim: true, maxlength: 80 },
  serviceAddress: {
    line1: { type: String, required: true, trim: true, maxlength: 160 },
    line2: { type: String, default: '', trim: true, maxlength: 160 },
    barangay: { type: String, default: '', trim: true, maxlength: 100 },
    city: { type: String, required: true, trim: true, maxlength: 100 },
    province: { type: String, required: true, trim: true, maxlength: 100 },
    postalCode: { type: String, default: '', trim: true, maxlength: 20 },
  },
  reviewStatus: { type: String, enum: ['pending', 'verified', 'rejected'], default: 'pending', index: true },
  serviceStatus: { type: String, enum: ['active', 'inactive'], default: 'active' },
  reviewedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  reviewedAt: { type: Date, default: null },
  rejectionReason: { type: String, default: '', maxlength: 500 },
}, { timestamps: true });
serviceAccountSchema.index({ provider: 1, accountNumber: 1 }, { unique: true });

const solarInstallationSchema = new Schema({
  id: { type: String, required: true, unique: true },
  customerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  serviceAccountId: { type: Schema.Types.ObjectId, ref: 'ServiceAccount', required: true, index: true },
  capacityKw: { type: Number, required: true, min: 0.1, max: 10000 },
  installedOn: { type: String, required: true },
  reviewStatus: { type: String, enum: ['pending', 'verified', 'rejected'], default: 'pending', index: true },
  reviewedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  reviewedAt: { type: Date, default: null },
  rejectionReason: { type: String, default: '', maxlength: 500 },
}, { timestamps: true });

const meterSchema = new Schema({
  id: { type: String, required: true, unique: true },
  customerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  serviceAccountId: { type: Schema.Types.ObjectId, ref: 'ServiceAccount', default: null, index: true },
  integrity: { type: String, enum: ['verified', 'insufficient_evidence', 'integrity_failure'], default: 'insufficient_evidence' },
  lastReadingAt: { type: Date, default: null },
  avgKwh: { type: Number, default: 0 },
}, { timestamps: true });

const readingSchema = new Schema({
  ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  meterId: { type: String, required: true, index: true },
  date: { type: String, required: true },
  kwh: { type: Number, required: true, min: 0 },
  expectedKwh: { type: Number, required: true, min: 0 },
  quality: { type: String, enum: ['verified', 'insufficient_evidence', 'integrity_failure'], required: true },
}, { timestamps: true });
readingSchema.index({ ownerId: 1, date: 1 });
readingSchema.index({ meterId: 1, date: 1 }, { unique: true });

const alertSchema = new Schema({
  id: { type: String, required: true, unique: true },
  ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true },
  detail: { type: String, required: true },
  priority: { type: String, enum: ['high', 'medium', 'low'], required: true },
  read: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});

const reportSchema = new Schema({
  id: { type: String, required: true, unique: true },
  ownerId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  kind: { type: String, required: true },
  title: { type: String, required: true },
  period: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now },
});

const anomalySchema = new Schema({
  id: { type: String, required: true, unique: true },
  meterId: { type: String, required: true, index: true },
  severity: { type: String, enum: ['low', 'medium', 'high'], required: true },
  detectedAt: { type: Date, default: Date.now },
  explanation: { type: String, required: true },
  integrity: { type: String, enum: ['verified', 'insufficient_evidence', 'integrity_failure'], required: true },
  caseId: { type: String, default: null },
});

const investigationSchema = new Schema({
  id: { type: String, required: true, unique: true },
  meterId: { type: String, required: true, index: true },
  priority: { type: String, enum: ['low', 'medium', 'high'], required: true },
  assignee: { type: String, default: 'Unassigned' },
  status: { type: String, enum: ['open', 'in_review', 'escalated', 'closed'], default: 'open' },
  createdAt: { type: Date, default: Date.now },
  evidenceSummary: { type: String, default: '' },
  timeline: [{ at: { type: Date, default: Date.now }, text: { type: String, required: true } }],
  notes: [{ at: { type: Date, default: Date.now }, author: { type: String, required: true }, text: { type: String, required: true } }],
  assessment: {
    label: { type: String, default: null },
    score: { type: Number, default: null },
    model: { type: String, default: null },
  },
});

const evidenceSchema = new Schema({
  id: { type: String, required: true, unique: true },
  caseId: { type: String, default: null, index: true },
  meterId: { type: String, required: true, index: true },
  recordedAt: { type: Date, default: Date.now },
  hash: { type: String, required: true },
  signature: { type: String, enum: ['valid', 'invalid', 'missing'], required: true },
  provenance: { type: String, required: true },
});

const auditEventSchema = new Schema({
  actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  actorRole: { type: String, enum: ['customer', 'admin'], required: true },
  action: { type: String, required: true, maxlength: 100 },
  entityType: { type: String, required: true, maxlength: 100 },
  entityId: { type: String, required: true, maxlength: 120 },
  createdAt: { type: Date, default: Date.now, index: true },
});

export const User = mongoose.model('User', userSchema);
export const CustomerProfile = mongoose.model('CustomerProfile', customerProfileSchema);
export const ServiceAccount = mongoose.model('ServiceAccount', serviceAccountSchema);
export const SolarInstallation = mongoose.model('SolarInstallation', solarInstallationSchema);
export const Meter = mongoose.model('Meter', meterSchema);
export const Reading = mongoose.model('Reading', readingSchema);
export const Alert = mongoose.model('Alert', alertSchema);
export const Report = mongoose.model('Report', reportSchema);
export const Anomaly = mongoose.model('Anomaly', anomalySchema);
export const Investigation = mongoose.model('Investigation', investigationSchema);
export const Evidence = mongoose.model('Evidence', evidenceSchema);
export const AuditEvent = mongoose.model('AuditEvent', auditEventSchema);

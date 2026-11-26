import 'dotenv/config';
import crypto from 'node:crypto';
import express from 'express';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import {
  Alert, Anomaly, AuditEvent, CustomerProfile, Evidence, Investigation, Meter, Reading, Report,
  ServiceAccount, SolarInstallation, User,
} from './models.js';

const app = express();
const port = Number(process.env.PORT || 8000);
const jwtSecret = process.env.JWT_SECRET;
const investigationStatuses = ['open', 'in_review', 'escalated', 'closed'];
const scenarios = {
  solar_drop: {
    evidence: 'verified',
    detail: ['No records were changed.', 'A simulated usage drop was matched to a declared solar installation.', 'The simulated record passed integrity verification.', 'A simulated case was resolved as legitimate.', 'A simulated summary report was prepared.'],
  },
  incomplete_data: {
    evidence: 'insufficient_evidence',
    detail: ['No records were changed.', 'A simulated reading series contains gaps.', 'The simulated result is insufficient evidence.', 'A simulated case was opened for review.', 'A simulated summary report was prepared.'],
  },
  altered_data: {
    evidence: 'integrity_failure',
    detail: ['No records were changed.', 'A simulated stored value differs from its original.', 'The simulated hash check failed.', 'A simulated case was escalated for review.', 'A simulated summary report was prepared.'],
  },
};

if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required.');
if (!jwtSecret || jwtSecret.length < 32) throw new Error('JWT_SECRET must be at least 32 characters.');

app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_ORIGIN ? process.env.CLIENT_ORIGIN.split(',').map((x) => x.trim()) : false }));
app.use(express.json({ limit: '100kb' }));
app.use((req, _res, next) => {
  req.body ??= {};
  next();
});
app.use('/api/v1/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false }));

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const makeId = (prefix) => `${prefix}-${crypto.randomUUID().toUpperCase()}`;
const userView = (user) => ({ id: String(user._id), name: user.name, email: user.email, role: user.role });
const sessionView = (user) => ({
  token: jwt.sign({ sub: String(user._id) }, jwtSecret, { expiresIn: '8h', issuer: 'daluyan-api', audience: 'daluyan-client' }),
  user: userView(user),
});
const asyncRoute = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const validEmail = (email) => typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && email.length <= 254;
const validDay = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(`${value}T00:00:00.000Z`)) && new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) === value;
const trimText = (value, max = 160) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const asIso = (value) => new Date(value).toISOString();
const reportView = (report) => ({
  id: report.id,
  kind: report.kind,
  title: report.title,
  createdAt: asIso(report.createdAt),
});
const customerProfileView = (profile, user) => ({
  userId: String(user._id),
  fullName: user.name,
  email: user.email,
  phone: profile.phone,
  preferredContactMethod: profile.preferredContactMethod,
});
const serviceAccountView = (account) => ({
  id: account.id,
  recordId: String(account._id),
  customerId: String(account.customerId),
  provider: account.provider,
  accountNumber: account.accountNumber,
  serviceAddress: account.serviceAddress,
  reviewStatus: account.reviewStatus,
  serviceStatus: account.serviceStatus,
  reviewedAt: account.reviewedAt ? asIso(account.reviewedAt) : null,
  rejectionReason: account.rejectionReason,
  createdAt: asIso(account.createdAt),
});
const solarInstallationView = (installation) => ({
  id: installation.id,
  customerId: String(installation.customerId),
  serviceAccountId: String(installation.serviceAccountId),
  capacityKw: installation.capacityKw,
  installedOn: installation.installedOn,
  reviewStatus: installation.reviewStatus,
  reviewedAt: installation.reviewedAt ? asIso(installation.reviewedAt) : null,
  rejectionReason: installation.rejectionReason,
  createdAt: asIso(installation.createdAt),
});

async function ensureCustomerProfile(user) {
  return CustomerProfile.findOneAndUpdate(
    { userId: user._id },
    { $setOnInsert: { userId: user._id, phone: user.phone ?? '', preferredContactMethod: 'email' } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
}

function serviceAccountFields(body) {
  const provider = trimText(body.provider, 120);
  const accountNumber = trimText(body.accountNumber, 80);
  const address = body.serviceAddress && typeof body.serviceAddress === 'object' ? body.serviceAddress : {};
  const serviceAddress = {
    line1: trimText(address.line1, 160),
    line2: trimText(address.line2, 160),
    barangay: trimText(address.barangay, 100),
    city: trimText(address.city, 100),
    province: trimText(address.province, 100),
    postalCode: trimText(address.postalCode, 20),
  };
  if (!provider || !accountNumber || !serviceAddress.line1 || !serviceAddress.city || !serviceAddress.province) {
    throw new HttpError(400, 'Provider, account number, street address, city, and province are required.');
  }
  return { provider, accountNumber, serviceAddress };
}

function solarInstallationFields(body) {
  const capacityKw = Number(body.capacityKw);
  const installedOn = body.installedOn;
  if (!Number.isFinite(capacityKw) || capacityKw < 0.1 || capacityKw > 10000 || !validDay(installedOn)) {
    throw new HttpError(400, 'Enter an installation date and a capacity between 0.1 and 10,000 kW.');
  }
  return { capacityKw, installedOn };
}

async function audit(req, action, entityType, entityId) {
  await AuditEvent.create({
    actorId: req.user._id,
    actorRole: req.user.role,
    action,
    entityType,
    entityId,
  });
}

async function requireAuth(req, _res, next) {
  try {
    const header = req.get('authorization') || '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) throw new HttpError(401, 'Sign in to continue.');
    const claims = jwt.verify(token, jwtSecret, { issuer: 'daluyan-api', audience: 'daluyan-client' });
    const user = await User.findById(claims.sub);
    if (!user) throw new HttpError(401, 'Your session is no longer valid. Sign in again.');
    req.user = user;
    next();
  } catch (error) {
    next(error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError
      ? new HttpError(401, 'Your session has expired. Sign in again.')
      : error);
  }
}

function requireAdmin(req, _res, next) {
  if (req.user?.role !== 'admin') return next(new HttpError(403, 'Administrator access is required.'));
  next();
}

function requireCustomer(req, _res, next) {
  if (req.user?.role !== 'customer') return next(new HttpError(403, 'Customer access is required.'));
  next();
}

function parsePage(req) {
  const page = Number.parseInt(req.query.page, 10);
  return Number.isInteger(page) && page > 0 ? page : 1;
}

async function paged(model, req, { searchFields, filterField, sortFields, map = (x) => x, baseFilter = {} }) {
  const page = parsePage(req);
  const requestedSize = Number.parseInt(req.query.pageSize, 10);
  const pageSize = Number.isInteger(requestedSize) && requestedSize > 0 ? Math.min(requestedSize, 100) : 8;
  const filter = { ...baseFilter };
  if (req.query.filter && filterField) filter[filterField] = req.query.filter;
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
  if (q && searchFields.length) {
    const expression = new RegExp(escapeRegex(q), 'i');
    filter.$or = searchFields.map((field) => ({ [field]: expression }));
  }
  const sortBy = sortFields.includes(req.query.sort) ? req.query.sort : 'createdAt';
  const direction = req.query.dir === 'asc' ? 1 : -1;
  const [total, rows] = await Promise.all([
    model.countDocuments(filter),
    model.find(filter).sort({ [sortBy]: direction }).skip((page - 1) * pageSize).limit(pageSize),
  ]);
  return { items: rows.map(map), total, page, pageSize };
}

function csvCell(value) {
  const raw = String(value ?? '');
  const text = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return `"${text.replace(/"/g, '""')}"`;
}

function sendCsv(res, filename, headers, rows) {
  const csv = [headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(csv);
}

app.get('/api/health', (_req, res) => res.json({ status: 'ok', database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' }));

app.post('/api/v1/auth/register', asyncRoute(async (req, res) => {
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = req.body.password;
  if (name.length < 2 || name.length > 120) throw new HttpError(400, 'Enter a name between 2 and 120 characters.');
  if (!validEmail(email)) throw new HttpError(400, 'Enter a valid email address.');
  if (typeof password !== 'string' || password.length < 12 || password.length > 128) throw new HttpError(400, 'Password must be between 12 and 128 characters.');
  const passwordHash = await bcrypt.hash(password, 12);
  let user;
  try {
    user = await User.create({ name, email, passwordHash, role: 'customer' });
  } catch (error) {
    if (error?.code === 11000) throw new HttpError(409, 'An account with this email already exists.');
    throw error;
  }
  try {
    await ensureCustomerProfile(user);
  } catch (error) {
    await User.deleteOne({ _id: user._id });
    throw error;
  }
  res.status(201).json(sessionView(user));
}));

app.post('/api/v1/auth/login', asyncRoute(async (req, res) => {
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = req.body.password;
  if (!validEmail(email) || typeof password !== 'string') throw new HttpError(400, 'Enter your email and password.');
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) throw new HttpError(401, 'The email or password is incorrect.');
  res.json(sessionView(user));
}));

app.get('/api/v1/auth/me', requireAuth, (req, res) => res.json(userView(req.user)));
app.post('/api/v1/auth/password-reset', (_req, res) => res.status(501).json({ message: 'Password-reset email is not configured for this installation. Contact your administrator.' }));

app.use('/api/v1/user', requireAuth, requireCustomer);
app.use('/api/v1/admin', requireAuth, requireAdmin);

app.get('/api/v1/user/summary', asyncRoute(async (req, res) => {
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString().slice(0, 10);
  const previousStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)).toISOString().slice(0, 10);
  const thisMonth = await Reading.find({ ownerId: req.user._id, date: { $gte: monthStart } });
  const previousMonth = await Reading.find({ ownerId: req.user._id, date: { $gte: previousStart, $lt: monthStart } });
  const values = [...thisMonth, ...previousMonth];
  const monthKwh = thisMonth.reduce((sum, row) => sum + row.kwh, 0);
  const previousMonthKwh = previousMonth.reduce((sum, row) => sum + row.kwh, 0);
  const evidence = values.some((row) => row.quality === 'integrity_failure')
    ? 'integrity_failure'
    : values.length && values.some((row) => row.quality === 'insufficient_evidence') ? 'insufficient_evidence' : 'verified';
  const anomaly = thisMonth.some((row) => row.quality === 'integrity_failure') ? 'flagged'
    : thisMonth.some((row) => row.quality === 'insufficient_evidence') ? 'review' : 'none';
  res.json({ monthKwh, previousMonthKwh, anomaly, evidence, updatedAt: asIso(values.reduce((latest, row) => row.updatedAt > latest ? row.updatedAt : latest, now)) });
}));

app.get('/api/v1/user/consumption', asyncRoute(async (req, res) => {
  const { from, to } = req.query;
  if (typeof from !== 'string' || typeof to !== 'string' || Number.isNaN(Date.parse(from)) || Number.isNaN(Date.parse(to)) || from > to) {
    throw new HttpError(400, 'Provide a valid date range using from and to.');
  }
  const meters = await Meter.find({ customerId: req.user._id }).select('id');
  const rows = await Reading.find({ ownerId: req.user._id, meterId: { $in: meters.map((meter) => meter.id) }, date: { $gte: from, $lte: to } }).sort({ date: 1 });
  res.json(rows.map(({ date, kwh, expectedKwh, quality }) => ({ date, kwh, expectedKwh, quality })));
}));

app.get('/api/v1/user/solar', asyncRoute(async (req, res) => {
  const solar = await SolarInstallation.findOne({ customerId: req.user._id, reviewStatus: 'verified' }).sort({ installedOn: -1 });
  if (solar) return res.json({ registered: true, installedOn: solar.installedOn, capacityKw: solar.capacityKw });
  res.json(req.user.solar?.registered
    ? req.user.solar
    : { registered: false, installedOn: null, capacityKw: null });
}));
app.get('/api/v1/user/alerts', asyncRoute(async (req, res) => {
  const alerts = await Alert.find({ ownerId: req.user._id }).sort({ createdAt: -1 });
  res.json(alerts.map((alert) => ({ id: alert.id, title: alert.title, detail: alert.detail, priority: alert.priority, read: alert.read, createdAt: asIso(alert.createdAt) })));
}));
app.patch('/api/v1/user/alerts/:id/read', asyncRoute(async (req, res) => {
  if (typeof req.body.read !== 'boolean') throw new HttpError(400, 'The read field must be true or false.');
  const alert = await Alert.findOneAndUpdate({ id: req.params.id, ownerId: req.user._id }, { read: req.body.read }, { new: true });
  if (!alert) throw new HttpError(404, 'Alert not found.');
  res.json({ id: alert.id, read: alert.read });
}));
app.get('/api/v1/user/reports', asyncRoute(async (req, res) => {
  const reports = await Report.find({ ownerId: req.user._id }).sort({ createdAt: -1 });
  res.json(reports.map((report) => ({ id: report.id, title: report.title, period: report.period, createdAt: asIso(report.createdAt) })));
}));
app.get('/api/v1/user/reports/:id/download', asyncRoute(async (req, res) => {
  const report = await Report.findOne({ id: req.params.id, ownerId: req.user._id });
  if (!report) throw new HttpError(404, 'Report not found.');
  const rows = await Reading.find({ ownerId: req.user._id }).sort({ date: 1 });
  sendCsv(res, `${report.id}.csv`, ['date', 'kwh', 'expected_kwh', 'quality'], rows.map((row) => [row.date, row.kwh, row.expectedKwh, row.quality]));
}));
app.post('/api/v1/user/reports', asyncRoute(async (req, res) => {
  const kind = typeof req.body.kind === 'string' ? req.body.kind.trim().slice(0, 80) : '';
  if (!kind) throw new HttpError(400, 'Choose a report type.');
  const report = await Report.create({ id: makeId('RP'), ownerId: req.user._id, kind, title: kind.replace(/_/g, ' '), period: new Date().toISOString().slice(0, 7) });
  res.status(201).json({ id: report.id, title: report.title, period: report.period, createdAt: asIso(report.createdAt) });
}));
app.get('/api/v1/user/profile', asyncRoute(async (req, res) => {
  const profile = await ensureCustomerProfile(req.user);
  res.json(customerProfileView(profile, req.user));
}));
app.put('/api/v1/user/profile', asyncRoute(async (req, res) => {
  const fullName = typeof req.body.fullName === 'string' ? req.body.fullName.trim() : '';
  const phone = typeof req.body.phone === 'string' ? req.body.phone.trim() : '';
  const preferredContactMethod = req.body.preferredContactMethod ?? 'email';
  if (fullName.length < 2 || fullName.length > 120) throw new HttpError(400, 'Enter a name between 2 and 120 characters.');
  if (phone.length > 40) throw new HttpError(400, 'Phone number must be 40 characters or fewer.');
  if (!['email', 'phone'].includes(preferredContactMethod)) throw new HttpError(400, 'Choose email or phone as your preferred contact method.');
  req.user.name = fullName;
  req.user.phone = phone;
  await req.user.save();
  const profile = await ensureCustomerProfile(req.user);
  profile.phone = phone;
  profile.preferredContactMethod = preferredContactMethod;
  await profile.save();
  await audit(req, 'customer_profile.updated', 'CustomerProfile', String(profile._id));
  res.json(customerProfileView(profile, req.user));
}));

app.get('/api/v1/user/service-accounts', asyncRoute(async (req, res) => {
  const accounts = await ServiceAccount.find({ customerId: req.user._id }).sort({ createdAt: -1 });
  res.json(accounts.map(serviceAccountView));
}));
app.post('/api/v1/user/service-accounts', asyncRoute(async (req, res) => {
  const fields = serviceAccountFields(req.body);
  let account;
  try {
    account = await ServiceAccount.create({ id: makeId('SA'), ...fields, customerId: req.user._id });
  } catch (error) {
    if (error?.code === 11000) throw new HttpError(409, 'This utility account is already registered.');
    throw error;
  }
  await audit(req, 'service_account.submitted', 'ServiceAccount', account.id);
  res.status(201).json(serviceAccountView(account));
}));
app.put('/api/v1/user/service-accounts/:id', asyncRoute(async (req, res) => {
  const fields = serviceAccountFields(req.body);
  const account = await ServiceAccount.findOne({
    id: req.params.id,
    customerId: req.user._id,
    reviewStatus: { $in: ['pending', 'rejected'] },
  });
  if (!account) throw new HttpError(404, 'Editable service account not found.');
  Object.assign(account, fields, { reviewStatus: 'pending', reviewedBy: null, reviewedAt: null, rejectionReason: '' });
  try {
    await account.save();
  } catch (error) {
    if (error?.code === 11000) throw new HttpError(409, 'This utility account is already registered.');
    throw error;
  }
  await audit(req, 'service_account.resubmitted', 'ServiceAccount', account.id);
  res.json(serviceAccountView(account));
}));
app.delete('/api/v1/user/service-accounts/:id', asyncRoute(async (req, res) => {
  const account = await ServiceAccount.findOne({
    id: req.params.id,
    customerId: req.user._id,
    reviewStatus: { $in: ['pending', 'rejected'] },
  });
  if (!account) throw new HttpError(404, 'Removable service account not found.');
  const [meters, solar] = await Promise.all([
    Meter.countDocuments({ serviceAccountId: account._id }),
    SolarInstallation.countDocuments({ serviceAccountId: account._id }),
  ]);
  if (meters || solar) throw new HttpError(409, 'This account has linked meters or solar installations.');
  await account.deleteOne();
  await audit(req, 'service_account.deleted', 'ServiceAccount', account.id);
  res.status(204).end();
}));

app.get('/api/v1/user/solar-installations', asyncRoute(async (req, res) => {
  const installations = await SolarInstallation.find({ customerId: req.user._id }).sort({ createdAt: -1 });
  res.json(installations.map(solarInstallationView));
}));
app.post('/api/v1/user/solar-installations', asyncRoute(async (req, res) => {
  const serviceAccountId = typeof req.body.serviceAccountId === 'string' ? req.body.serviceAccountId : '';
  if (!mongoose.isValidObjectId(serviceAccountId)) throw new HttpError(400, 'Choose one of your service accounts.');
  const account = await ServiceAccount.findOne({ _id: serviceAccountId, customerId: req.user._id });
  if (!account) throw new HttpError(404, 'Service account not found.');
  if (account.reviewStatus !== 'verified' || account.serviceStatus !== 'active') {
    throw new HttpError(409, 'Wait for an administrator to verify and activate the service account before submitting solar details.');
  }
  const fields = solarInstallationFields(req.body);
  const installation = await SolarInstallation.create({ id: makeId('SI'), ...fields, serviceAccountId: account._id, customerId: req.user._id });
  await audit(req, 'solar_installation.submitted', 'SolarInstallation', installation.id);
  res.status(201).json(solarInstallationView(installation));
}));
app.put('/api/v1/user/solar-installations/:id', asyncRoute(async (req, res) => {
  const installation = await SolarInstallation.findOne({
    id: req.params.id,
    customerId: req.user._id,
    reviewStatus: { $in: ['pending', 'rejected'] },
  });
  if (!installation) throw new HttpError(404, 'Editable solar installation not found.');
  const serviceAccountId = typeof req.body.serviceAccountId === 'string' ? req.body.serviceAccountId : '';
  if (!mongoose.isValidObjectId(serviceAccountId)) throw new HttpError(400, 'Choose one of your service accounts.');
  const account = await ServiceAccount.findOne({ _id: serviceAccountId, customerId: req.user._id });
  if (!account) throw new HttpError(404, 'Service account not found.');
  if (account.reviewStatus !== 'verified' || account.serviceStatus !== 'active') {
    throw new HttpError(409, 'Choose an active, verified service account.');
  }
  Object.assign(installation, solarInstallationFields(req.body), {
    serviceAccountId: account._id,
    reviewStatus: 'pending',
    reviewedBy: null,
    reviewedAt: null,
    rejectionReason: '',
  });
  await installation.save();
  await audit(req, 'solar_installation.resubmitted', 'SolarInstallation', installation.id);
  res.json(solarInstallationView(installation));
}));
app.delete('/api/v1/user/solar-installations/:id', asyncRoute(async (req, res) => {
  const installation = await SolarInstallation.findOne({
    id: req.params.id,
    customerId: req.user._id,
    reviewStatus: { $in: ['pending', 'rejected'] },
  });
  if (!installation) throw new HttpError(404, 'Removable solar installation not found.');
  await installation.deleteOne();
  await audit(req, 'solar_installation.deleted', 'SolarInstallation', installation.id);
  res.status(204).end();
}));

app.get('/api/v1/admin/me', (req, res) => res.json(userView(req.user)));
app.get('/api/v1/admin/service-accounts', asyncRoute(async (req, res) => {
  const result = await paged(ServiceAccount, req, {
    searchFields: ['id', 'provider', 'accountNumber', 'serviceAddress.city'],
    filterField: 'reviewStatus',
    sortFields: ['id', 'provider', 'accountNumber', 'reviewStatus', 'createdAt'],
    map: serviceAccountView,
  });
  const customers = await User.find({ _id: { $in: result.items.map((account) => account.customerId) } }).select('name');
  const customerNames = new Map(customers.map((customer) => [String(customer._id), customer.name]));
  res.json({
    ...result,
    items: result.items.map((account) => ({ ...account, customerName: customerNames.get(account.customerId) ?? 'Unknown customer' })),
  });
}));
app.post('/api/v1/admin/service-accounts', asyncRoute(async (req, res) => {
  const customerId = typeof req.body.customerId === 'string' ? req.body.customerId : '';
  if (!mongoose.isValidObjectId(customerId)) throw new HttpError(400, 'Choose a valid customer.');
  const customer = await User.findOne({ _id: customerId, role: 'customer' });
  if (!customer) throw new HttpError(404, 'Customer not found.');
  let account;
  try {
    account = await ServiceAccount.create({
      id: makeId('SA'),
      ...serviceAccountFields(req.body),
      customerId: customer._id,
      serviceStatus: req.body.serviceStatus === 'inactive' ? 'inactive' : 'active',
    });
  } catch (error) {
    if (error?.code === 11000) throw new HttpError(409, 'This utility account is already registered.');
    throw error;
  }
  await audit(req, 'service_account.created', 'ServiceAccount', account.id);
  res.status(201).json(serviceAccountView(account));
}));
app.patch('/api/v1/admin/service-accounts/:id', asyncRoute(async (req, res) => {
  const account = await ServiceAccount.findOne({ id: req.params.id });
  if (!account) throw new HttpError(404, 'Service account not found.');
  if (req.body.customerId !== undefined) {
    if (!mongoose.isValidObjectId(req.body.customerId)) throw new HttpError(400, 'Choose a valid customer.');
    const customer = await User.findOne({ _id: req.body.customerId, role: 'customer' });
    if (!customer) throw new HttpError(404, 'Customer not found.');
    account.customerId = customer._id;
  }
  if (req.body.provider !== undefined || req.body.accountNumber !== undefined || req.body.serviceAddress !== undefined) {
    const nextFields = serviceAccountFields({
      provider: req.body.provider ?? account.provider,
      accountNumber: req.body.accountNumber ?? account.accountNumber,
      serviceAddress: { ...account.serviceAddress.toObject(), ...(req.body.serviceAddress ?? {}) },
    });
    Object.assign(account, nextFields);
  }
  if (req.body.reviewStatus !== undefined) {
    if (!['pending', 'verified', 'rejected'].includes(req.body.reviewStatus)) throw new HttpError(400, 'Choose a valid review status.');
    if (req.body.reviewStatus === 'rejected' && !trimText(req.body.rejectionReason, 500)) throw new HttpError(400, 'Enter a reason when rejecting an account.');
    account.reviewStatus = req.body.reviewStatus;
    account.reviewedBy = req.body.reviewStatus === 'pending' ? null : req.user._id;
    account.reviewedAt = req.body.reviewStatus === 'pending' ? null : new Date();
    account.rejectionReason = req.body.reviewStatus === 'rejected' ? trimText(req.body.rejectionReason, 500) : '';
  }
  if (req.body.serviceStatus !== undefined) {
    if (!['active', 'inactive'].includes(req.body.serviceStatus)) throw new HttpError(400, 'Choose active or inactive service status.');
    account.serviceStatus = req.body.serviceStatus;
  }
  try {
    await account.save();
  } catch (error) {
    if (error?.code === 11000) throw new HttpError(409, 'This utility account is already registered.');
    throw error;
  }
  await audit(req, `service_account.${req.body.reviewStatus ?? 'updated'}`, 'ServiceAccount', account.id);
  res.json(serviceAccountView(account));
}));
app.delete('/api/v1/admin/service-accounts/:id', asyncRoute(async (req, res) => {
  const account = await ServiceAccount.findOne({ id: req.params.id });
  if (!account) throw new HttpError(404, 'Service account not found.');
  const [meters, solar] = await Promise.all([
    Meter.countDocuments({ serviceAccountId: account._id }),
    SolarInstallation.countDocuments({ serviceAccountId: account._id }),
  ]);
  if (meters || solar) throw new HttpError(409, 'This account has linked meters or solar installations.');
  await account.deleteOne();
  await audit(req, 'service_account.deleted', 'ServiceAccount', account.id);
  res.status(204).end();
}));

app.get('/api/v1/admin/solar-installations', asyncRoute(async (req, res) => {
  const result = await paged(SolarInstallation, req, {
    searchFields: ['id', 'installedOn'],
    filterField: 'reviewStatus',
    sortFields: ['id', 'capacityKw', 'installedOn', 'reviewStatus', 'createdAt'],
    map: solarInstallationView,
  });
  const customerIds = result.items.map((item) => item.customerId);
  const customers = await User.find({ _id: { $in: customerIds } }).select('name');
  const names = new Map(customers.map((customer) => [String(customer._id), customer.name]));
  res.json({ ...result, items: result.items.map((item) => ({ ...item, customerName: names.get(item.customerId) ?? 'Unknown customer' })) });
}));
app.post('/api/v1/admin/solar-installations', asyncRoute(async (req, res) => {
  const customerId = typeof req.body.customerId === 'string' ? req.body.customerId : '';
  const serviceAccountId = typeof req.body.serviceAccountId === 'string' ? req.body.serviceAccountId : '';
  if (!mongoose.isValidObjectId(customerId) || !mongoose.isValidObjectId(serviceAccountId)) throw new HttpError(400, 'Choose a valid customer and service account.');
  const [customer, account] = await Promise.all([
    User.findOne({ _id: customerId, role: 'customer' }),
    ServiceAccount.findOne({ _id: serviceAccountId, customerId }),
  ]);
  if (!customer || !account) throw new HttpError(404, 'Customer service account not found.');
  if (account.reviewStatus !== 'verified' || account.serviceStatus !== 'active') {
    throw new HttpError(409, 'Choose an active, verified service account.');
  }
  const installation = await SolarInstallation.create({
    id: makeId('SI'),
    ...solarInstallationFields(req.body),
    customerId: customer._id,
    serviceAccountId: account._id,
  });
  await audit(req, 'solar_installation.created', 'SolarInstallation', installation.id);
  res.status(201).json(solarInstallationView(installation));
}));
app.patch('/api/v1/admin/solar-installations/:id', asyncRoute(async (req, res) => {
  const installation = await SolarInstallation.findOne({ id: req.params.id });
  if (!installation) throw new HttpError(404, 'Solar installation not found.');
  const customerId = req.body.customerId ?? String(installation.customerId);
  const serviceAccountId = req.body.serviceAccountId ?? String(installation.serviceAccountId);
  if (!mongoose.isValidObjectId(customerId) || !mongoose.isValidObjectId(serviceAccountId)) throw new HttpError(400, 'Choose a valid customer and service account.');
  const [customer, account] = await Promise.all([
    User.findOne({ _id: customerId, role: 'customer' }),
    ServiceAccount.findOne({ _id: serviceAccountId, customerId }),
  ]);
  if (!customer || !account) throw new HttpError(404, 'Customer service account not found.');
  if (req.body.capacityKw !== undefined || req.body.installedOn !== undefined) {
    Object.assign(installation, solarInstallationFields({
      capacityKw: req.body.capacityKw ?? installation.capacityKw,
      installedOn: req.body.installedOn ?? installation.installedOn,
    }));
  }
  installation.customerId = customer._id;
  installation.serviceAccountId = account._id;
  if (req.body.reviewStatus !== undefined) {
    if (!['pending', 'verified', 'rejected'].includes(req.body.reviewStatus)) throw new HttpError(400, 'Choose a valid review status.');
    if (req.body.reviewStatus === 'verified' && account.reviewStatus !== 'verified') {
      throw new HttpError(409, 'Verify the linked service account before approving this solar installation.');
    }
    if (req.body.reviewStatus === 'rejected' && !trimText(req.body.rejectionReason, 500)) throw new HttpError(400, 'Enter a reason when rejecting an installation.');
    installation.reviewStatus = req.body.reviewStatus;
    installation.reviewedBy = req.body.reviewStatus === 'pending' ? null : req.user._id;
    installation.reviewedAt = req.body.reviewStatus === 'pending' ? null : new Date();
    installation.rejectionReason = req.body.reviewStatus === 'rejected' ? trimText(req.body.rejectionReason, 500) : '';
  }
  await installation.save();
  await audit(req, `solar_installation.${req.body.reviewStatus ?? 'updated'}`, 'SolarInstallation', installation.id);
  res.json(solarInstallationView(installation));
}));
app.delete('/api/v1/admin/solar-installations/:id', asyncRoute(async (req, res) => {
  const installation = await SolarInstallation.findOne({ id: req.params.id });
  if (!installation) throw new HttpError(404, 'Solar installation not found.');
  await installation.deleteOne();
  await audit(req, 'solar_installation.deleted', 'SolarInstallation', installation.id);
  res.status(204).end();
}));
app.get('/api/v1/admin/audit-events', asyncRoute(async (req, res) => {
  res.json(await paged(AuditEvent, req, {
    searchFields: ['action', 'entityType', 'entityId'],
    sortFields: ['action', 'entityType', 'entityId', 'createdAt'],
    map: (event) => ({
      id: String(event._id),
      actorId: String(event.actorId),
      actorRole: event.actorRole,
      action: event.action,
      entityType: event.entityType,
      entityId: event.entityId,
      createdAt: asIso(event.createdAt),
    }),
  }));
}));
app.get('/api/v1/admin/stats', asyncRoute(async (_req, res) => {
  const from = new Date(Date.now() - 13 * 86_400_000).toISOString().slice(0, 10);
  const [meters, activeAnomalies, verifiedRecords, integrityFailures, pendingInvestigations, readingsByDay, anomaliesByDay] = await Promise.all([
    Meter.countDocuments(),
    Anomaly.countDocuments(),
    Reading.countDocuments({ quality: 'verified' }),
    Evidence.countDocuments({ signature: 'invalid' }),
    Investigation.countDocuments({ status: { $ne: 'closed' } }),
    Reading.aggregate([
      { $match: { date: { $gte: from } } },
      { $group: {
        _id: '$date',
        verified: { $sum: { $cond: [{ $eq: ['$quality', 'verified'] }, 1, 0] } },
        failures: { $sum: { $cond: [{ $eq: ['$quality', 'integrity_failure'] }, 1, 0] } },
      } },
    ]),
    Anomaly.aggregate([
      { $match: { detectedAt: { $gte: new Date(`${from}T00:00:00.000Z`) } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$detectedAt', timezone: 'UTC' } }, anomalies: { $sum: 1 } } },
    ]),
  ]);
  const dailyMap = new Map();
  for (const reading of readingsByDay) {
    dailyMap.set(reading._id, { date: reading._id.slice(5), verified: reading.verified, anomalies: 0, failures: reading.failures });
  }
  for (const anomaly of anomaliesByDay) {
    const daily = dailyMap.get(anomaly._id) ?? { date: anomaly._id.slice(5), verified: 0, anomalies: 0, failures: 0 };
    dailyMap.set(anomaly._id, { ...daily, anomalies: anomaly.anomalies });
  }
  const daily = [...dailyMap.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-14);
  res.json({
    meters,
    activeAnomalies,
    verifiedRecords,
    integrityFailures,
    pendingInvestigations,
    daily,
  });
}));
app.get('/api/v1/admin/meters', asyncRoute(async (req, res) => {
  const page = await paged(Meter, req, {
    searchFields: ['id'], filterField: 'integrity', sortFields: ['id', 'integrity', 'avgKwh', 'lastReadingAt', 'createdAt'],
  });
  const customers = await User.find({ _id: { $in: page.items.map((meter) => meter.customerId) } });
  const byId = new Map(customers.map((user) => [String(user._id), user]));
  res.json({ ...page, items: page.items.map((meter) => ({ id: meter.id, customerId: String(meter.customerId), serviceAccountId: meter.serviceAccountId ? String(meter.serviceAccountId) : null, customer: byId.get(String(meter.customerId))?.name ?? 'Unknown customer', integrity: meter.integrity, lastReadingAt: meter.lastReadingAt ? asIso(meter.lastReadingAt) : '', avgKwh: meter.avgKwh })) });
}));
async function meterView(meter) {
  const customer = await User.findById(meter.customerId);
  return {
    id: meter.id,
    customerId: String(meter.customerId),
    serviceAccountId: meter.serviceAccountId ? String(meter.serviceAccountId) : null,
    customer: customer?.name ?? 'Unknown customer',
    integrity: meter.integrity,
    lastReadingAt: meter.lastReadingAt ? asIso(meter.lastReadingAt) : '',
    avgKwh: meter.avgKwh,
  };
}

async function refreshMeterStats(meterId) {
  const meter = await Meter.findOne({ id: meterId });
  if (!meter) return;
  const [stats] = await Reading.aggregate([
    { $match: { meterId } },
    { $group: {
      _id: null,
      avgKwh: { $avg: '$kwh' },
      lastDate: { $max: '$date' },
      integrityFailure: { $max: { $cond: [{ $eq: ['$quality', 'integrity_failure'] }, 1, 0] } },
      insufficient: { $max: { $cond: [{ $eq: ['$quality', 'insufficient_evidence'] }, 1, 0] } },
    } },
  ]);
  meter.avgKwh = Math.round((stats?.avgKwh ?? 0) * 100) / 100;
  meter.lastReadingAt = stats?.lastDate ? new Date(`${stats.lastDate}T00:00:00.000Z`) : null;
  meter.integrity = !stats ? 'insufficient_evidence'
    : stats.integrityFailure ? 'integrity_failure'
      : stats.insufficient ? 'insufficient_evidence' : 'verified';
  await meter.save();
}

app.post('/api/v1/admin/meters', asyncRoute(async (req, res) => {
  const serviceAccountId = typeof req.body.serviceAccountId === 'string' ? req.body.serviceAccountId : '';
  let customerId = typeof req.body.customerId === 'string' ? req.body.customerId : '';
  let serviceAccount = null;
  if (serviceAccountId) {
    if (!mongoose.isValidObjectId(serviceAccountId)) throw new HttpError(400, 'Choose a valid service account.');
    serviceAccount = await ServiceAccount.findOne({ _id: serviceAccountId, reviewStatus: 'verified', serviceStatus: 'active' });
    if (!serviceAccount) throw new HttpError(409, 'Choose an active, verified service account.');
    customerId = String(serviceAccount.customerId);
  }
  if (!mongoose.isValidObjectId(customerId)) throw new HttpError(400, 'Choose a valid customer account.');
  const customer = await User.findOne({ _id: customerId, role: 'customer' });
  if (!customer) throw new HttpError(404, 'Customer account not found.');
  const id = typeof req.body.id === 'string' && req.body.id.trim() ? req.body.id.trim().slice(0, 80) : makeId('MTR');
  if (await Meter.exists({ id })) throw new HttpError(409, 'A meter with this ID already exists.');
  const meter = await Meter.create({ id, customerId: customer._id, serviceAccountId: serviceAccount?._id ?? null });
  await audit(req, 'meter.created', 'Meter', meter.id);
  res.status(201).json(await meterView(meter));
}));
app.patch('/api/v1/admin/meters/:id', asyncRoute(async (req, res) => {
  const meter = await Meter.findOne({ id: req.params.id });
  if (!meter) throw new HttpError(404, 'Meter not found.');
  let customerId = String(meter.customerId);
  let serviceAccountId = meter.serviceAccountId ? String(meter.serviceAccountId) : '';
  if (req.body.serviceAccountId !== undefined) {
    serviceAccountId = typeof req.body.serviceAccountId === 'string' ? req.body.serviceAccountId : '';
    if (serviceAccountId) {
      if (!mongoose.isValidObjectId(serviceAccountId)) throw new HttpError(400, 'Choose a valid service account.');
      const account = await ServiceAccount.findOne({ _id: serviceAccountId, reviewStatus: 'verified', serviceStatus: 'active' });
      if (!account) throw new HttpError(409, 'Choose an active, verified service account.');
      serviceAccountId = String(account._id);
      customerId = String(account.customerId);
    }
  }
  if (req.body.customerId !== undefined) {
    if (!mongoose.isValidObjectId(req.body.customerId)) throw new HttpError(400, 'Choose a valid customer account.');
    customerId = req.body.customerId;
  }
  if (serviceAccountId) {
    const account = await ServiceAccount.findOne({ _id: serviceAccountId, customerId });
    if (!account || account.reviewStatus !== 'verified' || account.serviceStatus !== 'active') {
      throw new HttpError(400, 'The meter must be assigned to an active, verified account belonging to the selected customer.');
    }
  }
  const customer = await User.findOne({ _id: customerId, role: 'customer' });
  if (!customer) throw new HttpError(404, 'Customer account not found.');
  const ownerChanged = String(meter.customerId) !== String(customer._id);
  meter.customerId = customer._id;
  meter.serviceAccountId = serviceAccountId || null;
  await meter.save();
  if (ownerChanged) await Reading.updateMany({ meterId: meter.id }, { ownerId: customer._id });
  await audit(req, 'meter.updated', 'Meter', meter.id);
  res.json(await meterView(meter));
}));
app.delete('/api/v1/admin/meters/:id', asyncRoute(async (req, res) => {
  const meter = await Meter.findOne({ id: req.params.id });
  if (!meter) throw new HttpError(404, 'Meter not found.');
  const [readingCount, anomalyCount, investigationCount, evidenceCount] = await Promise.all([
    Reading.countDocuments({ meterId: meter.id }),
    Anomaly.countDocuments({ meterId: meter.id }),
    Investigation.countDocuments({ meterId: meter.id }),
    Evidence.countDocuments({ meterId: meter.id }),
  ]);
  if (readingCount || anomalyCount || investigationCount || evidenceCount) {
    throw new HttpError(409, 'This meter has readings or audit records. Remove linked records before deleting it.');
  }
  await meter.deleteOne();
  await audit(req, 'meter.deleted', 'Meter', meter.id);
  res.status(204).end();
}));
app.post('/api/v1/admin/meters/:id/readings', asyncRoute(async (req, res) => {
  const meter = await Meter.findOne({ id: req.params.id });
  if (!meter) throw new HttpError(404, 'Meter not found.');
  const rows = req.body.readings;
  const isBatch = Array.isArray(rows);
  const entries = isBatch ? rows : [req.body];
  if (entries.length < 1 || entries.length > 500) throw new HttpError(400, 'Submit between 1 and 500 readings.');
  for (const row of entries) {
    if (!row || !validDay(row.date) ||
      typeof row.kwh !== 'number' || !Number.isFinite(row.kwh) || row.kwh < 0 ||
      typeof row.expectedKwh !== 'number' || !Number.isFinite(row.expectedKwh) || row.expectedKwh < 0 ||
      !['verified', 'insufficient_evidence', 'integrity_failure'].includes(row.quality)) {
      throw new HttpError(400, 'Each reading needs a valid date, non-negative usage values, and a valid quality status.');
    }
  }
  try {
    if (isBatch) {
      await Reading.bulkWrite(entries.map((row) => ({
        updateOne: {
          filter: { meterId: meter.id, date: row.date },
          update: { $set: { ownerId: meter.customerId, meterId: meter.id, date: row.date, kwh: row.kwh, expectedKwh: row.expectedKwh, quality: row.quality } },
          upsert: true,
        },
      })));
    } else {
      await Reading.create({ ...entries[0], ownerId: meter.customerId, meterId: meter.id });
    }
  } catch (error) {
    if (error?.code === 11000) throw new HttpError(409, 'A reading already exists for this meter and date.');
    throw error;
  }
  await refreshMeterStats(meter.id);
  await audit(req, isBatch ? 'readings.imported' : 'reading.created', isBatch ? 'Meter' : 'Reading', isBatch ? meter.id : `${meter.id}:${entries[0].date}`);
  if (isBatch) return res.status(200).json({ saved: entries.length, meterId: meter.id });
  const created = await Reading.findOne({ meterId: meter.id, date: entries[0].date });
  res.status(201).json({ id: String(created._id), date: created.date, kwh: created.kwh, expectedKwh: created.expectedKwh, quality: created.quality });
}));
app.patch('/api/v1/admin/readings/:id', asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(400, 'Invalid reading ID.');
  const reading = await Reading.findById(req.params.id);
  if (!reading) throw new HttpError(404, 'Reading not found.');
  const updated = {
    date: req.body.date ?? reading.date,
    kwh: req.body.kwh ?? reading.kwh,
    expectedKwh: req.body.expectedKwh ?? reading.expectedKwh,
    quality: req.body.quality ?? reading.quality,
  };
  if (!validDay(updated.date) ||
    typeof updated.kwh !== 'number' || !Number.isFinite(updated.kwh) || updated.kwh < 0 ||
    typeof updated.expectedKwh !== 'number' || !Number.isFinite(updated.expectedKwh) || updated.expectedKwh < 0 ||
    !['verified', 'insufficient_evidence', 'integrity_failure'].includes(updated.quality)) {
    throw new HttpError(400, 'Provide a valid date, non-negative usage values, and a valid quality status.');
  }
  Object.assign(reading, updated);
  try {
    await reading.save();
  } catch (error) {
    if (error?.code === 11000) throw new HttpError(409, 'A reading already exists for this meter and date.');
    throw error;
  }
  await refreshMeterStats(reading.meterId);
  await audit(req, 'reading.updated', 'Reading', String(reading._id));
  res.json({ id: String(reading._id), date: reading.date, kwh: reading.kwh, expectedKwh: reading.expectedKwh, quality: reading.quality });
}));
app.delete('/api/v1/admin/readings/:id', asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(400, 'Invalid reading ID.');
  const reading = await Reading.findById(req.params.id);
  if (!reading) throw new HttpError(404, 'Reading not found.');
  const meterId = reading.meterId;
  await reading.deleteOne();
  await refreshMeterStats(meterId);
  await audit(req, 'reading.deleted', 'Reading', String(reading._id));
  res.status(204).end();
}));
app.get('/api/v1/admin/meters/:id', asyncRoute(async (req, res) => {
  const meter = await Meter.findOne({ id: req.params.id });
  if (!meter) throw new HttpError(404, 'Meter not found.');
  const customer = await User.findById(meter.customerId);
  const readings = await Reading.find({ meterId: meter.id }).sort({ date: 1 });
  res.json({ id: meter.id, customerId: String(meter.customerId), serviceAccountId: meter.serviceAccountId ? String(meter.serviceAccountId) : null, customer: customer?.name ?? 'Unknown customer', integrity: meter.integrity, lastReadingAt: meter.lastReadingAt ? asIso(meter.lastReadingAt) : '', avgKwh: meter.avgKwh, readings: readings.map((reading) => ({ id: String(reading._id), date: reading.date, kwh: reading.kwh, expectedKwh: reading.expectedKwh, quality: reading.quality })) });
}));
app.get('/api/v1/admin/anomalies', asyncRoute(async (req, res) => {
  res.json(await paged(Anomaly, req, {
    searchFields: ['id', 'meterId', 'explanation'], filterField: 'severity', sortFields: ['id', 'severity', 'detectedAt'],
    map: (item) => ({ id: item.id, meterId: item.meterId, severity: item.severity, detectedAt: asIso(item.detectedAt), explanation: item.explanation, integrity: item.integrity, caseId: item.caseId }),
  }));
}));
app.post('/api/v1/admin/anomalies/:id/investigation', asyncRoute(async (req, res) => {
  const anomaly = await Anomaly.findOne({ id: req.params.id });
  if (!anomaly) throw new HttpError(404, 'Anomaly not found.');
  if (anomaly.caseId) return res.json({ id: anomaly.caseId });
  const investigation = await Investigation.create({
    id: makeId('INV'), meterId: anomaly.meterId, priority: anomaly.severity, status: 'open',
    evidenceSummary: `Investigation opened for ${anomaly.meterId}.`,
    timeline: [{ at: new Date(), text: 'Case opened from an anomaly.' }],
  });
  anomaly.caseId = investigation.id;
  await anomaly.save();
  res.status(201).json({ id: investigation.id });
}));
app.get('/api/v1/admin/investigations', asyncRoute(async (req, res) => {
  res.json(await paged(Investigation, req, {
    searchFields: ['id', 'meterId', 'assignee', 'evidenceSummary'], filterField: 'status', sortFields: ['id', 'priority', 'assignee', 'status', 'createdAt'],
    map: (item) => ({ id: item.id, meterId: item.meterId, priority: item.priority, assignee: item.assignee, status: item.status, createdAt: asIso(item.createdAt), evidenceSummary: item.evidenceSummary }),
  }));
}));
app.get('/api/v1/admin/investigations/:id', asyncRoute(async (req, res) => {
  const item = await Investigation.findOne({ id: req.params.id });
  if (!item) throw new HttpError(404, 'Investigation not found.');
  const [readings, evidence] = await Promise.all([
    Reading.find({ meterId: item.meterId }).sort({ date: 1 }),
    Evidence.find({ caseId: item.id }).sort({ recordedAt: -1 }),
  ]);
  res.json({
    id: item.id, meterId: item.meterId, priority: item.priority, assignee: item.assignee, status: item.status, createdAt: asIso(item.createdAt), evidenceSummary: item.evidenceSummary,
    readings: readings.map(({ date, kwh, expectedKwh, quality }) => ({ date, kwh, expectedKwh, quality })),
    assessment: item.assessment?.label ? item.assessment : null,
    evidence: evidence.map((record) => ({ id: record.id, caseId: record.caseId, meterId: record.meterId, recordedAt: asIso(record.recordedAt), hash: record.hash, signature: record.signature, provenance: record.provenance })),
    timeline: item.timeline.map((event) => ({ at: asIso(event.at), text: event.text })),
    notes: item.notes.map((note) => ({ at: asIso(note.at), author: note.author, text: note.text })),
    nextSteps: ['Review the linked evidence signatures.', 'Contact the customer if the records require clarification.'],
  });
}));
app.patch('/api/v1/admin/investigations/:id', asyncRoute(async (req, res) => {
  const status = req.body.status;
  if (!investigationStatuses.includes(status)) throw new HttpError(400, 'Choose a valid investigation status.');
  const item = await Investigation.findOne({ id: req.params.id });
  if (!item) throw new HttpError(404, 'Investigation not found.');
  if (item.status !== status) {
    item.status = status;
    item.timeline.push({ at: new Date(), text: `Status changed to ${status.replace('_', ' ')}.` });
    await item.save();
  }
  res.json({ id: item.id, status: item.status });
}));
app.post('/api/v1/admin/investigations/:id/notes', asyncRoute(async (req, res) => {
  const text = typeof req.body.text === 'string' ? req.body.text.trim() : '';
  if (!text || text.length > 2000) throw new HttpError(400, 'Note must contain 1 to 2000 characters.');
  const item = await Investigation.findOne({ id: req.params.id });
  if (!item) throw new HttpError(404, 'Investigation not found.');
  item.notes.push({ at: new Date(), author: req.user.name, text });
  item.timeline.push({ at: new Date(), text: `Review note added by ${req.user.name}.` });
  await item.save();
  res.status(201).json({ saved: true });
}));
app.get('/api/v1/admin/evidence', asyncRoute(async (req, res) => {
  res.json(await paged(Evidence, req, {
    searchFields: ['id', 'meterId', 'hash', 'provenance'], filterField: 'signature', sortFields: ['id', 'meterId', 'recordedAt'],
    map: (item) => ({ id: item.id, caseId: item.caseId, meterId: item.meterId, recordedAt: asIso(item.recordedAt), hash: item.hash, signature: item.signature, provenance: item.provenance }),
  }));
}));
app.get('/api/v1/admin/users', asyncRoute(async (req, res) => {
  const result = await paged(User, req, {
    searchFields: ['name', 'email'], sortFields: ['name', 'email', 'createdAt'], baseFilter: { role: 'customer' },
    map: (user) => user,
  });
  const meters = await Meter.find({ customerId: { $in: result.items.map((user) => user._id) } }).select('id customerId');
  const profiles = await CustomerProfile.find({ userId: { $in: result.items.map((user) => user._id) } }).select('userId phone');
  const meterIds = new Map();
  const phones = new Map(profiles.map((profile) => [String(profile.userId), profile.phone]));
  for (const meter of meters) {
    const key = String(meter.customerId);
    meterIds.set(key, [...(meterIds.get(key) ?? []), meter.id]);
  }
  res.json({ ...result, items: result.items.map((user) => ({ id: String(user._id), name: user.name, email: user.email, phone: phones.get(String(user._id)) ?? user.phone ?? '', meterIds: meterIds.get(String(user._id)) ?? [], createdAt: asIso(user.createdAt) })) });
}));
app.get('/api/v1/admin/reports', asyncRoute(async (_req, res) => {
  const reports = await Report.find().sort({ createdAt: -1 });
  res.json(reports.map(reportView));
}));
app.post('/api/v1/admin/reports', asyncRoute(async (req, res) => {
  const kind = typeof req.body.kind === 'string' ? req.body.kind.trim().slice(0, 80) : '';
  if (!kind) throw new HttpError(400, 'Choose a report type.');
  const report = await Report.create({ id: makeId('RP'), kind, title: kind.replace(/_/g, ' '), period: new Date().toISOString().slice(0, 7) });
  res.status(201).json(reportView(report));
}));
app.get('/api/v1/admin/:kind/:id/download', asyncRoute(async (req, res, next) => {
  const { kind, id } = req.params;
  if (kind === 'reports') {
    const report = await Report.findOne({ id });
    if (!report) throw new HttpError(404, 'Report not found.');
    const query = report.ownerId ? { ownerId: report.ownerId } : {};
    const rows = await Reading.find(query).sort({ date: 1 });
    return sendCsv(res, `${id}.csv`, ['date', 'meter_id', 'kwh', 'expected_kwh', 'quality'], rows.map((row) => [row.date, row.meterId, row.kwh, row.expectedKwh, row.quality]));
  }
  if (kind === 'evidence') {
    const record = await Evidence.findOne({ id });
    if (!record) throw new HttpError(404, 'Evidence record not found.');
    return sendCsv(res, `${id}.csv`, ['id', 'case_id', 'meter_id', 'recorded_at', 'hash', 'signature', 'provenance'], [[record.id, record.caseId, record.meterId, record.recordedAt.toISOString(), record.hash, record.signature, record.provenance]]);
  }
  return next(new HttpError(404, 'Download not found.'));
}));
app.post('/api/v1/admin/demo/scenarios/:scenario', (req, res) => {
  if (!Object.hasOwn(scenarios, req.params.scenario)) throw new HttpError(404, 'Scenario not found.');
  const scenario = scenarios[req.params.scenario];
  const stages = ['original_record', 'anomaly_detection', 'integrity_verification', 'investigation', 'report'];
  res.json({
    scenario: req.params.scenario,
    simulated: true,
    source: 'backend',
    steps: stages.map((stage, index) => ({ stage, status: index === 0 ? 'info' : scenario.evidence, detail: scenario.detail[index] })),
    investigationId: null,
    reportId: null,
  });
});

app.use((_req, _res, next) => next(new HttpError(404, 'Endpoint not found.')));
app.use((error, _req, res, _next) => {
  const status = error instanceof HttpError ? error.status
    : error?.name === 'ValidationError' || error?.name === 'CastError' ? 400
      : Number.isInteger(error?.status) && error.status >= 400 && error.status < 500 ? error.status
        : 500;
  if (status === 500) console.error(error);
  res.status(status).json({ message: status === 500 ? 'An unexpected server error occurred.' : error.message });
});

await mongoose.connect(process.env.MONGODB_URI);
await Promise.all([
  User, CustomerProfile, ServiceAccount, SolarInstallation, Meter, Reading, Alert, Report, Anomaly,
  Investigation, Evidence, AuditEvent,
].map((model) => model.init()));
const existingCustomers = await User.find({ role: 'customer' }).select('_id phone');
if (existingCustomers.length) {
  await CustomerProfile.bulkWrite(existingCustomers.map((user) => ({
    updateOne: {
      filter: { userId: user._id },
      update: { $setOnInsert: { userId: user._id, phone: user.phone ?? '', preferredContactMethod: 'email' } },
      upsert: true,
    },
  })));
}
app.listen(port, () => console.log(`DALUYAN API listening on port ${port}`));

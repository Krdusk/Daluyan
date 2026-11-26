import 'dotenv/config';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import {
  Alert, Anomaly, AuditEvent, CustomerProfile, Evidence, Investigation, Meter, Reading, Report,
  ServiceAccount, SolarInstallation, User,
} from './models.js';

const { MONGODB_URI } = process.env;
const demoEmail = 'erd-demo-customer@example.test';
const demoDate = '2026-11-24';

if (!MONGODB_URI) throw new Error('MONGODB_URI is required.');

try {
  await mongoose.connect(MONGODB_URI);

  const passwordHash = await bcrypt.hash(crypto.randomBytes(48).toString('hex'), 12);
  const customer = await User.findOneAndUpdate(
    { email: demoEmail },
    {
      $setOnInsert: {
        name: 'DALUYAN ERD Demo Customer',
        email: demoEmail,
        passwordHash,
        role: 'customer',
        phone: '09170000000',
        solar: { registered: true, installedOn: '2025-06-15', capacityKw: 5.5 },
      },
    },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
  );
  if (customer.role !== 'customer') throw new Error(`${demoEmail} exists but is not a customer.`);

  const admin = await User.findOne({ role: 'admin' }).sort({ createdAt: 1 });
  if (!admin) throw new Error('Create an administrator before seeding the demo entities.');

  await CustomerProfile.updateOne(
    { userId: customer._id },
    { $setOnInsert: { userId: customer._id, phone: customer.phone, preferredContactMethod: 'email' } },
    { upsert: true, setDefaultsOnInsert: true },
  );

  const serviceAccount = await ServiceAccount.findOneAndUpdate(
    { id: 'DALUYAN-DEMO-SA-001' },
    {
      $setOnInsert: {
        id: 'DALUYAN-DEMO-SA-001',
        customerId: customer._id,
        provider: 'Demo Electric Cooperative',
        accountNumber: 'DEMO-ACCOUNT-0001',
        serviceAddress: {
          line1: '1 Sample Street',
          line2: '',
          barangay: 'Sample Barangay',
          city: 'Sample City',
          province: 'Sample Province',
          postalCode: '0000',
        },
        reviewStatus: 'verified',
        serviceStatus: 'active',
        reviewedBy: admin._id,
        reviewedAt: new Date(`${demoDate}T09:00:00.000Z`),
        rejectionReason: '',
      },
    },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
  );
  if (!serviceAccount.customerId.equals(customer._id)) {
    throw new Error('The demo service account is linked to a different customer.');
  }

  const solarInstallation = await SolarInstallation.findOneAndUpdate(
    { id: 'DALUYAN-DEMO-SOLAR-001' },
    {
      $setOnInsert: {
        id: 'DALUYAN-DEMO-SOLAR-001',
        customerId: customer._id,
        serviceAccountId: serviceAccount._id,
        capacityKw: 5.5,
        installedOn: '2025-06-15',
        reviewStatus: 'verified',
        reviewedBy: admin._id,
        reviewedAt: new Date(`${demoDate}T09:15:00.000Z`),
        rejectionReason: '',
      },
    },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
  );
  if (!solarInstallation.serviceAccountId.equals(serviceAccount._id)) {
    throw new Error('The demo solar installation is linked to a different service account.');
  }

  const meter = await Meter.findOneAndUpdate(
    { id: 'DALUYAN-DEMO-METER-001' },
    {
      $setOnInsert: {
        id: 'DALUYAN-DEMO-METER-001',
        customerId: customer._id,
        serviceAccountId: serviceAccount._id,
        integrity: 'verified',
        lastReadingAt: new Date(`${demoDate}T23:59:00.000Z`),
        avgKwh: 18.4,
      },
    },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
  );
  if (!meter.customerId.equals(customer._id) || !meter.serviceAccountId.equals(serviceAccount._id)) {
    throw new Error('The demo meter is linked to unexpected records.');
  }

  const readingRecords = [
    { date: '2026-11-22', kwh: 18.1, expectedKwh: 19.2 },
    { date: '2026-11-23', kwh: 17.8, expectedKwh: 19.0 },
    { date: demoDate, kwh: 18.4, expectedKwh: 19.1 },
  ];
  for (const reading of readingRecords) {
    await Reading.updateOne(
      { meterId: meter.id, date: reading.date },
      {
        $setOnInsert: {
          ownerId: customer._id,
          meterId: meter.id,
          ...reading,
          quality: 'verified',
        },
      },
      { upsert: true, setDefaultsOnInsert: true },
    );
  }

  await Alert.updateOne(
    { id: 'DALUYAN-DEMO-ALERT-001' },
    {
      $setOnInsert: {
        id: 'DALUYAN-DEMO-ALERT-001',
        ownerId: customer._id,
        title: 'Demo monthly usage summary',
        detail: 'Synthetic alert record for the DALUYAN database relationship diagram.',
        priority: 'low',
        read: false,
        createdAt: new Date(`${demoDate}T10:00:00.000Z`),
      },
    },
    { upsert: true, setDefaultsOnInsert: true },
  );

  await Report.updateOne(
    { id: 'DALUYAN-DEMO-REPORT-001' },
    {
      $setOnInsert: {
        id: 'DALUYAN-DEMO-REPORT-001',
        ownerId: customer._id,
        kind: 'usage_summary',
        title: 'Demo customer usage summary',
        period: '2026-11',
        createdAt: new Date(`${demoDate}T10:30:00.000Z`),
      },
    },
    { upsert: true, setDefaultsOnInsert: true },
  );
  await Report.updateOne(
    { id: 'DALUYAN-DEMO-REPORT-ADMIN-001' },
    {
      $setOnInsert: {
        id: 'DALUYAN-DEMO-REPORT-ADMIN-001',
        ownerId: null,
        kind: 'registry_summary',
        title: 'Demo administrator registry summary',
        period: '2026-11',
        createdAt: new Date(`${demoDate}T10:45:00.000Z`),
      },
    },
    { upsert: true, setDefaultsOnInsert: true },
  );

  const investigationId = 'DALUYAN-DEMO-CASE-001';
  await Investigation.updateOne(
    { id: investigationId },
    {
      $setOnInsert: {
        id: investigationId,
        meterId: meter.id,
        priority: 'low',
        assignee: 'Demo Administrator',
        status: 'closed',
        createdAt: new Date(`${demoDate}T11:00:00.000Z`),
        evidenceSummary: 'Synthetic sample case for the DALUYAN relationship diagram.',
        timeline: [
          { at: new Date(`${demoDate}T11:00:00.000Z`), text: 'Demo case created.' },
          { at: new Date(`${demoDate}T12:00:00.000Z`), text: 'Demo evidence reviewed and case closed.' },
        ],
        notes: [
          { at: new Date(`${demoDate}T11:30:00.000Z`), author: 'Demo Administrator', text: 'Synthetic note for ERD demonstration.' },
        ],
        assessment: { label: 'normal', score: 0.02, model: 'demo-only' },
      },
    },
    { upsert: true, setDefaultsOnInsert: true },
  );

  await Anomaly.updateOne(
    { id: 'DALUYAN-DEMO-ANOMALY-001' },
    {
      $setOnInsert: {
        id: 'DALUYAN-DEMO-ANOMALY-001',
        meterId: meter.id,
        severity: 'low',
        detectedAt: new Date(`${demoDate}T11:00:00.000Z`),
        explanation: 'Synthetic low-severity anomaly for the DALUYAN relationship diagram.',
        integrity: 'verified',
        caseId: investigationId,
      },
    },
    { upsert: true, setDefaultsOnInsert: true },
  );

  await Evidence.updateOne(
    { id: 'DALUYAN-DEMO-EVIDENCE-001' },
    {
      $setOnInsert: {
        id: 'DALUYAN-DEMO-EVIDENCE-001',
        caseId: investigationId,
        meterId: meter.id,
        recordedAt: new Date(`${demoDate}T11:30:00.000Z`),
        hash: crypto.createHash('sha256').update('DALUYAN-DEMO-EVIDENCE-001').digest('hex'),
        signature: 'valid',
        provenance: 'Synthetic sample record created for ERD demonstration.',
      },
    },
    { upsert: true, setDefaultsOnInsert: true },
  );

  await AuditEvent.updateOne(
    { actorId: customer._id, action: 'demo.profile.created', entityId: String(customer._id) },
    {
      $setOnInsert: {
        actorId: customer._id,
        actorRole: 'customer',
        action: 'demo.profile.created',
        entityType: 'CustomerProfile',
        entityId: String(customer._id),
        createdAt: new Date(`${demoDate}T08:30:00.000Z`),
      },
    },
    { upsert: true, setDefaultsOnInsert: true },
  );
  await AuditEvent.updateOne(
    { actorId: admin._id, action: 'demo.registry.verified', entityId: serviceAccount.id },
    {
      $setOnInsert: {
        actorId: admin._id,
        actorRole: 'admin',
        action: 'demo.registry.verified',
        entityType: 'ServiceAccount',
        entityId: serviceAccount.id,
        createdAt: new Date(`${demoDate}T09:00:00.000Z`),
      },
    },
    { upsert: true, setDefaultsOnInsert: true },
  );

  console.log('DALUYAN demo entities are ready. Records are synthetic and use DEMO identifiers.');
  console.log(`Demo customer: ${demoEmail}`);
  console.log('No existing records were deleted or overwritten.');
} finally {
  await mongoose.disconnect();
}

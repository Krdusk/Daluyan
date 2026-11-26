import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User } from './models.js';

const { MONGODB_URI, ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

if (!MONGODB_URI || !ADMIN_NAME || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
  throw new Error('Set MONGODB_URI, ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD before creating an administrator.');
}
if (ADMIN_PASSWORD.length < 12) {
  throw new Error('ADMIN_PASSWORD must contain at least 12 characters.');
}

try {
  await mongoose.connect(MONGODB_URI);
  const email = ADMIN_EMAIL.trim().toLowerCase();
  const existing = await User.findOne({ email }).select('+passwordHash');
  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);
  if (existing) {
    existing.name = ADMIN_NAME.trim();
    existing.role = 'admin';
    existing.passwordHash = passwordHash;
    await existing.save();
    console.log(`Administrator updated: ${email}`);
  } else {
    await User.create({ name: ADMIN_NAME.trim(), email, passwordHash, role: 'admin' });
    console.log(`Administrator created: ${email}`);
  }
} finally {
  await mongoose.disconnect();
}

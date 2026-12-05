import { config } from '../config/env.js';
import { connectDatabase } from '../config/db.js';
import User from '../models/User.js';

const email = process.env.ADMIN_EMAIL?.toLowerCase().trim();
const password = process.env.ADMIN_PASSWORD;
const fullName = process.env.ADMIN_NAME || 'Krushihub Administrator';
const phone = process.env.ADMIN_PHONE || '9999999999';

if (!email || !password || password.length < 8) {
  throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD (minimum 8 characters) are required.');
}

await connectDatabase();
const existingUser = await User.findOne({ email });
if (existingUser && existingUser.role !== 'admin') throw new Error('An existing non-admin user owns this email.');

await User.findOneAndUpdate(
  { email },
  { fullName, email, phone, password, role: 'admin', isEmailVerified: true, isActive: true },
  { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
);
console.log(`Admin account ready for ${email}`);
await import('mongoose').then(({ default: mongoose }) => mongoose.disconnect());
console.log(`Database closed for ${config.nodeEnv} seed.`);

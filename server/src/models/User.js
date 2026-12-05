import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

const addressSchema = new mongoose.Schema({
  street: { type: String, trim: true, maxlength: 160 },
  village: { type: String, trim: true, maxlength: 80 },
  district: { type: String, trim: true, maxlength: 80 },
  state: { type: String, trim: true, maxlength: 80 },
  pinCode: { type: String, trim: true, match: /^[1-9][0-9]{5}$/ }
}, { _id: false });

const userSchema = new mongoose.Schema({
  fullName: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  phone: { type: String, required: true, trim: true, match: /^(?:\+91[ -]?)?[6-9][0-9]{9}$/ },
  password: { type: String, required: true, minlength: 8, select: false },
  role: { type: String, enum: ['farmer', 'equipment_owner', 'labour_worker', 'admin'], required: true, index: true },
  address: { type: addressSchema, default: () => ({}) },
  profilePhoto: { type: String, trim: true, maxlength: 500 },
  isEmailVerified: { type: Boolean, default: false },
  isActive: { type: Boolean, default: true },
  emailVerificationCodeHash: { type: String, select: false },
  emailVerificationExpires: { type: Date, select: false },
  passwordResetTokenHash: { type: String, select: false },
  passwordResetExpires: { type: Date, select: false }
}, { timestamps: true });

userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

userSchema.methods.comparePassword = function comparePassword(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

export default mongoose.model('User', userSchema);

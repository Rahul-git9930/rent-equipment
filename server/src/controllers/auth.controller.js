import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { config } from '../config/env.js';
import { sendPasswordResetEmail, sendVerificationEmail } from '../services/email.service.js';
import { AppError } from '../utils/AppError.js';
import { createAccessToken, createResetToken, createVerificationCode, hashToken } from '../utils/authTokens.js';

function publicUser(user) {
  return {
    id: user._id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role,
    address: user.address,
    profilePhoto: user.profilePhoto,
    isEmailVerified: user.isEmailVerified
  };
}

function authResponse(user) {
  return { token: createAccessToken(user), user: publicUser(user) };
}

export async function register(request, response) {
  const { fullName, email, phone, password, role, address } = request.body;
  const normalizedEmail = email.toLowerCase().trim();
  const normalizedAddress = { ...(address || {}) };
  for (const key of Object.keys(normalizedAddress)) {
    if (typeof normalizedAddress[key] === 'string' && !normalizedAddress[key].trim()) delete normalizedAddress[key];
  }
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) throw new AppError('An account with this email already exists.', 409);

  const code = createVerificationCode();
  const user = await User.create({
    fullName,
    email: normalizedEmail,
    phone: typeof phone === 'string' ? phone.replace(/[\s()-]/g, '') : phone,
    password,
    role,
    address: normalizedAddress,
    emailVerificationCodeHash: await bcrypt.hash(code, 10),
    emailVerificationExpires: new Date(Date.now() + 10 * 60 * 1000)
  });

  try {
    await sendVerificationEmail(user.email, code);
  } catch (error) {
    if (config.nodeEnv === 'development') {
      console.warn('Verification email unavailable in development; returning the code to the local client.');
      response.status(201).json({ status: 'ok', message: 'Email delivery is unavailable. Use the development verification code below.', userId: user._id, verificationCode: code });
      return;
    }
    await User.deleteOne({ _id: user._id });
    throw new AppError('Unable to send verification email. Configure SMTP and try again.', 503, { cause: error.message });
  }

  response.status(201).json({ status: 'ok', message: 'Verification code sent to your email.', userId: user._id });
}

export async function verifyEmail(request, response) {
  const user = await User.findById(request.body.userId).select('+emailVerificationCodeHash +emailVerificationExpires');
  if (!user || user.isEmailVerified || !user.emailVerificationExpires || user.emailVerificationExpires < new Date()) {
    throw new AppError('Verification code is invalid or expired.', 400);
  }
  const matches = await bcrypt.compare(request.body.code, user.emailVerificationCodeHash);
  if (!matches) throw new AppError('Verification code is invalid or expired.', 400);

  user.isEmailVerified = true;
  user.emailVerificationCodeHash = undefined;
  user.emailVerificationExpires = undefined;
  await user.save();
  response.json({ status: 'ok', message: 'Email verified successfully.', ...authResponse(user) });
}

export async function login(request, response) {
  const user = await User.findOne({ email: request.body.email.toLowerCase().trim() }).select('+password');
  if (!user || !(await user.comparePassword(request.body.password))) throw new AppError('Invalid email or password.', 401);
  if (!user.isActive) throw new AppError('This account has been blocked.', 403);
  if (!user.isEmailVerified) throw new AppError('Verify your email before signing in.', 403);
  response.json({ status: 'ok', ...authResponse(user) });
}

export async function getProfile(request, response) {
  response.json({ status: 'ok', user: publicUser(request.user) });
}

export async function forgotPassword(request, response) {
  const user = await User.findOne({ email: request.body.email.toLowerCase().trim() });
  if (user) {
    const token = createResetToken();
    user.passwordResetTokenHash = hashToken(token);
    user.passwordResetExpires = new Date(Date.now() + 30 * 60 * 1000);
    await user.save({ validateBeforeSave: false });
    try {
      await sendPasswordResetEmail(user.email, token);
    } catch (error) {
      user.passwordResetTokenHash = undefined;
      user.passwordResetExpires = undefined;
      await user.save({ validateBeforeSave: false });
      throw new AppError('Unable to send password reset email. Configure SMTP and try again.', 503, { cause: error.message });
    }
  }
  response.json({ status: 'ok', message: 'If an account exists, reset instructions have been sent.' });
}

export async function resetPassword(request, response) {
  const user = await User.findOne({ passwordResetTokenHash: hashToken(request.body.token) }).select('+passwordResetTokenHash +passwordResetExpires');
  if (!user || !user.passwordResetExpires || user.passwordResetExpires < new Date()) throw new AppError('Reset token is invalid or expired.', 400);
  user.password = request.body.password;
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpires = undefined;
  await user.save();
  response.json({ status: 'ok', message: 'Password reset successfully.' });
}

export { publicUser };

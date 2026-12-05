import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';

export function createAccessToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
}

export function verifyAccessToken(token) {
  return jwt.verify(token, config.jwtSecret);
}

export function createVerificationCode() {
  return crypto.randomInt(100000, 1000000).toString();
}

export function createResetToken() {
  return crypto.randomBytes(32).toString('hex');
}

export function hashToken(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

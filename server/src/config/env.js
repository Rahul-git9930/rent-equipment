import dotenv from 'dotenv';

dotenv.config({ path: new URL('../../.env', import.meta.url) });

const port = Number(process.env.PORT || 5000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535.');
}

const allowMongoFailure = process.env.ALLOW_MONGO_FAILURE === 'true';
if (!process.env.MONGODB_URI && !allowMongoFailure) {
  throw new Error('MONGODB_URI is required. Add it to server/.env or set ALLOW_MONGO_FAILURE=true for local UI work.');
}
if (process.env.MONGODB_URI && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET is required when MongoDB is configured.');
}

export const config = Object.freeze({
  port,
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  mongoUri: process.env.MONGODB_URI || '',
  allowMongoFailure,
  nodeEnv: process.env.NODE_ENV || 'development',
  jwtSecret: process.env.JWT_SECRET || 'development-only-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    password: process.env.SMTP_PASSWORD || '',
    from: process.env.SMTP_FROM || process.env.SMTP_USER || ''
  },
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID || '',
    keySecret: process.env.RAZORPAY_KEY_SECRET || '',
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || ''
  },
  ai: { apiKey: process.env.OPENAI_API_KEY || '', model: process.env.OPENAI_MODEL || 'gpt-4o-mini' }
});

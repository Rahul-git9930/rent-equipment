import mongoose from 'mongoose';
import { config } from './env.js';

export async function connectDatabase() {
  const uri = config.mongoUri;
  if (!uri) {
    if (config.allowMongoFailure) {
      console.warn('MongoDB URI is not configured; continuing in development mode.');
      return false;
    }
    throw new Error('MONGODB_URI is required.');
  }

  await mongoose.connect(uri);
  console.log(`MongoDB connected: ${mongoose.connection.host}`);
  return true;
}

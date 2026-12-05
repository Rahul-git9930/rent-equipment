import { Router } from 'express';
import mongoose from 'mongoose';
import { config } from '../config/env.js';

const router = Router();
const databaseStates = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting'
};

router.get('/', (_request, response) => {
  const database = databaseStates[mongoose.connection.readyState] || 'unknown';
  const isReady = database === 'connected';
  const status = isReady ? 'ok' : 'degraded';

  response.status(isReady || config.allowMongoFailure ? 200 : 503).json({
    status,
    service: 'farmer-rental-marketplace-api',
    database,
    timestamp: new Date().toISOString()
  });
});

export default router;

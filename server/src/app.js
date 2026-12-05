
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { config } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFound } from './middleware/notFound.js';
import { requestId } from './middleware/requestId.js';
import { uploadDirectory } from './middleware/upload.js';
import apiRoutes from './routes/index.js';

const app = express();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Frontend production build path
const clientDistPath = path.resolve(
  __dirname,
  '../../client/dist'
);

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        'frame-src': [
          "'self'",
          'https://www.openstreetmap.org'
        ]
      }
    }
  })
);

app.use(cors({ origin: config.clientOrigin }));
app.use(requestId);

app.use(
  '/api/payments/webhook',
  express.raw({ type: 'application/json', limit: '1mb' })
);

app.use(express.json({ limit: '1mb' }));

// Uploaded files
app.use('/uploads', express.static(uploadDirectory));

// API routes
app.use('/api', apiRoutes);

// Serve frontend static files
app.use(express.static(clientDistPath));

// React/Vite frontend fallback
app.get(/.*/, (req, res, next) => {
  if (req.path.startsWith('/api/')) {
    return next();
  }

  res.sendFile(
    path.join(clientDistPath, 'index.html'),
    (error) => {
      if (error) next(error);
    }
  );
});

// 404 handler
app.use(notFound);

// Error handler
app.use(errorHandler);

export default app;

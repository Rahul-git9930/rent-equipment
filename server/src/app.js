import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { config } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFound } from './middleware/notFound.js';
import { requestId } from './middleware/requestId.js';
import { uploadDirectory } from './middleware/upload.js';
import apiRoutes from './routes/index.js';

const app = express();

app.use(helmet({ contentSecurityPolicy: { directives: { 'frame-src': ["'self'", 'https://www.openstreetmap.org'] } } }));
app.use(cors({ origin: config.clientOrigin }));
app.use(requestId);
app.use('/api/payments/webhook', express.raw({ type: 'application/json', limit: '1mb' }));
app.use(express.json({ limit: '1mb' }));
app.use('/uploads', express.static(uploadDirectory));

app.use('/api', apiRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;

import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { pinoHttp } from 'pino-http';
import { randomUUID } from 'node:crypto';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import healthRoutes from './routes/health.routes.js';
import alertRoutes from './routes/alert.routes.js';
import incidentRoutes from './routes/incident.routes.js';
import deploymentRoutes from './routes/deployment.routes.js';
import statsRoutes from './routes/stats.routes.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';

// Reuse the caller's X-Request-Id if it looks safe, otherwise make a new one.
function requestId(req, res) {
  const incoming = req.headers['x-request-id'];
  const id = typeof incoming === 'string' && /^[\w-]{1,100}$/.test(incoming) ? incoming : randomUUID();
  res.setHeader('X-Request-Id', id);
  return id;
}

export function createApp() {
  const app = express();

  app.use(pinoHttp({ logger, genReqId: requestId })); // sets req.id and req.log
  app.use(helmet());
  app.use(cors({ origin: env.CLIENT_ORIGIN }));
  app.use(express.json({ limit: '100kb' }));

  app.use('/api', healthRoutes);
  app.use('/api/alerts', alertRoutes);
  app.use('/api/incidents', incidentRoutes);
  app.use('/api/deployments', deploymentRoutes);
  app.use('/api/stats', statsRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

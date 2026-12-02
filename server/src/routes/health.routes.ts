import { Router } from 'express';
import { isDatabaseConnected } from '../db/connection.js';

export const healthRouter = Router();

healthRouter.get('/', (_req, res) => {
  const dbUp = isDatabaseConnected();

  res.status(dbUp ? 200 : 503).json({
    status: dbUp ? 'ok' : 'degraded',
    db: dbUp ? 'up' : 'down',
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

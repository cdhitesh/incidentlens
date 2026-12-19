import { isDbReady } from '../db.js';
import { AppError } from '../utils/AppError.js';

// Liveness: the process is running.
export function getHealth(req, res) {
  res.json({ status: 'ok' });
}

// Readiness: the app can serve real requests (database connected).
export function getReady(req, res) {
  if (!isDbReady()) throw new AppError(503, 'DB_NOT_READY', 'Database is not connected');
  res.json({ status: 'ready' });
}

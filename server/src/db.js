import mongoose from 'mongoose';
import { logger } from './config/logger.js';

const RETRY_DELAY_MS = 5000;
let retryTimer = null;
let stopped = false;

// Keeps trying until the first connection works. After that, the MongoDB driver reconnects by itself.
export async function connectWithRetry(uri) {
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
    logger.info('Connected to MongoDB');
  } catch (err) {
    if (stopped) return;
    logger.error({ reason: err.message }, `MongoDB connection failed, retrying in ${RETRY_DELAY_MS / 1000}s`);
    retryTimer = setTimeout(() => connectWithRetry(uri), RETRY_DELAY_MS);
  }
}

export function isDbReady() {
  return mongoose.connection.readyState === 1;
}

export async function disconnectDb() {
  stopped = true;
  clearTimeout(retryTimer);
  await mongoose.disconnect();
}

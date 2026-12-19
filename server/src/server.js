import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { createApp } from './app.js';
import { connectWithRetry, disconnectDb } from './db.js';

const SHUTDOWN_TIMEOUT_MS = 10000;

const server = createApp().listen(env.PORT, () => {
  logger.info(`Server listening on port ${env.PORT}`);
});

server.on('error', (err) => {
  logger.fatal({ err }, 'Server failed to start');
  process.exit(1);
});

// The server starts even if the database is down; /api/ready reports 503 until it connects.
connectWithRetry(env.MONGODB_URI);

let shuttingDown = false;

function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`${signal} received, shutting down`);

  // If open requests take too long, exit anyway.
  setTimeout(() => {
    logger.error('Shutdown took too long, forcing exit');
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS).unref();

  // Stop taking new requests, let running ones finish, then close the database.
  server.close(async () => {
    await disconnectDb();
    logger.info('Shutdown complete');
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

import type { Server } from 'http';
import { app } from './app';
import { checkDatabaseConnection, closeDatabasePool } from './config/db';
import { env } from './config/env';
import { logger } from './config/logger';

let server: Server | undefined;
let isShuttingDown = false;

async function startServer(): Promise<void> {
  const isDatabaseConnected = await checkDatabaseConnection();

  if (!isDatabaseConnected) {
    logger.fatal('Unable to connect to PostgreSQL. Exiting startup.');
    process.exit(1);
  }

  logger.info('PostgreSQL connection verified');

  server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, 'Server started');
  });
}

async function shutdown(signal: NodeJS.Signals): Promise<void> {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;

  logger.info({ signal }, 'Shutdown signal received, closing server...');

  try {
    if (server) {
      await new Promise<void>((resolve, reject) => {
        server!.close((err) => {
          if (err) {
            reject(err);
            return;
          }
          resolve();
        });
      });
      logger.info('HTTP server closed');
    }

    await closeDatabasePool();
    process.exit(0);
  } catch (err) {
    logger.error({ err }, 'Error during graceful shutdown');
    process.exit(1);
  }
}

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});

process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});

void startServer();

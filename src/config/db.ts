import { Pool } from 'pg';
import { env } from './env';
import { logger } from './logger';

// Shared PostgreSQL connection pool reused across requests.
export const pool = new Pool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  database: env.DB_NAME,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

// Log unexpected errors from idle clients so they don't go unnoticed.
pool.on('error', (err: Error) => {
  logger.error({ err }, 'Unexpected error on idle PostgreSQL client');
});

/**
 * Verifies PostgreSQL connectivity by running a lightweight query.
 * Returns true if the database is reachable, false otherwise.
 */
export async function checkDatabaseConnection(): Promise<boolean> {
  try {
    await pool.query('SELECT 1');
    return true;
  } catch (err) {
    logger.error({ err }, 'Database connectivity check failed');
    return false;
  }
}

/**
 * Gracefully drains and closes all connections in the pool.
 */
export async function closeDatabasePool(): Promise<void> {
  await pool.end();
  logger.info('PostgreSQL connection pool closed');
}

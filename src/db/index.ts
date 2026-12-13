import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

export function isCloudSqlConfigured(): boolean {
  return Boolean(
    process.env.SQL_HOST &&
    process.env.SQL_USER &&
    process.env.SQL_PASSWORD &&
    process.env.SQL_DB_NAME
  );
}

export const createPool = () => {
  if (!global._postgresPool) {
    global._postgresPool = new Pool({
      host: process.env.SQL_HOST,
      user: process.env.SQL_USER,
      password: process.env.SQL_PASSWORD,
      database: process.env.SQL_DB_NAME,
      max: 10,
      connectionTimeoutMillis: 15000,
      idleTimeoutMillis: 10000,
      allowExitOnIdle: true,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
      statement_timeout: 12000,
    });

    global._postgresPool.on('error', (err: any) => {
      const message = typeof err?.message === 'string' ? err.message : String(err || 'unknown');
      const code = err?.code ? String(err.code) : '';
      if (isTransientPgConnectionError(err)) {
        console.warn(`[Cloud SQL Pool] Idle client disconnected (${code || message}); pool will open a fresh connection on demand.`);
        return;
      }
      console.warn(`[Cloud SQL Pool] Unexpected pool notice (${code || 'ERR'}): ${message}`);
    });
  }
  return global._postgresPool;
};

const TRANSIENT_PG_CODES = new Set([
  'ECONNRESET',
  'ECONNREFUSED',
  'EPIPE',
  'ETIMEDOUT',
  'ENETUNREACH',
  '57P01', // admin_shutdown
  '57P02', // crash_shutdown
  '57P03', // cannot_connect_now
  '08000', // connection_exception
  '08003', // connection_does_not_exist
  '08006', // connection_failure
]);

export function isTransientPgConnectionError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const anyErr = err as { code?: unknown; message?: unknown; cause?: unknown };
  const code = typeof anyErr.code === 'string' ? anyErr.code : '';
  if (code && TRANSIENT_PG_CODES.has(code)) return true;

  const msg = typeof anyErr.message === 'string' ? anyErr.message.toLowerCase() : '';
  if (
    msg.includes('connection terminated unexpectedly') ||
    msg.includes('connection terminated') ||
    msg.includes('client has encountered a connection error') ||
    msg.includes('terminating connection due to administrator command') ||
    msg.includes('server closed the connection unexpectedly') ||
    msg.includes('socket hang up') ||
    msg.includes('econnreset') ||
    msg.includes('etimedout')
  ) {
    return true;
  }

  return anyErr.cause ? isTransientPgConnectionError(anyErr.cause) : false;
}

export async function withTransientPgRecovery<T>(
  operation: () => Promise<T>,
  maxAttempts = 3
): Promise<T> {
  let lastError: unknown;
  const attempts = Math.max(1, Math.min(4, maxAttempts));
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await operation();
    } catch (err) {
      lastError = err;
      if (attempt >= attempts || !isTransientPgConnectionError(err)) {
        throw err;
      }
      const backoffMs = 450 * attempt + Math.floor(Math.random() * 250);
      await new Promise((resolve) => setTimeout(resolve, backoffMs));
    }
  }
  throw lastError;
}

const pool = createPool();

export const pgDb = drizzle(pool, { schema });
export const db = pgDb;

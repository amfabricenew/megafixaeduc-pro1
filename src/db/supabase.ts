import zlib from 'zlib';
import crypto from 'crypto';
import { promisify } from 'util';
const gzipAsync = promisify(zlib.gzip);
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { and, desc, eq, inArray, notInArray, sql } from 'drizzle-orm';
import { Pool } from 'pg';
import * as schema from './schema.ts';
import { withTransientPgRecovery } from './index.ts';
import type { CloudCheckpointMeta, SaveMasterCheckpointInput } from './cloudPersistence.ts';

declare global {
  var _supabasePgPool: Pool | undefined;
  var _supabasePgDb: NodePgDatabase<typeof schema> | undefined;
  var _supabaseRestClient: SupabaseClient | undefined;
  var _supabaseRestSignature: string | undefined;
  var _supabaseSchemaReady: boolean | undefined;
  var _supabaseSchemaPromise: Promise<void> | undefined;
  var _supabaseMissingSchemaAt: number | undefined;
  var _supabaseMissingSchemaUrl: string | undefined;
  var _supabaseRestUnreachableAt: number | undefined;
  var _supabaseRestUnreachableUrl: string | undefined;
}

const MISSING_SCHEMA_COOLDOWN_MS = 60_000;
const UNREACHABLE_COOLDOWN_MS = 60_000;

export type SupabaseIntegrationMode = 'dual' | 'supabase_pg' | 'supabase_rest' | 'none';

function readTrimmedEnv(...keys: string[]): string {
  for (const key of keys) {
    const val = process.env[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim();
    }
  }
  return '';
}

export function getSupabaseUrl(): string {
  return readTrimmedEnv('SUPABASE_URL', 'VITE_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL');
}

export function getSupabaseServiceRoleKey(): string {
  return readTrimmedEnv('SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SERVICE_KEY', 'SUPABASE_SECRET_KEY');
}

export function getSupabaseAnonKey(): string {
  return readTrimmedEnv(
    'SUPABASE_ANON_KEY',
    'VITE_SUPABASE_ANON_KEY',
    'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    'SUPABASE_PUBLISHABLE_KEY'
  );
}

export function isSupabasePgConfigured(): boolean {
  return Boolean(
    readTrimmedEnv('SUPABASE_PG_HOST') &&
      readTrimmedEnv('SUPABASE_PG_USER') &&
      process.env.SUPABASE_PG_PASSWORD &&
      String(process.env.SUPABASE_PG_PASSWORD).trim().length > 0
  );
}

export function isSupabaseRestConfigured(): boolean {
  const url = getSupabaseUrl();
  const key = getSupabaseServiceRoleKey();
  return Boolean(url && key && /^https?:\/\//i.test(url));
}

export function isSupabaseConfigured(): boolean {
  return isSupabasePgConfigured() || isSupabaseRestConfigured();
}

export function getSupabaseMode(): SupabaseIntegrationMode {
  const pgOk = isSupabasePgConfigured();
  const restOk = isSupabaseRestConfigured();
  if (pgOk && restOk) return 'dual';
  if (pgOk) return 'supabase_pg';
  if (restOk) return 'supabase_rest';
  return 'none';
}

export interface SupabaseEnvConfigReport {
  mode: SupabaseIntegrationMode;
  restReady: boolean;
  pgReady: boolean;
  hasUrl: boolean;
  hasServiceRoleKey: boolean;
  hasAnonKey: boolean;
  hasPgHost: boolean;
  hasPgPort: boolean;
  hasPgUser: boolean;
  hasPgPassword: boolean;
  hasPgDb: boolean;
  missingEssentialVars: string[];
  missingOptionalPgVars: string[];
}

export function getSupabaseEnvConfigReport(): SupabaseEnvConfigReport {
  const url = getSupabaseUrl();
  const hasUrl = Boolean(url && /^https?:\/\//i.test(url));
  const hasServiceRoleKey = Boolean(getSupabaseServiceRoleKey());
  const hasAnonKey = Boolean(getSupabaseAnonKey());
  const hasPgHost = Boolean(readTrimmedEnv('SUPABASE_PG_HOST'));
  const hasPgPort = Boolean(readTrimmedEnv('SUPABASE_PG_PORT'));
  const hasPgUser = Boolean(readTrimmedEnv('SUPABASE_PG_USER'));
  const hasPgPassword = Boolean(process.env.SUPABASE_PG_PASSWORD && String(process.env.SUPABASE_PG_PASSWORD).trim().length > 0);
  const hasPgDb = Boolean(readTrimmedEnv('SUPABASE_PG_DB'));

  const missingEssentialVars: string[] = [];
  if (!hasUrl) missingEssentialVars.push('SUPABASE_URL');
  if (!hasServiceRoleKey) missingEssentialVars.push('SUPABASE_SERVICE_ROLE_KEY');

  const missingOptionalPgVars: string[] = [];
  if (!hasPgHost) missingOptionalPgVars.push('SUPABASE_PG_HOST');
  if (!hasPgUser) missingOptionalPgVars.push('SUPABASE_PG_USER');
  if (!hasPgPassword) missingOptionalPgVars.push('SUPABASE_PG_PASSWORD');

  return {
    mode: getSupabaseMode(),
    restReady: isSupabaseRestConfigured(),
    pgReady: isSupabasePgConfigured(),
    hasUrl,
    hasServiceRoleKey,
    hasAnonKey,
    hasPgHost,
    hasPgPort,
    hasPgUser,
    hasPgPassword,
    hasPgDb,
    missingEssentialVars,
    missingOptionalPgVars,
  };
}

function formatSupabaseError(err: unknown): string {
  if (!err) return 'unknown error';
  if (typeof err === 'string') return err;
  if (err instanceof Error) {
    const anyErr = err as any;
    const causeMsg = anyErr.cause ? formatSupabaseError(anyErr.cause) : '';
    const code = anyErr.code || anyErr.status || anyErr.statusCode || '';
    const base = [code ? `[${code}]` : '', err.message || err.name].filter(Boolean).join(' ');
    if (causeMsg && !base.includes(causeMsg)) {
      return `${base} (cause: ${causeMsg})`;
    }
    return base || String(err);
  }
  const obj = err as Record<string, any>;
  const msg = String(obj.message || obj.error_description || '').trim();
  const rawDetails = typeof obj.details === 'string' ? obj.details.trim() : '';
  const compactDetails = rawDetails
    ? rawDetails.replace(/\s+/g, ' ').slice(0, 260)
    : '';
  const includeDetails = Boolean(compactDetails && compactDetails !== msg && !msg.includes(compactDetails));
  const parts = [
    obj.code ? `[${obj.code}]` : '',
    obj.status ? `(HTTP ${obj.status})` : '',
    msg || compactDetails,
    includeDetails ? `details: ${compactDetails}` : '',
    obj.hint ? `hint: ${obj.hint}` : '',
  ].filter(Boolean);
  if (parts.length > 0) return parts.join(' ');
  try {
    return JSON.stringify(err);
  } catch {
    return String(err);
  }
}

function isMissingSupabaseTableError(err: unknown): boolean {
  const anyErr = (err && typeof err === 'object' ? err : {}) as Record<string, any>;
  const code = String(anyErr.code || anyErr.cause?.code || '').toUpperCase();
  if (code === 'PGRST205' || code === '42P01') return true;
  const detail = formatSupabaseError(err).toLowerCase();
  return /could not find the table .* in the schema cache|relation .* does not exist/.test(detail);
}

function noteMissingSupabaseSchema(context: string): void {
  const currentUrl = getSupabaseUrl();
  const now = Date.now();
  const shouldLog =
    !global._supabaseMissingSchemaAt ||
    global._supabaseMissingSchemaUrl !== currentUrl ||
    now - global._supabaseMissingSchemaAt >= MISSING_SCHEMA_COOLDOWN_MS;
  global._supabaseMissingSchemaAt = now;
  global._supabaseMissingSchemaUrl = currentUrl;
  if (shouldLog) {
    let host = currentUrl || 'Supabase';
    try {
      host = new URL(currentUrl).host;
    } catch {
      // keep raw label
    }
    console.warn(
      `[Supabase] Schema not initialized on ${host} (${context}: table 'public.cloud_checkpoints' missing). Run supabase/schema.sql in Supabase SQL Editor or point SUPABASE_URL to the initialized project.`
    );
  }
}

function isSupabaseSchemaCooldownActive(): boolean {
  if (!global._supabaseMissingSchemaAt) return false;
  if (global._supabaseMissingSchemaUrl !== getSupabaseUrl()) return false;
  return Date.now() - global._supabaseMissingSchemaAt < MISSING_SCHEMA_COOLDOWN_MS;
}

function isNetworkUnreachableSupabaseError(err: unknown): boolean {
  const anyErr = (err && typeof err === 'object' ? err : {}) as Record<string, any>;
  const code = String(anyErr.code || anyErr.cause?.code || '').toUpperCase();
  if (
    ['ECONNRESET', 'ECONNREFUSED', 'ETIMEDOUT', 'ECONNABORTED', 'EAI_AGAIN', 'EPIPE', 'ENOTFOUND', 'UND_ERR_ABORTED', 'UND_ERR_CONNECT_TIMEOUT', 'UND_ERR_SOCKET', 'UND_ERR_HEADERS_TIMEOUT', 'UND_ERR_BODY_TIMEOUT'].includes(code)
  ) {
    return true;
  }
  const detail = formatSupabaseError(err).toLowerCase();
  return /fetch failed|proxy response \(5\d\d\)|request was cancelled|enotfound|econnrefused|econnreset|etimedout|eai_again|socket hang up|network|timed out/.test(
    detail
  );
}

function noteUnreachableSupabaseRest(context: string, detail: string): void {
  const currentUrl = getSupabaseUrl();
  const now = Date.now();
  const shouldLog =
    !global._supabaseRestUnreachableAt ||
    global._supabaseRestUnreachableUrl !== currentUrl ||
    now - global._supabaseRestUnreachableAt >= UNREACHABLE_COOLDOWN_MS;
  global._supabaseRestUnreachableAt = now;
  global._supabaseRestUnreachableUrl = currentUrl;
  if (shouldLog) {
    let host = currentUrl || 'Supabase';
    try {
      host = new URL(currentUrl).host;
    } catch {
      // keep raw label
    }
    const cleanDetail = detail
      .replace(/\s+at\s+[^\n]+/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 180);
    console.warn(
      `[Supabase REST] Endpoint ${host} temporarily unreachable (${context}: ${cleanDetail}). Pausing Supabase REST sync for 60s before retrying.`
    );
  }
}

function isSupabaseUnreachableCooldownActive(): boolean {
  if (!global._supabaseRestUnreachableAt) return false;
  if (global._supabaseRestUnreachableUrl !== getSupabaseUrl()) return false;
  return Date.now() - global._supabaseRestUnreachableAt < UNREACHABLE_COOLDOWN_MS;
}

function clearSupabaseRestHealthFlags(): void {
  global._supabaseMissingSchemaAt = undefined;
  global._supabaseMissingSchemaUrl = undefined;
  global._supabaseRestUnreachableAt = undefined;
  global._supabaseRestUnreachableUrl = undefined;
}

function isTransientSupabaseError(err: unknown): boolean {
  if (isMissingSupabaseTableError(err)) return false;
  const detail = formatSupabaseError(err).toLowerCase();
  const anyErr = (err && typeof err === 'object' ? err : {}) as Record<string, any>;
  const code = String(anyErr.code || anyErr.status || anyErr.statusCode || '').toUpperCase();
  const causeCode = String(anyErr.cause?.code || '').toUpperCase();

  // Never retry explicit auth/schema errors that won't resolve on retry
  if (['401', '403', '404', 'PGRST301', 'PGRST205', '42P01', '42703', '22P02', '23505'].includes(code)) {
    return false;
  }

  if (
    ['408', '425', '429', '500', '502', '503', '504', '57014', 'ECONNRESET', 'ETIMEDOUT', 'ECONNABORTED', 'EAI_AGAIN', 'EPIPE', 'ENOTFOUND', 'UND_ERR_CONNECT_TIMEOUT', 'UND_ERR_SOCKET', 'UND_ERR_HEADERS_TIMEOUT', 'UND_ERR_BODY_TIMEOUT', 'ABORT_ERR'].includes(code) ||
    ['ECONNRESET', 'ETIMEDOUT', 'ECONNABORTED', 'EAI_AGAIN', 'EPIPE', 'ENOTFOUND', 'UND_ERR_CONNECT_TIMEOUT', 'UND_ERR_SOCKET', 'UND_ERR_HEADERS_TIMEOUT', 'UND_ERR_BODY_TIMEOUT'].includes(causeCode)
  ) {
    return true;
  }

  return /fetch failed|network|timeout|timed out|aborted|socket hang up|econnreset|etimedout|eai_again|temporar|bad gateway|gateway timeout|service unavailable|too many requests|rate limit|connection closed|connection reset|statement timeout|schema cache|502|503|504|429|cloudflare/.test(
    detail
  );
}

async function withTransientSupabaseRetry<T>(
  operation: () => Promise<T>,
  maxAttempts = 3,
  baseDelayMs = 300
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await operation();
    } catch (err) {
      lastError = err;
      const errMsg = formatSupabaseError(err).toLowerCase();
      const hardProxyFailure = /connect tunnel failed|proxy response \(5\d\d\)|request was cancelled/.test(errMsg);
      if (attempt >= maxAttempts || hardProxyFailure || !isTransientSupabaseError(err)) {
        throw err;
      }
      const delay = baseDelayMs * Math.pow(2, attempt - 1);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  throw lastError;
}

function getSupabaseRestClient(): SupabaseClient | null {
  if (!isSupabaseRestConfigured()) return null;
  const url = getSupabaseUrl();
  const key = getSupabaseServiceRoleKey();
  const sig = `${url}|${key.slice(0, 12)}`;
  if (!global._supabaseRestClient || global._supabaseRestSignature !== sig) {
    global._supabaseRestClient = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      global: {
        headers: {
          'X-Client-Info': 'megafixa-educ-server/1.0',
        },
        fetch: (input, init) => {
          const timeoutSignal =
            typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
              ? AbortSignal.timeout(25000)
              : undefined;
          const signal =
            timeoutSignal && init?.signal && typeof AbortSignal.any === 'function'
              ? AbortSignal.any([init.signal, timeoutSignal])
              : init?.signal || timeoutSignal;
          return fetch(input, { ...init, signal });
        },
      },
    });
    global._supabaseRestSignature = sig;
  }
  return global._supabaseRestClient;
}

function getSupabasePgPool(): Pool | null {
  if (!isSupabasePgConfigured()) return null;
  if (!global._supabasePgPool) {
    const host = readTrimmedEnv('SUPABASE_PG_HOST');
    const port = Number(readTrimmedEnv('SUPABASE_PG_PORT') || 5432) || 5432;
    const isLocalHost = host === 'localhost' || host === '127.0.0.1' || host.startsWith('/cloudsql/');
    const sslConfig = isLocalHost
      ? false
      : { rejectUnauthorized: process.env.SUPABASE_PG_SSL_NO_VERIFY !== 'true' };

    global._supabasePgPool = new Pool({
      host,
      port,
      user: readTrimmedEnv('SUPABASE_PG_USER'),
      password: process.env.SUPABASE_PG_PASSWORD,
      database: readTrimmedEnv('SUPABASE_PG_DB') || 'postgres',
      ssl: sslConfig,
      max: 8,
      connectionTimeoutMillis: 15000,
      idleTimeoutMillis: 15000,
      allowExitOnIdle: true,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
      statement_timeout: 15000,
    });

    global._supabasePgPool.on('error', (err: any) => {
      console.warn('[Supabase PG Pool] Idle client notice:', err?.code || err?.message || 'unknown');
    });
  }
  return global._supabasePgPool;
}

export async function testSupabaseConnection(): Promise<{
  configured: boolean;
  ok: boolean;
  mode: SupabaseIntegrationMode;
  pgOk: boolean;
  restOk: boolean;
  error?: string;
}> {
  const mode = getSupabaseMode();
  if (mode === 'none') {
    return { configured: false, ok: false, mode, pgOk: false, restOk: false, error: 'Variables Supabase manquantes' };
  }

  let pgOk = false;
  let restOk = false;
  let lastError: string | undefined;

  if (isSupabasePgConfigured()) {
    try {
      await ensureSupabasePgSchema();
      const pool = getSupabasePgPool();
      if (pool) {
        await withTransientPgRecovery(() => pool.query('SELECT 1'), 2);
        pgOk = true;
      }
    } catch (err: any) {
      lastError = err?.message || 'Erreur connexion PostgreSQL Supabase';
    }
  }

  const client = getSupabaseRestClient();
  if (client) {
    try {
      const { error } = await client.from('cloud_checkpoints').select('id').limit(1);
      if (error) {
        if (isMissingSupabaseTableError(error)) {
          noteMissingSupabaseSchema('connection test');
          lastError = "Tables Supabase manquantes (public.cloud_checkpoints). Exécutez supabase/schema.sql dans l'éditeur SQL de Supabase.";
        } else {
          lastError = error.message;
        }
      } else {
        clearSupabaseRestHealthFlags();
        restOk = true;
      }
    } catch (err: any) {
      lastError = err?.message || 'Erreur connexion REST Supabase';
    }
  }

  return {
    configured: true,
    ok: pgOk || restOk,
    mode,
    pgOk,
    restOk,
    error: pgOk || restOk ? undefined : lastError,
  };
}

function getSupabasePgDb(): NodePgDatabase<typeof schema> | null {
  const pool = getSupabasePgPool();
  if (!pool) return null;
  if (!global._supabasePgDb) {
    global._supabasePgDb = drizzle(pool, { schema });
  }
  return global._supabasePgDb;
}

const SUPABASE_DDL_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS public.users (
    id SERIAL PRIMARY KEY,
    uid TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL,
    nom TEXT,
    role TEXT DEFAULT 'admin',
    school_id INTEGER,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS public.schools (
    id INTEGER PRIMARY KEY,
    nom TEXT NOT NULL,
    code_ecole TEXT,
    email TEXT,
    telephone TEXT,
    adresse TEXT,
    pays TEXT,
    devise TEXT,
    plan_abonnement TEXT,
    statut_abonnement TEXT,
    date_fin_abonnement TEXT,
    subscription_key TEXT,
    payload_json TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS public.school_requests (
    id INTEGER PRIMARY KEY,
    reference TEXT NOT NULL UNIQUE,
    nom_ecole TEXT NOT NULL,
    email_ecole TEXT,
    demandeur_nom TEXT NOT NULL,
    demandeur_email TEXT NOT NULL,
    demandeur_telephone TEXT NOT NULL,
    plan_souhaite TEXT,
    statut TEXT NOT NULL,
    school_id INTEGER,
    motif_rejet TEXT,
    payload_json TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS public.subscription_plans (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    price DOUBLE PRECISION DEFAULT 0,
    period TEXT,
    type TEXT,
    color TEXT,
    is_recommended INTEGER DEFAULT 0,
    student_limit INTEGER,
    staff_limit INTEGER,
    features_json TEXT,
    payload_json TEXT NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS public.super_admin_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS public.deleted_school_archives (
    id INTEGER PRIMARY KEY,
    original_school_id INTEGER,
    nom TEXT NOT NULL,
    code_ecole TEXT,
    deleted_by TEXT,
    reason TEXT,
    snapshot_json TEXT NOT NULL,
    deleted_at TIMESTAMPTZ DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS public.cloud_checkpoints (
    id TEXT PRIMARY KEY,
    version BIGINT NOT NULL DEFAULT 1,
    encoding TEXT NOT NULL DEFAULT 'gzip-base64',
    checksum TEXT NOT NULL,
    payload TEXT NOT NULL,
    school_count INTEGER NOT NULL DEFAULT 0,
    non_default_school_count INTEGER NOT NULL DEFAULT 0,
    user_count INTEGER NOT NULL DEFAULT 0,
    non_test_user_count INTEGER NOT NULL DEFAULT 0,
    student_count INTEGER NOT NULL DEFAULT 0,
    request_count INTEGER NOT NULL DEFAULT 0,
    super_admin_customized BOOLEAN NOT NULL DEFAULT FALSE,
    super_admin_config_updated_at TEXT,
    has_real_data BOOLEAN NOT NULL DEFAULT FALSE,
    build_id TEXT,
    updated_at TIMESTAMPTZ DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS public.cloud_backup_snapshots (
    id SERIAL PRIMARY KEY,
    school_id INTEGER NOT NULL,
    label TEXT,
    backup_type TEXT NOT NULL,
    format TEXT NOT NULL,
    checksum_sha256 TEXT,
    size_bytes INTEGER DEFAULT 0,
    payload TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS public.subscription_licenses (
    id INTEGER PRIMARY KEY,
    license_key TEXT NOT NULL UNIQUE,
    client_email TEXT,
    school_id INTEGER,
    plan TEXT,
    status TEXT DEFAULT 'active',
    expires_at TEXT,
    payload_json TEXT NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS public.subscription_transactions (
    id INTEGER PRIMARY KEY,
    reference TEXT NOT NULL UNIQUE,
    email TEXT,
    school_name TEXT,
    amount DOUBLE PRECISION DEFAULT 0,
    status TEXT DEFAULT 'pending',
    operator TEXT,
    payload_json TEXT NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS public.super_admin_notifications (
    id INTEGER PRIMARY KEY,
    type TEXT,
    school_code TEXT,
    titre TEXT NOT NULL,
    message TEXT,
    lu INTEGER DEFAULT 0,
    payload_json TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS public.saas_audit_logs (
    id INTEGER PRIMARY KEY,
    user_id INTEGER,
    action TEXT NOT NULL,
    details TEXT,
    ip_address TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
  )`,
];

export async function ensureSupabasePgSchema(): Promise<boolean> {
  if (!isSupabasePgConfigured()) return false;
  if (global._supabaseSchemaReady) return true;
  if (!global._supabaseSchemaPromise) {
    global._supabaseSchemaPromise = (async () => {
      const pool = getSupabasePgPool();
      if (!pool) return;
      await withTransientPgRecovery(async () => {
        for (const ddl of SUPABASE_DDL_STATEMENTS) {
          await pool.query(ddl);
        }
      }, 3);
      global._supabaseSchemaReady = true;
    })().finally(() => {
      global._supabaseSchemaPromise = undefined;
    });
  }
  await global._supabaseSchemaPromise;
  return Boolean(global._supabaseSchemaReady);
}

function parseJwtSecretHistory(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const item of parsed) {
      const s = typeof item === 'string' ? item.trim() : '';
      if (s.length >= 32 && s !== 'fallback_secret_for_dev_only' && !seen.has(s)) {
        seen.add(s);
        out.push(s);
      }
    }
    return out.slice(-8);
  } catch {
    return [];
  }
}

function buildNormalizedRowsForWrite(
  normalized: NonNullable<SaveMasterCheckpointInput['normalized']>,
  now: Date
) {
  const settingsMap = new Map<string, { key: string; value: string; updatedAt: Date }>();
  for (const s of normalized.settingsRows || []) {
    if (!s?.key) continue;
    const k = String(s.key);
    if (k === 'system_jwt_secret' || k === 'system_jwt_secret_history') continue;
    settingsMap.set(k, { key: k, value: String(s.value ?? ''), updatedAt: now });
  }

  const planMap = new Map<number, any>();
  for (const p of normalized.planRows || []) {
    if (p?.id == null || !p?.name) continue;
    const pid = Number(p.id);
    planMap.set(pid, {
      id: pid,
      name: String(p.name),
      price: Number(p.price ?? 0),
      period: p.period ? String(p.period) : 'mois',
      type: p.type ? String(p.type) : 'paid',
      color: p.color ? String(p.color) : 'indigo',
      isRecommended: Number(p.is_recommended || 0),
      studentLimit: p.student_limit != null ? Number(p.student_limit) : null,
      staffLimit: p.staff_limit != null ? Number(p.staff_limit) : null,
      featuresJson: typeof p.features === 'string' ? p.features : JSON.stringify(p.features || []),
      payloadJson: JSON.stringify(p),
      updatedAt: now,
    });
  }

  const schoolMap = new Map<number, any>();
  for (const sc of normalized.schoolRows || []) {
    if (sc?.id == null || !sc?.nom) continue;
    const sid = Number(sc.id);
    schoolMap.set(sid, {
      id: sid,
      nom: String(sc.nom),
      codeEcole: sc.code_ecole ? String(sc.code_ecole) : null,
      email: sc.email ? String(sc.email) : null,
      telephone: sc.telephone ? String(sc.telephone) : null,
      adresse: sc.adresse ? String(sc.adresse) : null,
      pays: sc.pays ? String(sc.pays) : null,
      devise: sc.devise ? String(sc.devise) : null,
      planAbonnement: sc.plan_abonnement ? String(sc.plan_abonnement) : null,
      statutAbonnement: sc.statut_abonnement ? String(sc.statut_abonnement) : null,
      dateFinAbonnement: sc.date_fin_abonnement ? String(sc.date_fin_abonnement) : null,
      subscriptionKey: sc.subscription_key ? String(sc.subscription_key) : null,
      payloadJson: JSON.stringify(sc),
      updatedAt: now,
    });
  }

  const reqMap = new Map<number, any>();
  const seenRefs = new Set<string>();
  for (const r of normalized.requestRows || []) {
    if (r?.id == null || !r?.reference) continue;
    const ref = String(r.reference);
    if (seenRefs.has(ref)) continue;
    seenRefs.add(ref);
    const rid = Number(r.id);
    reqMap.set(rid, {
      id: rid,
      reference: ref,
      nomEcole: String(r.nom_ecole || ''),
      emailEcole: r.email_ecole ? String(r.email_ecole) : null,
      demandeurNom: String(r.demandeur_nom || ''),
      demandeurEmail: String(r.demandeur_email || ''),
      demandeurTelephone: String(r.demandeur_telephone || ''),
      planSouhaite: r.plan_souhaite ? String(r.plan_souhaite) : null,
      statut: String(r.statut || 'pending'),
      schoolId: r.school_id != null ? Number(r.school_id) : null,
      motifRejet: r.motif_rejet ? String(r.motif_rejet) : null,
      payloadJson: JSON.stringify(r),
      updatedAt: now,
    });
  }

  const archMap = new Map<number, any>();
  for (const arch of normalized.archiveRows || []) {
    if (arch?.id == null) continue;
    const aid = Number(arch.id);
    archMap.set(aid, {
      id: aid,
      originalSchoolId: arch.original_school_id != null ? Number(arch.original_school_id) : null,
      nom: String(arch.nom || arch.school_name || 'École archivée'),
      codeEcole: arch.code_ecole ? String(arch.code_ecole) : null,
      deletedBy: arch.deleted_by ? String(arch.deleted_by) : null,
      reason: arch.reason ? String(arch.reason) : null,
      snapshotJson: JSON.stringify(arch),
      deletedAt: now,
    });
  }

  const seenUids = new Set<string>();
  const userValues: any[] = [];
  for (const u of normalized.userRows || []) {
    if (!u?.email) continue;
    let uid = u.google_id
      ? String(u.google_id)
      : `local_${u.id ?? crypto.createHash('md5').update(String(u.email)).digest('hex')}`;
    if (seenUids.has(uid)) {
      uid = `local_${u.id ?? crypto.createHash('md5').update(`${u.email}:${seenUids.size}`).digest('hex')}`;
    }
    seenUids.add(uid);
    userValues.push({
      uid,
      email: String(u.email),
      nom: u.nom ? String(u.nom) : null,
      role: u.role ? String(u.role) : 'user',
      schoolId: u.school_id != null ? Number(u.school_id) : null,
      updatedAt: now,
    });
  }

  const licenseMap = new Map<number, any>();
  const seenLicenseKeys = new Set<string>();
  for (const lic of normalized.licenseRows || []) {
    const key = String(lic?.license_key || lic?.key || '').trim();
    if (lic?.id == null || !key || seenLicenseKeys.has(key)) continue;
    seenLicenseKeys.add(key);
    const lid = Number(lic.id);
    licenseMap.set(lid, {
      id: lid,
      licenseKey: key,
      clientEmail: lic.client_email ? String(lic.client_email) : null,
      schoolId: lic.school_id != null ? Number(lic.school_id) : null,
      plan: lic.plan ? String(lic.plan) : null,
      status: lic.status ? String(lic.status) : 'active',
      expiresAt: lic.expires_at ? String(lic.expires_at) : null,
      payloadJson: JSON.stringify(lic),
      updatedAt: now,
    });
  }

  const txMap = new Map<number, any>();
  const seenTxRefs = new Set<string>();
  for (const tr of normalized.transactionRows || []) {
    const ref = String(tr?.reference || tr?.transaction_id || (tr?.id != null ? `TX-${tr.id}` : '')).trim();
    if (tr?.id == null || !ref || seenTxRefs.has(ref)) continue;
    seenTxRefs.add(ref);
    const tid = Number(tr.id);
    txMap.set(tid, {
      id: tid,
      reference: ref,
      email: tr.email || tr.demandeur_email ? String(tr.email || tr.demandeur_email) : null,
      schoolName: tr.school_name || tr.nom_ecole ? String(tr.school_name || tr.nom_ecole) : null,
      amount: Number(tr.amount ?? tr.montant ?? 0),
      status: tr.status || tr.statut ? String(tr.status || tr.statut) : 'pending',
      operator: tr.operator || tr.operateur ? String(tr.operator || tr.operateur) : null,
      payloadJson: JSON.stringify(tr),
      updatedAt: now,
    });
  }

  const notifMap = new Map<number, any>();
  for (const n of normalized.notificationRows || []) {
    if (n?.id == null || !n?.titre) continue;
    const nid = Number(n.id);
    notifMap.set(nid, {
      id: nid,
      type: n.type ? String(n.type) : null,
      schoolCode: n.school_code ? String(n.school_code) : null,
      titre: String(n.titre),
      message: n.message ? String(n.message) : null,
      lu: Number(n.lu || 0),
      payloadJson: JSON.stringify(n),
      createdAt: n.created_at ? new Date(n.created_at) : now,
    });
  }

  const auditMap = new Map<number, any>();
  for (const log of normalized.auditRows || []) {
    if (log?.id == null || !log?.action) continue;
    const aid = Number(log.id);
    auditMap.set(aid, {
      id: aid,
      userId: log.user_id != null ? Number(log.user_id) : null,
      action: String(log.action),
      details: log.details != null ? (typeof log.details === 'string' ? log.details : JSON.stringify(log.details)) : null,
      ipAddress: log.ip_address ? String(log.ip_address) : null,
      createdAt: log.created_at ? new Date(log.created_at) : now,
    });
  }

  return {
    settingsMap,
    settingsValues: Array.from(settingsMap.values()),
    planValues: Array.from(planMap.values()),
    schoolValues: Array.from(schoolMap.values()),
    reqValues: Array.from(reqMap.values()),
    archValues: Array.from(archMap.values()),
    userValues,
    licenseValues: Array.from(licenseMap.values()),
    txValues: Array.from(txMap.values()),
    notifValues: Array.from(notifMap.values()),
    auditValues: Array.from(auditMap.values()),
  };
}

export async function getSupabaseCheckpointMeta(): Promise<CloudCheckpointMeta | null> {
  if (!isSupabaseConfigured()) return null;

  const errors: string[] = [];
  let queryError: unknown = null;

  if (isSupabasePgConfigured()) {
    try {
      await ensureSupabasePgSchema();
      const sdb = getSupabasePgDb();
      if (sdb) {
        const rows = await withTransientPgRecovery(() =>
          sdb
            .select({
              id: schema.cloudCheckpoints.id,
              version: schema.cloudCheckpoints.version,
              checksum: schema.cloudCheckpoints.checksum,
              encoding: schema.cloudCheckpoints.encoding,
              schoolCount: schema.cloudCheckpoints.schoolCount,
              nonDefaultSchoolCount: schema.cloudCheckpoints.nonDefaultSchoolCount,
              userCount: schema.cloudCheckpoints.userCount,
              nonTestUserCount: schema.cloudCheckpoints.nonTestUserCount,
              studentCount: schema.cloudCheckpoints.studentCount,
              requestCount: schema.cloudCheckpoints.requestCount,
              superAdminCustomized: schema.cloudCheckpoints.superAdminCustomized,
              superAdminConfigUpdatedAt: schema.cloudCheckpoints.superAdminConfigUpdatedAt,
              hasRealData: schema.cloudCheckpoints.hasRealData,
              buildId: schema.cloudCheckpoints.buildId,
              updatedAt: schema.cloudCheckpoints.updatedAt,
            })
            .from(schema.cloudCheckpoints)
            .where(eq(schema.cloudCheckpoints.id, 'master'))
            .limit(1)
        );
        if (rows[0]) return rows[0];
      }
    } catch (err) {
      queryError = err;
      const detail = formatSupabaseError(err);
      errors.push(`PG: ${detail}`);
      console.warn('[Supabase PG] Metadata read notice:', detail);
    }
  }

  const client = getSupabaseRestClient();
  if (client) {
    if (isSupabaseSchemaCooldownActive() || isSupabaseUnreachableCooldownActive()) {
      return null;
    }
    try {
      const data = await withTransientSupabaseRetry(async () => {
        const { data: row, error } = await client
          .from('cloud_checkpoints')
          .select(
            'id, version, checksum, encoding, school_count, non_default_school_count, user_count, non_test_user_count, student_count, request_count, super_admin_customized, super_admin_config_updated_at, has_real_data, build_id, updated_at'
          )
          .eq('id', 'master')
          .maybeSingle();
        if (error) {
          throw error;
        }
        return row;
      }, 3, 350);

      clearSupabaseRestHealthFlags();

      if (data) {
        return {
          id: data.id,
          version: Number(data.version || 1),
          checksum: data.checksum,
          encoding: data.encoding,
          schoolCount: Number(data.school_count || 0),
          nonDefaultSchoolCount: Number(data.non_default_school_count || 0),
          userCount: Number(data.user_count || 0),
          nonTestUserCount: Number(data.non_test_user_count || 0),
          studentCount: Number(data.student_count || 0),
          requestCount: Number(data.request_count || 0),
          superAdminCustomized: Boolean(data.super_admin_customized),
          superAdminConfigUpdatedAt: data.super_admin_config_updated_at || null,
          hasRealData: Boolean(data.has_real_data),
          buildId: data.build_id || null,
          updatedAt: data.updated_at ? new Date(data.updated_at) : null,
        };
      }
      return null;
    } catch (err) {
      if (isMissingSupabaseTableError(err)) {
        noteMissingSupabaseSchema('metadata read');
        return null;
      }
      const detail = formatSupabaseError(err);
      if (isNetworkUnreachableSupabaseError(err)) {
        noteUnreachableSupabaseRest('metadata read', detail);
        return null;
      }
      queryError = err;
      errors.push(`REST: ${detail}`);
      console.warn('[Supabase REST] Metadata error:', detail);
    }
  }

  if (queryError) {
    const detailSuffix = errors.length > 0 ? ` (${errors.join(' | ')})` : '';
    throw new Error(`Supabase metadata query failed${detailSuffix}`, { cause: queryError });
  }
  return null;
}

export async function loadMasterCheckpointFromSupabase(): Promise<(CloudCheckpointMeta & { sqlDump: string }) | null> {
  if (!isSupabaseConfigured()) return null;

  if (isSupabasePgConfigured()) {
    try {
      await ensureSupabasePgSchema();
      const sdb = getSupabasePgDb();
      if (sdb) {
        const rows = await withTransientPgRecovery(() =>
          sdb
            .select()
            .from(schema.cloudCheckpoints)
            .where(eq(schema.cloudCheckpoints.id, 'master'))
            .limit(1)
        );
        const row = rows[0];
        if (row?.payload) {
          const sqlDump =
            row.encoding === 'gzip-base64'
              ? zlib.gunzipSync(Buffer.from(row.payload, 'base64')).toString('utf8')
              : row.payload;
          if (!row.checksum || crypto.createHash('sha256').update(sqlDump, 'utf8').digest('hex') === row.checksum) {
            return {
              id: row.id,
              version: Number(row.version || 1),
              checksum: row.checksum,
              encoding: row.encoding,
              schoolCount: Number(row.schoolCount || 0),
              nonDefaultSchoolCount: Number(row.nonDefaultSchoolCount || 0),
              userCount: Number(row.userCount || 0),
              nonTestUserCount: Number(row.nonTestUserCount || 0),
              studentCount: Number(row.studentCount || 0),
              requestCount: Number(row.requestCount || 0),
              superAdminCustomized: Boolean(row.superAdminCustomized),
              superAdminConfigUpdatedAt: row.superAdminConfigUpdatedAt || null,
              hasRealData: Boolean(row.hasRealData),
              buildId: row.buildId || null,
              updatedAt: row.updatedAt || null,
              sqlDump,
            };
          }
        }
      }
    } catch (err) {
      console.warn('[Supabase PG] Checkpoint load notice:', (err as any)?.message || String(err));
    }
  }

  const client = getSupabaseRestClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('cloud_checkpoints')
        .select('*')
        .eq('id', 'master')
        .maybeSingle();
      if (error || !data?.payload) return null;
      const sqlDump =
        data.encoding === 'gzip-base64'
          ? zlib.gunzipSync(Buffer.from(data.payload, 'base64')).toString('utf8')
          : data.payload;
      if (data.checksum && crypto.createHash('sha256').update(sqlDump, 'utf8').digest('hex') !== data.checksum) {
        console.warn('[Supabase REST] Checksum mismatch on master checkpoint.');
        return null;
      }
      return {
        id: data.id,
        version: Number(data.version || 1),
        checksum: data.checksum,
        encoding: data.encoding,
        schoolCount: Number(data.school_count || 0),
        nonDefaultSchoolCount: Number(data.non_default_school_count || 0),
        userCount: Number(data.user_count || 0),
        nonTestUserCount: Number(data.non_test_user_count || 0),
        studentCount: Number(data.student_count || 0),
        requestCount: Number(data.request_count || 0),
        superAdminCustomized: Boolean(data.super_admin_customized),
        superAdminConfigUpdatedAt: data.super_admin_config_updated_at || null,
        hasRealData: Boolean(data.has_real_data),
        buildId: data.build_id || null,
        updatedAt: data.updated_at ? new Date(data.updated_at) : null,
        sqlDump,
      };
    } catch (err) {
      console.warn('[Supabase REST] Checkpoint load error:', (err as any)?.message || String(err));
    }
  }

  return null;
}

export async function loadNormalizedStateFromSupabase(): Promise<{
  settingsRows: Array<{ key: string; value: string }>;
  planRows: Array<Record<string, any>>;
  schoolRows: Array<Record<string, any>>;
  requestRows: Array<Record<string, any>>;
  archiveRows: Array<Record<string, any>>;
} | null> {
  if (!isSupabaseConfigured()) return null;

  const parsePayload = (raw: string | null | undefined): Record<string, any> | null => {
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  };

  if (isSupabasePgConfigured()) {
    try {
      await ensureSupabasePgSchema();
      const sdb = getSupabasePgDb();
      if (sdb) {
        const [settingsList, plansList, schoolsList, requestsList, archivesList] = await withTransientPgRecovery(() =>
          Promise.all([
            sdb.select().from(schema.superAdminSettings),
            sdb.select().from(schema.subscriptionPlans),
            sdb.select().from(schema.schools),
            sdb.select().from(schema.schoolRequests),
            sdb.select().from(schema.deletedSchoolArchives),
          ])
        );
        if (
          settingsList.length > 0 ||
          plansList.length > 0 ||
          schoolsList.length > 0 ||
          requestsList.length > 0
        ) {
          return {
            settingsRows: settingsList.map((s) => ({ key: s.key, value: s.value })),
            planRows: plansList.map((p) => parsePayload(p.payloadJson)).filter((x): x is Record<string, any> => Boolean(x)),
            schoolRows: schoolsList.map((s) => parsePayload(s.payloadJson)).filter((x): x is Record<string, any> => Boolean(x)),
            requestRows: requestsList.map((r) => parsePayload(r.payloadJson)).filter((x): x is Record<string, any> => Boolean(x)),
            archiveRows: archivesList.map((a) => parsePayload(a.snapshotJson)).filter((x): x is Record<string, any> => Boolean(x)),
          };
        }
      }
    } catch (err) {
      console.warn('[Supabase PG] Normalized read notice:', (err as any)?.message || String(err));
    }
  }

  const client = getSupabaseRestClient();
  if (client) {
    try {
      const [settingsRes, plansRes, schoolsRes, reqsRes, archRes] = await Promise.all([
        client.from('super_admin_settings').select('key, value'),
        client.from('subscription_plans').select('payload_json'),
        client.from('schools').select('payload_json'),
        client.from('school_requests').select('payload_json'),
        client.from('deleted_school_archives').select('snapshot_json'),
      ]);
      if (settingsRes.error && plansRes.error && schoolsRes.error) return null;
      return {
        settingsRows: (settingsRes.data || []).map((s: any) => ({ key: String(s.key), value: String(s.value ?? '') })),
        planRows: (plansRes.data || []).map((p: any) => parsePayload(p.payload_json)).filter((x): x is Record<string, any> => Boolean(x)),
        schoolRows: (schoolsRes.data || []).map((s: any) => parsePayload(s.payload_json)).filter((x): x is Record<string, any> => Boolean(x)),
        requestRows: (reqsRes.data || []).map((r: any) => parsePayload(r.payload_json)).filter((x): x is Record<string, any> => Boolean(x)),
        archiveRows: (archRes.data || []).map((a: any) => parsePayload(a.snapshot_json)).filter((x): x is Record<string, any> => Boolean(x)),
      };
    } catch (err) {
      console.warn('[Supabase REST] Normalized read error:', (err as any)?.message || String(err));
    }
  }

  return null;
}

export async function syncCheckpointToSupabase(
  input: SaveMasterCheckpointInput,
  options: {
    precomputedChecksum?: string;
    precomputedPayload?: string;
    targetVersion?: number;
    knownExistingMeta?: CloudCheckpointMeta | null;
  } = {}
): Promise<{ saved: boolean; version: number; skippedReason?: string }> {
  if (!isSupabaseConfigured()) {
    return { saved: false, version: 0, skippedReason: 'supabase_not_configured' };
  }
  if (!isSupabasePgConfigured() && isSupabaseSchemaCooldownActive()) {
    return { saved: false, version: 0, skippedReason: 'supabase_schema_missing' };
  }
  if (!isSupabasePgConfigured() && isSupabaseUnreachableCooldownActive()) {
    return { saved: false, version: 0, skippedReason: 'supabase_unreachable' };
  }

  let existingMeta: CloudCheckpointMeta | null = null;
  if (options.knownExistingMeta !== undefined) {
    existingMeta = options.knownExistingMeta;
  } else {
    try {
      existingMeta = await getSupabaseCheckpointMeta();
    } catch (metaErr: any) {
      console.warn('[Supabase] Refusing write because existing checkpoint metadata could not be verified:', formatSupabaseError(metaErr));
      return { saved: false, version: 0, skippedReason: 'supabase_meta_unreadable' };
    }
    if (!isSupabasePgConfigured() && isSupabaseSchemaCooldownActive()) {
      return { saved: false, version: 0, skippedReason: 'supabase_schema_missing' };
    }
    if (!isSupabasePgConfigured() && isSupabaseUnreachableCooldownActive()) {
      return { saved: false, version: 0, skippedReason: 'supabase_unreachable' };
    }
  }

  const allowAccountShrink = Boolean(input.allowAccountShrink);
  const allowRequestShrink = Boolean(input.allowRequestShrink) || allowAccountShrink;
  const allowConfigShrink = Boolean(input.allowConfigShrink) || allowAccountShrink;

  if (existingMeta) {
    if (existingMeta.superAdminCustomized && !input.superAdminCustomized && !allowConfigShrink) {
      return {
        saved: false,
        version: existingMeta.version,
        skippedReason: 'anti_super_admin_reset_protection',
      };
    }
    if (!allowAccountShrink) {
      const wouldShrinkAccountsOrSchools =
        (!input.stats.hasRealData && existingMeta.hasRealData) ||
        existingMeta.nonDefaultSchoolCount > input.stats.nonDefaultSchoolCount ||
        existingMeta.schoolCount > input.stats.schoolCount ||
        existingMeta.nonTestUserCount > input.stats.nonTestUserCount ||
        existingMeta.userCount > input.stats.userCount ||
        (!allowRequestShrink && existingMeta.requestCount > input.stats.requestCount);
      if (wouldShrinkAccountsOrSchools) {
        return {
          saved: false,
          version: existingMeta.version,
          skippedReason: 'anti_account_shrink_protection',
        };
      }
    }
    if (!input.allowShrink && existingMeta.studentCount > input.stats.studentCount) {
      return {
        saved: false,
        version: existingMeta.version,
        skippedReason: 'anti_shrink_protection',
      };
    }
  }

  const checksum = options.precomputedChecksum || crypto.createHash('sha256').update(input.sqlDump, 'utf8').digest('hex');
  const compressedPayload =
    options.precomputedPayload || (await gzipAsync(Buffer.from(input.sqlDump, 'utf8'))).toString('base64');
  const minKnownNext = Number(input.minKnownVersion || 0) > 0 ? Number(input.minKnownVersion) + 1 : 1;
  const nextVersion = Math.max(
    options.targetVersion || 1,
    existingMeta ? Number(existingMeta.version || 0) + 1 : 1,
    minKnownNext
  );
  const now = new Date();
  const nowIso = now.toISOString();
  const normalizedData = input.normalized ? buildNormalizedRowsForWrite(input.normalized, now) : null;
  const statsShrank = Boolean(
    existingMeta &&
      (existingMeta.nonDefaultSchoolCount > input.stats.nonDefaultSchoolCount ||
        existingMeta.schoolCount > input.stats.schoolCount ||
        existingMeta.nonTestUserCount > input.stats.nonTestUserCount ||
        existingMeta.userCount > input.stats.userCount ||
        existingMeta.requestCount > input.stats.requestCount ||
        existingMeta.studentCount > input.stats.studentCount)
  );

  let savedPg = false;
  let savedRest = false;

  if (isSupabasePgConfigured()) {
    try {
      await ensureSupabasePgSchema();
      const sdb = getSupabasePgDb();
      if (sdb) {
        await withTransientPgRecovery(() =>
          sdb.transaction(async (tx) => {
            if (existingMeta && (input.allowShrink || allowAccountShrink || statsShrank)) {
              const prevRows = await tx
                .select()
                .from(schema.cloudCheckpoints)
                .where(eq(schema.cloudCheckpoints.id, 'master'))
                .limit(1);
              if (prevRows[0]) {
                await tx
                  .insert(schema.cloudCheckpoints)
                  .values({
                    ...prevRows[0],
                    id: 'previous',
                    updatedAt: now,
                  })
                  .onConflictDoUpdate({
                    target: schema.cloudCheckpoints.id,
                    set: {
                      version: prevRows[0].version,
                      encoding: prevRows[0].encoding,
                      checksum: prevRows[0].checksum,
                      payload: prevRows[0].payload,
                      schoolCount: prevRows[0].schoolCount,
                      nonDefaultSchoolCount: prevRows[0].nonDefaultSchoolCount,
                      userCount: prevRows[0].userCount,
                      nonTestUserCount: prevRows[0].nonTestUserCount,
                      studentCount: prevRows[0].studentCount,
                      requestCount: prevRows[0].requestCount,
                      superAdminCustomized: prevRows[0].superAdminCustomized,
                      superAdminConfigUpdatedAt: prevRows[0].superAdminConfigUpdatedAt,
                      hasRealData: prevRows[0].hasRealData,
                      buildId: prevRows[0].buildId,
                      updatedAt: now,
                    },
                  });
              }
            }

            await tx
              .insert(schema.cloudCheckpoints)
              .values({
                id: 'master',
                version: nextVersion,
                encoding: 'gzip-base64',
                checksum,
                payload: compressedPayload,
                schoolCount: input.stats.schoolCount,
                nonDefaultSchoolCount: input.stats.nonDefaultSchoolCount,
                userCount: input.stats.userCount,
                nonTestUserCount: input.stats.nonTestUserCount,
                studentCount: input.stats.studentCount,
                requestCount: input.stats.requestCount,
                superAdminCustomized: input.superAdminCustomized,
                superAdminConfigUpdatedAt: input.superAdminConfigUpdatedAt,
                hasRealData: input.stats.hasRealData,
                buildId: input.buildId,
                updatedAt: now,
              })
              .onConflictDoUpdate({
                target: schema.cloudCheckpoints.id,
                set: {
                  version: nextVersion,
                  encoding: 'gzip-base64',
                  checksum,
                  payload: compressedPayload,
                  schoolCount: input.stats.schoolCount,
                  nonDefaultSchoolCount: input.stats.nonDefaultSchoolCount,
                  userCount: input.stats.userCount,
                  nonTestUserCount: input.stats.nonTestUserCount,
                  studentCount: input.stats.studentCount,
                  requestCount: input.stats.requestCount,
                  superAdminCustomized: input.superAdminCustomized,
                  superAdminConfigUpdatedAt: input.superAdminConfigUpdatedAt,
                  hasRealData: input.stats.hasRealData,
                  buildId: input.buildId,
                  updatedAt: now,
                },
              });

            if (normalizedData) {
              if (normalizedData.settingsValues.length > 0) {
                if (allowConfigShrink) {
                  const keepKeys = Array.from(
                    new Set([...normalizedData.settingsMap.keys(), 'system_jwt_secret', 'system_jwt_secret_history', 'anti_reset_protection_enabled', 'anti_reset_protection_activated_at'])
                  );
                  await tx.delete(schema.superAdminSettings).where(notInArray(schema.superAdminSettings.key, keepKeys));
                }
                await tx
                  .insert(schema.superAdminSettings)
                  .values(normalizedData.settingsValues)
                  .onConflictDoUpdate({
                    target: schema.superAdminSettings.key,
                    set: { value: sql`excluded.value`, updatedAt: sql`excluded.updated_at` },
                  });
              }

              if (normalizedData.planValues.length > 0 || allowConfigShrink) {
                await tx.delete(schema.subscriptionPlans);
                if (normalizedData.planValues.length > 0) {
                  await tx.insert(schema.subscriptionPlans).values(normalizedData.planValues);
                }
              }

              if (normalizedData.schoolValues.length > 0 || allowAccountShrink) {
                await tx.delete(schema.schools);
                if (normalizedData.schoolValues.length > 0) {
                  await tx.insert(schema.schools).values(normalizedData.schoolValues);
                }
              }

              if (normalizedData.reqValues.length > 0 || allowRequestShrink) {
                await tx.delete(schema.schoolRequests);
                if (normalizedData.reqValues.length > 0) {
                  await tx.insert(schema.schoolRequests).values(normalizedData.reqValues);
                }
              }

              if (normalizedData.archValues.length > 0) {
                await tx
                  .insert(schema.deletedSchoolArchives)
                  .values(normalizedData.archValues)
                  .onConflictDoUpdate({
                    target: schema.deletedSchoolArchives.id,
                    set: { snapshotJson: sql`excluded.snapshot_json` },
                  });
              }

              if (normalizedData.userValues.length > 0) {
                await tx.delete(schema.users);
                await tx.insert(schema.users).values(normalizedData.userValues);
              }

              if (normalizedData.licenseValues.length > 0 || input.allowShrink) {
                await tx.delete(schema.subscriptionLicenses);
                if (normalizedData.licenseValues.length > 0) {
                  await tx.insert(schema.subscriptionLicenses).values(normalizedData.licenseValues);
                }
              }

              if (normalizedData.txValues.length > 0 || input.allowShrink) {
                await tx.delete(schema.subscriptionTransactions);
                if (normalizedData.txValues.length > 0) {
                  await tx.insert(schema.subscriptionTransactions).values(normalizedData.txValues);
                }
              }

              if (normalizedData.notifValues.length > 0 || input.allowShrink) {
                await tx.delete(schema.superAdminNotifications);
                if (normalizedData.notifValues.length > 0) {
                  await tx.insert(schema.superAdminNotifications).values(normalizedData.notifValues);
                }
              }

              if (normalizedData.auditValues.length > 0) {
                await tx
                  .insert(schema.saasAuditLogs)
                  .values(normalizedData.auditValues)
                  .onConflictDoNothing({ target: schema.saasAuditLogs.id });
              }
            }
          })
        );
        savedPg = true;
      }
    } catch (err) {
      console.warn('[Supabase PG] Checkpoint sync warning:', (err as any)?.message || String(err));
    }
  }

  const client = getSupabaseRestClient();
  if (client && !savedPg && !isSupabaseSchemaCooldownActive() && !isSupabaseUnreachableCooldownActive()) {
    try {
      await withTransientSupabaseRetry(async () => {
        const { error: cpErr } = await client.from('cloud_checkpoints').upsert(
          {
            id: 'master',
            version: nextVersion,
            encoding: 'gzip-base64',
            checksum,
            payload: compressedPayload,
            school_count: input.stats.schoolCount,
            non_default_school_count: input.stats.nonDefaultSchoolCount,
            user_count: input.stats.userCount,
            non_test_user_count: input.stats.nonTestUserCount,
            student_count: input.stats.studentCount,
            request_count: input.stats.requestCount,
            super_admin_customized: input.superAdminCustomized,
            super_admin_config_updated_at: input.superAdminConfigUpdatedAt,
            has_real_data: input.stats.hasRealData,
            build_id: input.buildId,
            updated_at: nowIso,
          },
          { onConflict: 'id' }
        );
        if (cpErr) throw cpErr;
      }, 3, 400);
      clearSupabaseRestHealthFlags();
      savedRest = true;

      if (normalizedData) {
        const restOps: Promise<any>[] = [];
        if (normalizedData.settingsValues.length > 0) {
          restOps.push(
            Promise.resolve(
              client
                .from('super_admin_settings')
                .upsert(
                  normalizedData.settingsValues.map((s) => ({ key: s.key, value: s.value, updated_at: nowIso })),
                  { onConflict: 'key' }
                )
            )
          );
        }
        if (normalizedData.planValues.length > 0) {
          restOps.push(
            Promise.resolve(
              client
                .from('subscription_plans')
                .upsert(
                  normalizedData.planValues.map((p) => ({
                    id: p.id,
                    name: p.name,
                    price: p.price,
                    period: p.period,
                    type: p.type,
                    color: p.color,
                    is_recommended: p.isRecommended,
                    student_limit: p.studentLimit,
                    staff_limit: p.staffLimit,
                    features_json: p.featuresJson,
                    payload_json: p.payloadJson,
                    updated_at: nowIso,
                  })),
                  { onConflict: 'id' }
                )
            )
          );
        }
        if (normalizedData.schoolValues.length > 0) {
          restOps.push(
            Promise.resolve(
              client
                .from('schools')
                .upsert(
                  normalizedData.schoolValues.map((sc) => ({
                    id: sc.id,
                    nom: sc.nom,
                    code_ecole: sc.codeEcole,
                    email: sc.email,
                    telephone: sc.telephone,
                    adresse: sc.adresse,
                    pays: sc.pays,
                    devise: sc.devise,
                    plan_abonnement: sc.planAbonnement,
                    statut_abonnement: sc.statutAbonnement,
                    date_fin_abonnement: sc.dateFinAbonnement,
                    subscription_key: sc.subscriptionKey,
                    payload_json: sc.payloadJson,
                    updated_at: nowIso,
                  })),
                  { onConflict: 'id' }
                )
            )
          );
        }
        if (normalizedData.reqValues.length > 0) {
          restOps.push(
            Promise.resolve(
              client
                .from('school_requests')
                .upsert(
                  normalizedData.reqValues.map((r) => ({
                    id: r.id,
                    reference: r.reference,
                    nom_ecole: r.nomEcole,
                    email_ecole: r.emailEcole,
                    demandeur_nom: r.demandeurNom,
                    demandeur_email: r.demandeurEmail,
                    demandeur_telephone: r.demandeurTelephone,
                    plan_souhaite: r.planSouhaite,
                    statut: r.statut,
                    school_id: r.schoolId,
                    motif_rejet: r.motifRejet,
                    payload_json: r.payloadJson,
                    updated_at: nowIso,
                  })),
                  { onConflict: 'id' }
                )
            )
          );
        }
        if (normalizedData.userValues.length > 0) {
          restOps.push(
            Promise.resolve(
              client
                .from('users')
                .upsert(
                  normalizedData.userValues.map((u) => ({
                    uid: u.uid,
                    email: u.email,
                    nom: u.nom,
                    role: u.role,
                    school_id: u.schoolId,
                    updated_at: nowIso,
                  })),
                  { onConflict: 'uid' }
                )
            )
          );
        }
        if (normalizedData.licenseValues.length > 0) {
          restOps.push(
            Promise.resolve(
              client
                .from('subscription_licenses')
                .upsert(
                  normalizedData.licenseValues.map((l) => ({
                    id: l.id,
                    license_key: l.licenseKey,
                    client_email: l.clientEmail,
                    school_id: l.schoolId,
                    plan: l.plan,
                    status: l.status,
                    expires_at: l.expiresAt,
                    payload_json: l.payloadJson,
                    updated_at: nowIso,
                  })),
                  { onConflict: 'id' }
                )
            )
          );
        }
        if (normalizedData.txValues.length > 0) {
          restOps.push(
            Promise.resolve(
              client
                .from('subscription_transactions')
                .upsert(
                  normalizedData.txValues.map((t) => ({
                    id: t.id,
                    reference: t.reference,
                    email: t.email,
                    school_name: t.schoolName,
                    amount: t.amount,
                    status: t.status,
                    operator: t.operator,
                    payload_json: t.payloadJson,
                    updated_at: nowIso,
                  })),
                  { onConflict: 'id' }
                )
            )
          );
        }
        if (normalizedData.notifValues.length > 0) {
          restOps.push(
            Promise.resolve(
              client
                .from('super_admin_notifications')
                .upsert(
                  normalizedData.notifValues.map((n) => ({
                    id: n.id,
                    type: n.type,
                    school_code: n.schoolCode,
                    titre: n.titre,
                    message: n.message,
                    lu: n.lu,
                    payload_json: n.payloadJson,
                  })),
                  { onConflict: 'id' }
                )
            )
          );
        }
        if (normalizedData.auditValues.length > 0) {
          restOps.push(
            Promise.resolve(
              client
                .from('saas_audit_logs')
                .upsert(
                  normalizedData.auditValues.map((a) => ({
                    id: a.id,
                    user_id: a.userId,
                    action: a.action,
                    details: a.details,
                    ip_address: a.ipAddress,
                  })),
                  { onConflict: 'id' }
                )
            )
          );
        }
        if (normalizedData.archValues.length > 0) {
          restOps.push(
            Promise.resolve(
              client
                .from('deleted_school_archives')
                .upsert(
                  normalizedData.archValues.map((a) => ({
                    id: a.id,
                    original_school_id: a.originalSchoolId,
                    nom: a.nom,
                    code_ecole: a.codeEcole,
                    deleted_by: a.deletedBy,
                    reason: a.reason,
                    snapshot_json: a.snapshotJson,
                  })),
                  { onConflict: 'id' }
                )
            )
          );
        }
        if (restOps.length > 0) {
          await Promise.allSettled(restOps);
        }
      }
    } catch (err) {
      console.warn('[Supabase REST] Checkpoint sync warning:', (err as any)?.message || String(err));
    }
  } else if (client && savedPg) {
    // PG and REST target the same Supabase project when both are configured; mark synced.
    savedRest = true;
  }

  return {
    saved: savedPg || savedRest,
    version: savedPg || savedRest ? nextVersion : 0,
    skippedReason: savedPg || savedRest ? undefined : 'supabase_write_failed',
  };
}

export async function getOrInitSupabaseJwtSecretDetailed(
  fallbackSecret: string,
  preferredEnvSecret?: string,
  extraCandidateSecrets: string[] = []
): Promise<{ secret: string; historySecrets: string[]; syncedWithDb: boolean }> {
  const cleanEnv =
    preferredEnvSecret && preferredEnvSecret.trim().length >= 32 && preferredEnvSecret.trim() !== 'fallback_secret_for_dev_only'
      ? preferredEnvSecret.trim()
      : '';
  const cleanFallback =
    fallbackSecret && fallbackSecret.trim().length >= 32 && fallbackSecret.trim() !== 'fallback_secret_for_dev_only'
      ? fallbackSecret.trim()
      : '';
  const cleanExtras = Array.from(
    new Set(
      (extraCandidateSecrets || [])
        .map((s) => (typeof s === 'string' ? s.trim() : ''))
        .filter((s) => s.length >= 32 && s !== 'fallback_secret_for_dev_only')
    )
  );

  if (!isSupabaseConfigured()) {
    return { secret: cleanEnv || cleanFallback || fallbackSecret, historySecrets: cleanExtras, syncedWithDb: false };
  }

  if (isSupabasePgConfigured()) {
    try {
      await ensureSupabasePgSchema();
      const sdb = getSupabasePgDb();
      if (sdb) {
        return await withTransientPgRecovery(async () => {
          const rows = await sdb
            .select({ key: schema.superAdminSettings.key, value: schema.superAdminSettings.value })
            .from(schema.superAdminSettings)
            .where(inArray(schema.superAdminSettings.key, ['system_jwt_secret', 'system_jwt_secret_history']));

          const rowMap = new Map(rows.map((r) => [r.key, r.value]));
          let canonicalSecret = (rowMap.get('system_jwt_secret') || '').trim();
          const historySet = new Set(parseJwtSecretHistory(rowMap.get('system_jwt_secret_history')));

          if (canonicalSecret.length < 32) {
            const seed = cleanEnv || cleanFallback;
            if (seed) {
              await sdb
                .insert(schema.superAdminSettings)
                .values({ key: 'system_jwt_secret', value: seed, updatedAt: new Date() })
                .onConflictDoNothing({ target: schema.superAdminSettings.key });
              const recheck = await sdb
                .select({ value: schema.superAdminSettings.value })
                .from(schema.superAdminSettings)
                .where(eq(schema.superAdminSettings.key, 'system_jwt_secret'))
                .limit(1);
              canonicalSecret = (recheck[0]?.value || '').trim();
            }
          }

          let changed = false;
          for (const cand of [cleanEnv, ...cleanExtras]) {
            if (cand && cand.length >= 32 && cand !== canonicalSecret && !historySet.has(cand)) {
              historySet.add(cand);
              changed = true;
            }
          }
          const merged = Array.from(historySet).slice(-8);
          if (changed && merged.length > 0) {
            await sdb
              .insert(schema.superAdminSettings)
              .values({ key: 'system_jwt_secret_history', value: JSON.stringify(merged), updatedAt: new Date() })
              .onConflictDoUpdate({
                target: schema.superAdminSettings.key,
                set: { value: JSON.stringify(merged), updatedAt: new Date() },
              });
          }

          if (canonicalSecret.length >= 32) {
            return { secret: canonicalSecret, historySecrets: merged, syncedWithDb: true };
          }
          return { secret: cleanEnv || cleanFallback || fallbackSecret, historySecrets: merged, syncedWithDb: false };
        }, 3);
      }
    } catch (err) {
      console.warn('[Supabase PG] JWT secret sync notice:', (err as any)?.message || String(err));
    }
  }

  const client = getSupabaseRestClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('super_admin_settings')
        .select('key, value')
        .in('key', ['system_jwt_secret', 'system_jwt_secret_history']);
      if (!error) {
        const rowMap = new Map((data || []).map((r: any) => [String(r.key), String(r.value ?? '')]));
        let canonicalSecret = (rowMap.get('system_jwt_secret') || '').trim();
        const historySet = new Set(parseJwtSecretHistory(rowMap.get('system_jwt_secret_history')));
        if (canonicalSecret.length < 32 && (cleanEnv || cleanFallback)) {
          const seed = cleanEnv || cleanFallback;
          await client
            .from('super_admin_settings')
            .upsert({ key: 'system_jwt_secret', value: seed, updated_at: new Date().toISOString() }, { onConflict: 'key', ignoreDuplicates: true });
          const { data: recheck } = await client
            .from('super_admin_settings')
            .select('value')
            .eq('key', 'system_jwt_secret')
            .maybeSingle();
          canonicalSecret = String(recheck?.value || seed).trim();
        }
        let changed = false;
        for (const cand of [cleanEnv, ...cleanExtras]) {
          if (cand && cand.length >= 32 && cand !== canonicalSecret && !historySet.has(cand)) {
            historySet.add(cand);
            changed = true;
          }
        }
        const merged = Array.from(historySet).slice(-8);
        if (changed && merged.length > 0) {
          await client
            .from('super_admin_settings')
            .upsert(
              { key: 'system_jwt_secret_history', value: JSON.stringify(merged), updated_at: new Date().toISOString() },
              { onConflict: 'key' }
            );
        }
        if (canonicalSecret.length >= 32) {
          return { secret: canonicalSecret, historySecrets: merged, syncedWithDb: true };
        }
      }
    } catch (err) {
      console.warn('[Supabase REST] JWT secret sync notice:', (err as any)?.message || String(err));
    }
  }

  return { secret: cleanEnv || cleanFallback || fallbackSecret, historySecrets: cleanExtras, syncedWithDb: false };
}

export async function appendJwtSecretHistoryToSupabase(secrets: string[]): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  const candidates = Array.from(
    new Set(
      (secrets || [])
        .map((s) => (typeof s === 'string' ? s.trim() : ''))
        .filter((s) => s.length >= 32 && s !== 'fallback_secret_for_dev_only')
    )
  );
  if (candidates.length === 0) return true;

  if (isSupabasePgConfigured()) {
    try {
      await ensureSupabasePgSchema();
      const sdb = getSupabasePgDb();
      if (sdb) {
        return await withTransientPgRecovery(async () => {
          const rows = await sdb
            .select({ key: schema.superAdminSettings.key, value: schema.superAdminSettings.value })
            .from(schema.superAdminSettings)
            .where(inArray(schema.superAdminSettings.key, ['system_jwt_secret', 'system_jwt_secret_history']));
          const rowMap = new Map(rows.map((r) => [r.key, r.value]));
          const canonical = (rowMap.get('system_jwt_secret') || '').trim();
          const historySet = new Set(parseJwtSecretHistory(rowMap.get('system_jwt_secret_history')));
          let changed = false;
          for (const s of candidates) {
            if (s !== canonical && !historySet.has(s)) {
              historySet.add(s);
              changed = true;
            }
          }
          if (!changed) return true;
          const merged = Array.from(historySet).slice(-8);
          await sdb
            .insert(schema.superAdminSettings)
            .values({ key: 'system_jwt_secret_history', value: JSON.stringify(merged), updatedAt: new Date() })
            .onConflictDoUpdate({
              target: schema.superAdminSettings.key,
              set: { value: JSON.stringify(merged), updatedAt: new Date() },
            });
          return true;
        }, 3);
      }
    } catch (err) {
      console.warn('[Supabase PG] JWT history append notice:', (err as any)?.message || String(err));
    }
  }

  const client = getSupabaseRestClient();
  if (client) {
    try {
      const { data } = await client
        .from('super_admin_settings')
        .select('key, value')
        .in('key', ['system_jwt_secret', 'system_jwt_secret_history']);
      const rowMap = new Map((data || []).map((r: any) => [String(r.key), String(r.value ?? '')]));
      const canonical = (rowMap.get('system_jwt_secret') || '').trim();
      const historySet = new Set(parseJwtSecretHistory(rowMap.get('system_jwt_secret_history')));
      let changed = false;
      for (const s of candidates) {
        if (s !== canonical && !historySet.has(s)) {
          historySet.add(s);
          changed = true;
        }
      }
      if (!changed) return true;
      await client
        .from('super_admin_settings')
        .upsert(
          { key: 'system_jwt_secret_history', value: JSON.stringify(Array.from(historySet).slice(-8)), updated_at: new Date().toISOString() },
          { onConflict: 'key' }
        );
      return true;
    } catch {
      return false;
    }
  }

  return false;
}

export async function upsertSuperAdminSettingsToSupabase(
  rows: Array<{ key: string; value: string }>
): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  const dedup = new Map<string, { key: string; value: string; updatedAt: Date }>();
  const now = new Date();
  for (const r of rows) {
    if (!r?.key) continue;
    const k = String(r.key);
    dedup.set(k, { key: k, value: String(r.value ?? ''), updatedAt: now });
  }
  const values = Array.from(dedup.values());
  if (values.length === 0) return true;

  if (isSupabasePgConfigured()) {
    try {
      await ensureSupabasePgSchema();
      const sdb = getSupabasePgDb();
      if (sdb) {
        await withTransientPgRecovery(() =>
          sdb
            .insert(schema.superAdminSettings)
            .values(values)
            .onConflictDoUpdate({
              target: schema.superAdminSettings.key,
              set: { value: sql`excluded.value`, updatedAt: sql`excluded.updated_at` },
            })
        );
        return true;
      }
    } catch (err) {
      console.warn('[Supabase PG] Settings upsert notice:', (err as any)?.message || String(err));
    }
  }

  const client = getSupabaseRestClient();
  if (client) {
    try {
      const nowIso = now.toISOString();
      const { error } = await client
        .from('super_admin_settings')
        .upsert(
          values.map((v) => ({ key: v.key, value: v.value, updated_at: nowIso })),
          { onConflict: 'key' }
        );
      return !error;
    } catch {
      return false;
    }
  }
  return false;
}

export async function deleteSuperAdminSettingsFromSupabase(keys: string[]): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  const cleanKeys = Array.from(new Set((keys || []).map((k) => String(k || '').trim()).filter(Boolean)));
  if (cleanKeys.length === 0) return true;

  if (isSupabasePgConfigured()) {
    try {
      await ensureSupabasePgSchema();
      const sdb = getSupabasePgDb();
      if (sdb) {
        await withTransientPgRecovery(() =>
          sdb.delete(schema.superAdminSettings).where(inArray(schema.superAdminSettings.key, cleanKeys))
        );
        return true;
      }
    } catch (err) {
      console.warn('[Supabase PG] Settings delete notice:', (err as any)?.message || String(err));
    }
  }

  const client = getSupabaseRestClient();
  if (client) {
    try {
      const { error } = await client.from('super_admin_settings').delete().in('key', cleanKeys);
      return !error;
    } catch {
      return false;
    }
  }
  return false;
}

export async function saveSchoolBackupToSupabase(params: {
  schoolId: number;
  label: string;
  backupType: string;
  format: string;
  checksumSha256: string;
  sizeBytes: number;
  payload: string;
}): Promise<number | null> {
  if (!isSupabaseConfigured()) return null;

  if (isSupabasePgConfigured()) {
    try {
      await ensureSupabasePgSchema();
      const sdb = getSupabasePgDb();
      if (sdb) {
        const inserted = await withTransientPgRecovery(() =>
          sdb
            .insert(schema.cloudBackupSnapshots)
            .values({
              schoolId: params.schoolId,
              label: params.label,
              backupType: params.backupType,
              format: params.format,
              checksumSha256: params.checksumSha256,
              sizeBytes: params.sizeBytes,
              payload: params.payload,
            })
            .returning({ id: schema.cloudBackupSnapshots.id })
        );
        return inserted[0]?.id ?? null;
      }
    } catch (err) {
      console.warn('[Supabase PG] Snapshot save notice:', (err as any)?.message || String(err));
    }
  }

  const client = getSupabaseRestClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('cloud_backup_snapshots')
        .insert({
          school_id: params.schoolId,
          label: params.label,
          backup_type: params.backupType,
          format: params.format,
          checksum_sha256: params.checksumSha256,
          size_bytes: params.sizeBytes,
          payload: params.payload,
        })
        .select('id')
        .single();
      if (!error && data?.id != null) return Number(data.id);
    } catch {}
  }

  return null;
}

export async function loadSchoolBackupFromSupabase(
  schoolId: number,
  checksumSha256?: string | null
): Promise<{
  id: number;
  schoolId: number;
  label: string | null;
  backupType: string;
  format: string;
  checksumSha256: string | null;
  sizeBytes: number | null;
  payload: string;
  createdAt: Date | null;
} | null> {
  if (!isSupabaseConfigured()) return null;

  if (isSupabasePgConfigured()) {
    try {
      await ensureSupabasePgSchema();
      const sdb = getSupabasePgDb();
      if (sdb) {
        return await withTransientPgRecovery(async () => {
          if (checksumSha256) {
            const exact = await sdb
              .select()
              .from(schema.cloudBackupSnapshots)
              .where(
                and(
                  eq(schema.cloudBackupSnapshots.schoolId, schoolId),
                  eq(schema.cloudBackupSnapshots.checksumSha256, checksumSha256)
                )
              )
              .orderBy(desc(schema.cloudBackupSnapshots.createdAt))
              .limit(1);
            if (exact[0]?.payload) return exact[0];
          }
          const latest = await sdb
            .select()
            .from(schema.cloudBackupSnapshots)
            .where(eq(schema.cloudBackupSnapshots.schoolId, schoolId))
            .orderBy(desc(schema.cloudBackupSnapshots.createdAt))
            .limit(1);
          return latest[0] || null;
        });
      }
    } catch {}
  }

  const client = getSupabaseRestClient();
  if (client) {
    try {
      let query = client
        .from('cloud_backup_snapshots')
        .select('*')
        .eq('school_id', schoolId)
        .order('created_at', { ascending: false })
        .limit(1);
      if (checksumSha256) {
        const { data: exact } = await client
          .from('cloud_backup_snapshots')
          .select('*')
          .eq('school_id', schoolId)
          .eq('checksum_sha256', checksumSha256)
          .order('created_at', { ascending: false })
          .limit(1);
        if (exact?.[0]?.payload) {
          const r = exact[0];
          return {
            id: Number(r.id),
            schoolId: Number(r.school_id),
            label: r.label ?? null,
            backupType: r.backup_type,
            format: r.format,
            checksumSha256: r.checksum_sha256 ?? null,
            sizeBytes: r.size_bytes ?? null,
            payload: r.payload,
            createdAt: r.created_at ? new Date(r.created_at) : null,
          };
        }
      }
      const { data } = await query;
      const r = data?.[0];
      if (!r?.payload) return null;
      return {
        id: Number(r.id),
        schoolId: Number(r.school_id),
        label: r.label ?? null,
        backupType: r.backup_type,
        format: r.format,
        checksumSha256: r.checksum_sha256 ?? null,
        sizeBytes: r.size_bytes ?? null,
        payload: r.payload,
        createdAt: r.created_at ? new Date(r.created_at) : null,
      };
    } catch {}
  }

  return null;
}

export async function listSchoolBackupsFromSupabase(schoolId: number, limitCount = 20) {
  if (!isSupabaseConfigured()) return [];

  if (isSupabasePgConfigured()) {
    try {
      await ensureSupabasePgSchema();
      const sdb = getSupabasePgDb();
      if (sdb) {
        return await withTransientPgRecovery(() =>
          sdb
            .select({
              id: schema.cloudBackupSnapshots.id,
              schoolId: schema.cloudBackupSnapshots.schoolId,
              label: schema.cloudBackupSnapshots.label,
              backupType: schema.cloudBackupSnapshots.backupType,
              format: schema.cloudBackupSnapshots.format,
              checksumSha256: schema.cloudBackupSnapshots.checksumSha256,
              sizeBytes: schema.cloudBackupSnapshots.sizeBytes,
              createdAt: schema.cloudBackupSnapshots.createdAt,
            })
            .from(schema.cloudBackupSnapshots)
            .where(eq(schema.cloudBackupSnapshots.schoolId, schoolId))
            .orderBy(desc(schema.cloudBackupSnapshots.createdAt))
            .limit(limitCount)
        );
      }
    } catch {}
  }

  const client = getSupabaseRestClient();
  if (client) {
    try {
      const { data } = await client
        .from('cloud_backup_snapshots')
        .select('id, school_id, label, backup_type, format, checksum_sha256, size_bytes, created_at')
        .eq('school_id', schoolId)
        .order('created_at', { ascending: false })
        .limit(limitCount);
      return (data || []).map((r: any) => ({
        id: Number(r.id),
        schoolId: Number(r.school_id),
        label: r.label ?? null,
        backupType: r.backup_type,
        format: r.format,
        checksumSha256: r.checksum_sha256 ?? null,
        sizeBytes: r.size_bytes ?? null,
        createdAt: r.created_at ? new Date(r.created_at) : null,
      }));
    } catch {}
  }

  return [];
}

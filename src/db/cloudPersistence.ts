import zlib from 'zlib';
import crypto from 'crypto';
import { promisify } from 'util';
import { and, desc, eq, inArray, notInArray, sql } from 'drizzle-orm';

const gzipAsync = promisify(zlib.gzip);
import { pgDb, isCloudSqlConfigured, withTransientPgRecovery } from './index.ts';
import {
  cloudCheckpoints,
  cloudBackupSnapshots,
  deletedSchoolArchives,
  saasAuditLogs,
  schoolRequests,
  schools,
  subscriptionLicenses,
  subscriptionPlans,
  subscriptionTransactions,
  superAdminNotifications,
  superAdminSettings,
  users,
} from './schema.ts';
import {
  appendJwtSecretHistoryToSupabase,
  deleteSuperAdminSettingsFromSupabase,
  getOrInitSupabaseJwtSecretDetailed,
  getSupabaseCheckpointMeta,
  getSupabaseEnvConfigReport,
  getSupabaseMode,
  isSupabaseConfigured,
  listSchoolBackupsFromSupabase,
  loadMasterCheckpointFromSupabase,
  loadNormalizedStateFromSupabase,
  loadSchoolBackupFromSupabase,
  saveSchoolBackupToSupabase,
  syncCheckpointToSupabase,
  testSupabaseConnection,
  upsertSuperAdminSettingsToSupabase,
} from './supabase.ts';

export { getSupabaseEnvConfigReport, getSupabaseMode, isSupabaseConfigured, testSupabaseConnection };

export function isRemoteDatabaseConfigured(): boolean {
  return isCloudSqlConfigured() || isSupabaseConfigured();
}

export interface CloudCheckpointMeta {
  id: string;
  version: number;
  checksum: string;
  encoding: string;
  schoolCount: number;
  nonDefaultSchoolCount: number;
  userCount: number;
  nonTestUserCount: number;
  studentCount: number;
  requestCount: number;
  superAdminCustomized: boolean;
  superAdminConfigUpdatedAt: string | null;
  hasRealData: boolean;
  buildId: string | null;
  updatedAt: Date | null;
}

export interface SaveMasterCheckpointInput {
  sqlDump: string;
  stats: {
    schoolCount: number;
    nonDefaultSchoolCount: number;
    userCount: number;
    nonTestUserCount: number;
    studentCount: number;
    requestCount: number;
    hasRealData: boolean;
  };
  superAdminCustomized: boolean;
  superAdminConfigUpdatedAt: string | null;
  buildId: string;
  allowShrink: boolean;
  allowAccountShrink?: boolean;
  allowRequestShrink?: boolean;
  allowConfigShrink?: boolean;
  minKnownVersion?: number;
  normalized?: {
    settingsRows: Array<{ key: string; value: string }>;
    planRows: Array<Record<string, any>>;
    schoolRows: Array<Record<string, any>>;
    requestRows: Array<Record<string, any>>;
    userRows: Array<Record<string, any>>;
    archiveRows: Array<Record<string, any>>;
    licenseRows?: Array<Record<string, any>>;
    transactionRows?: Array<Record<string, any>>;
    notificationRows?: Array<Record<string, any>>;
    auditRows?: Array<Record<string, any>>;
  };
}

function scoreCheckpointMeta(meta: CloudCheckpointMeta): number {
  return (
    (meta.hasRealData ? 100000 : 0) +
    (meta.superAdminCustomized ? 5000 : 0) +
    Number(meta.nonDefaultSchoolCount || 0) * 500 +
    Number(meta.nonTestUserCount || 0) * 100 +
    Number(meta.requestCount || 0) * 50 +
    Number(meta.studentCount || 0) * 20 +
    Number(meta.userCount || 0) * 5 +
    Number(meta.schoolCount || 0) * 5
  );
}

function pickAuthoritativeCheckpointMeta<T extends CloudCheckpointMeta>(
  pgItem: T | null,
  supaItem: T | null
): { winner: T | null; source: 'pg' | 'supabase' | null } {
  if (pgItem && !supaItem) return { winner: pgItem, source: 'pg' };
  if (supaItem && !pgItem) return { winner: supaItem, source: 'supabase' };
  if (!pgItem || !supaItem) return { winner: null, source: null };

  if (pgItem.hasRealData !== supaItem.hasRealData) {
    return pgItem.hasRealData
      ? { winner: pgItem, source: 'pg' }
      : { winner: supaItem, source: 'supabase' };
  }

  if (pgItem.version !== supaItem.version) {
    const higher = pgItem.version > supaItem.version ? { item: pgItem, src: 'pg' as const } : { item: supaItem, src: 'supabase' as const };
    const lower = pgItem.version > supaItem.version ? { item: supaItem, src: 'supabase' as const } : { item: pgItem, src: 'pg' as const };
    // Guard against a fresh/uncustomized store somehow claiming a higher version over a customized richer store
    if (lower.item.superAdminCustomized && !higher.item.superAdminCustomized) {
      return { winner: lower.item, source: lower.src };
    }
    return { winner: higher.item, source: higher.src };
  }

  const pgScore = scoreCheckpointMeta(pgItem);
  const supaScore = scoreCheckpointMeta(supaItem);
  return supaScore > pgScore
    ? { winner: supaItem, source: 'supabase' }
    : { winner: pgItem, source: 'pg' };
}

export async function getMasterCheckpointMetaDetailed(): Promise<{
  winner: CloudCheckpointMeta | null;
  source: 'pg' | 'supabase' | null;
  pgMeta: CloudCheckpointMeta | null;
  supaMeta: CloudCheckpointMeta | null;
  pgReadOk: boolean;
  supaReadOk: boolean;
}> {
  const hasPg = isCloudSqlConfigured();
  const hasSupabase = isSupabaseConfigured();
  if (!hasPg && !hasSupabase) {
    return { winner: null, source: null, pgMeta: null, supaMeta: null, pgReadOk: true, supaReadOk: true };
  }

  let pgMeta: CloudCheckpointMeta | null = null;
  let pgError: unknown = null;
  let pgReadOk = !hasPg;
  let supaMeta: CloudCheckpointMeta | null = null;
  let supaError: unknown = null;
  let supaReadOk = !hasSupabase;

  await Promise.all([
    hasPg
      ? (async () => {
          try {
            const rows = await withTransientPgRecovery(() =>
              pgDb
                .select({
                  id: cloudCheckpoints.id,
                  version: cloudCheckpoints.version,
                  checksum: cloudCheckpoints.checksum,
                  encoding: cloudCheckpoints.encoding,
                  schoolCount: cloudCheckpoints.schoolCount,
                  nonDefaultSchoolCount: cloudCheckpoints.nonDefaultSchoolCount,
                  userCount: cloudCheckpoints.userCount,
                  nonTestUserCount: cloudCheckpoints.nonTestUserCount,
                  studentCount: cloudCheckpoints.studentCount,
                  requestCount: cloudCheckpoints.requestCount,
                  superAdminCustomized: cloudCheckpoints.superAdminCustomized,
                  superAdminConfigUpdatedAt: cloudCheckpoints.superAdminConfigUpdatedAt,
                  hasRealData: cloudCheckpoints.hasRealData,
                  buildId: cloudCheckpoints.buildId,
                  updatedAt: cloudCheckpoints.updatedAt,
                })
                .from(cloudCheckpoints)
                .where(eq(cloudCheckpoints.id, 'master'))
                .limit(1)
            );
            pgMeta = rows[0] || null;
            pgReadOk = true;
          } catch (error) {
            pgError = error;
            console.warn('Failed to read Cloud SQL checkpoint metadata:', error instanceof Error ? error.message : String(error));
          }
        })()
      : Promise.resolve(),
    hasSupabase
      ? (async () => {
          try {
            supaMeta = await getSupabaseCheckpointMeta();
            supaReadOk = true;
          } catch (error) {
            supaError = error;
            const detail = error instanceof Error
              ? `${error.message}${error.cause ? ` (cause: ${String((error.cause as any)?.message || error.cause)})` : ''}`
              : String(error);
            console.warn('Failed to read Supabase checkpoint metadata:', detail);
          }
        })()
      : Promise.resolve(),
  ]);

  const { winner, source } = pickAuthoritativeCheckpointMeta(pgMeta, supaMeta);
  if (winner) {
    return { winner, source, pgMeta, supaMeta, pgReadOk, supaReadOk };
  }

  if ((hasPg && pgError) && (!hasSupabase || supaError)) {
    throw new Error('Remote checkpoint metadata query failed.', { cause: pgError || supaError });
  }
  if (!hasPg && hasSupabase && supaError) {
    throw new Error('Supabase checkpoint metadata query failed.', { cause: supaError });
  }
  return { winner: null, source: null, pgMeta, supaMeta, pgReadOk, supaReadOk };
}

export async function getMasterCheckpointMeta(): Promise<CloudCheckpointMeta | null> {
  const res = await getMasterCheckpointMetaDetailed();
  return res.winner;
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

export async function getOrInitCloudJwtSecretDetailed(
  fallbackSecret: string,
  preferredEnvSecret?: string,
  extraCandidateSecrets: string[] = []
): Promise<{ secret: string; historySecrets: string[]; syncedWithDb: boolean }> {
  const cleanEnv = preferredEnvSecret && preferredEnvSecret.trim().length >= 32 && preferredEnvSecret.trim() !== 'fallback_secret_for_dev_only'
    ? preferredEnvSecret.trim()
    : '';
  const cleanFallback = fallbackSecret && fallbackSecret.trim().length >= 32 && fallbackSecret.trim() !== 'fallback_secret_for_dev_only'
    ? fallbackSecret.trim()
    : '';
  const cleanExtras = Array.from(
    new Set(
      (extraCandidateSecrets || [])
        .map((s) => (typeof s === 'string' ? s.trim() : ''))
        .filter((s) => s.length >= 32 && s !== 'fallback_secret_for_dev_only')
    )
  );

  if (!isCloudSqlConfigured() && !isSupabaseConfigured()) {
    const localHistory = Array.from(
      new Set([cleanFallback, ...cleanExtras].filter((s) => s && s !== (cleanEnv || cleanFallback)))
    ).slice(-8);
    return {
      secret: cleanEnv || cleanFallback || fallbackSecret,
      historySecrets: localHistory,
      syncedWithDb: false,
    };
  }
  if (!isCloudSqlConfigured() && isSupabaseConfigured()) {
    return getOrInitSupabaseJwtSecretDetailed(fallbackSecret, preferredEnvSecret, extraCandidateSecrets);
  }
  try {
    return await withTransientPgRecovery(async () => {
      const rows = await pgDb
        .select({ key: superAdminSettings.key, value: superAdminSettings.value })
        .from(superAdminSettings)
        .where(inArray(superAdminSettings.key, ['system_jwt_secret', 'system_jwt_secret_history']));

      const rowMap = new Map<string, string>();
      for (const r of rows) {
        rowMap.set(r.key, r.value);
      }

      const existingVal = rowMap.get('system_jwt_secret')?.trim() || '';
      const existingHistory = parseJwtSecretHistory(rowMap.get('system_jwt_secret_history'));
      const historySet = new Set<string>(existingHistory);

      let canonicalSecret = existingVal.length >= 32 ? existingVal : '';

      if (!canonicalSecret) {
        const seedSecret = cleanEnv || cleanFallback;
        if (seedSecret) {
          await pgDb
            .insert(superAdminSettings)
            .values({
              key: 'system_jwt_secret',
              value: seedSecret,
              updatedAt: new Date(),
            })
            .onConflictDoNothing({ target: superAdminSettings.key });

          const afterInsert = await pgDb
            .select({ value: superAdminSettings.value })
            .from(superAdminSettings)
            .where(eq(superAdminSettings.key, 'system_jwt_secret'))
            .limit(1);

          const finalVal = afterInsert[0]?.value?.trim() || '';
          if (finalVal.length >= 32) {
            canonicalSecret = finalVal;
          }
        }
      }

      // Preserve any distinct env/signing secrets in rolling history so cross-instance/cold-start tokens always verify
      let historyChanged = false;
      const candidatesToPreserve = [cleanEnv, ...cleanExtras].filter(
        (s) => s.length >= 32 && s !== 'fallback_secret_for_dev_only' && s !== canonicalSecret
      );
      if (cleanEnv && canonicalSecret && cleanEnv !== canonicalSecret && !historySet.has(canonicalSecret)) {
        historySet.add(canonicalSecret);
        historyChanged = true;
      }
      for (const candidate of candidatesToPreserve) {
        if (!historySet.has(candidate)) {
          historySet.add(candidate);
          historyChanged = true;
        }
      }

      const mergedHistory = Array.from(historySet).slice(-8);
      if (historyChanged && mergedHistory.length > 0) {
        await pgDb
          .insert(superAdminSettings)
          .values({
            key: 'system_jwt_secret_history',
            value: JSON.stringify(mergedHistory),
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: superAdminSettings.key,
            set: {
              value: JSON.stringify(mergedHistory),
              updatedAt: new Date(),
            },
          });
      }

      if (canonicalSecret.length >= 32) {
        if (isSupabaseConfigured()) {
          void getOrInitSupabaseJwtSecretDetailed(canonicalSecret, canonicalSecret, [...mergedHistory, ...cleanExtras]).catch(() => {});
        }
        return {
          secret: canonicalSecret,
          historySecrets: mergedHistory,
          syncedWithDb: true,
        };
      }

      return {
        secret: cleanEnv || cleanFallback || fallbackSecret,
        historySecrets: mergedHistory,
        syncedWithDb: false,
      };
    }, 4);
  } catch (error) {
    console.warn('[Cloud SQL] JWT secret sync notice:', (error as any)?.message || String(error));
  }
  if (isSupabaseConfigured()) {
    const supaRes = await getOrInitSupabaseJwtSecretDetailed(fallbackSecret, preferredEnvSecret, extraCandidateSecrets).catch(() => null);
    if (supaRes?.syncedWithDb) return supaRes;
  }
  return {
    secret: cleanEnv || cleanFallback || fallbackSecret,
    historySecrets: cleanExtras,
    syncedWithDb: false,
  };
}

export async function appendJwtSecretHistoryToCloudSql(secrets: string[]): Promise<boolean> {
  const hasPg = isCloudSqlConfigured();
  const hasSupabase = isSupabaseConfigured();
  if (!hasPg && !hasSupabase) return false;
  const candidates = Array.from(
    new Set(
      (secrets || [])
        .map((s) => (typeof s === 'string' ? s.trim() : ''))
        .filter((s) => s.length >= 32 && s !== 'fallback_secret_for_dev_only')
    )
  );
  if (candidates.length === 0) return true;
  let pgOk = false;
  if (hasPg) {
    try {
      pgOk = await withTransientPgRecovery(async () => {
        const rows = await pgDb
          .select({ key: superAdminSettings.key, value: superAdminSettings.value })
          .from(superAdminSettings)
          .where(inArray(superAdminSettings.key, ['system_jwt_secret', 'system_jwt_secret_history']));

        const rowMap = new Map<string, string>();
        for (const r of rows) {
          rowMap.set(r.key, r.value);
        }

        const canonical = rowMap.get('system_jwt_secret')?.trim() || '';
        const historySet = new Set<string>(parseJwtSecretHistory(rowMap.get('system_jwt_secret_history')));
        let changed = false;
        for (const s of candidates) {
          if (s !== canonical && !historySet.has(s)) {
            historySet.add(s);
            changed = true;
          }
        }
        if (!changed) return true;

        const mergedHistory = Array.from(historySet).slice(-8);
        await pgDb
          .insert(superAdminSettings)
          .values({
            key: 'system_jwt_secret_history',
            value: JSON.stringify(mergedHistory),
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: superAdminSettings.key,
            set: {
              value: JSON.stringify(mergedHistory),
              updatedAt: new Date(),
            },
          });
        return true;
      }, 3);
    } catch (error) {
      console.warn('[Cloud SQL] JWT secret history append notice:', (error as any)?.message || String(error));
    }
  }
  const supaOk = hasSupabase ? await appendJwtSecretHistoryToSupabase(candidates).catch(() => false) : false;
  return pgOk || supaOk;
}

export async function getOrInitCloudJwtSecret(fallbackSecret: string): Promise<string> {
  const res = await getOrInitCloudJwtSecretDetailed(fallbackSecret);
  return res.secret;
}

export async function loadMasterCheckpoint(): Promise<(CloudCheckpointMeta & { sqlDump: string }) | null> {
  const hasPg = isCloudSqlConfigured();
  const hasSupabase = isSupabaseConfigured();
  if (!hasPg && !hasSupabase) return null;

  let pgCp: (CloudCheckpointMeta & { sqlDump: string }) | null = null;
  let supaCp: (CloudCheckpointMeta & { sqlDump: string }) | null = null;
  let pgErr: unknown = null;

  await Promise.all([
    hasPg
      ? (async () => {
          try {
            const rows = await withTransientPgRecovery(() =>
              pgDb
                .select()
                .from(cloudCheckpoints)
                .where(eq(cloudCheckpoints.id, 'master'))
                .limit(1)
            );

            const row = rows[0];
            if (row?.payload) {
              const sqlDump =
                row.encoding === 'gzip-base64'
                  ? zlib.gunzipSync(Buffer.from(row.payload, 'base64')).toString('utf8')
                  : row.payload;

              if (!row.checksum || crypto.createHash('sha256').update(sqlDump, 'utf8').digest('hex') === row.checksum) {
                pgCp = {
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
              } else {
                console.warn('[Cloud SQL] Checksum mismatch on master checkpoint.');
              }
            }
          } catch (error) {
            pgErr = error;
            console.warn('Failed to load Cloud SQL master checkpoint:', error instanceof Error ? error.message : String(error));
          }
        })()
      : Promise.resolve(),
    hasSupabase
      ? (async () => {
          supaCp = await loadMasterCheckpointFromSupabase().catch(() => null);
        })()
      : Promise.resolve(),
  ]);

  const { winner } = pickAuthoritativeCheckpointMeta(pgCp, supaCp);
  if (winner) return winner;

  if (pgErr) {
    throw new Error('Cloud SQL checkpoint load failed.', { cause: pgErr });
  }
  return null;
}

export async function loadNormalizedRelationalState(): Promise<{
  settingsRows: Array<{ key: string; value: string }>;
  planRows: Array<Record<string, any>>;
  schoolRows: Array<Record<string, any>>;
  requestRows: Array<Record<string, any>>;
  archiveRows: Array<Record<string, any>>;
} | null> {
  const hasPg = isCloudSqlConfigured();
  const hasSupabase = isSupabaseConfigured();
  if (!hasPg && !hasSupabase) return null;

  type NormState = {
    settingsRows: Array<{ key: string; value: string }>;
    planRows: Array<Record<string, any>>;
    schoolRows: Array<Record<string, any>>;
    requestRows: Array<Record<string, any>>;
    archiveRows: Array<Record<string, any>>;
  };

  let pgNorm: NormState | null = null;
  let supaNorm: NormState | null = null;
  let pgErr: unknown = null;

  await Promise.all([
    hasPg
      ? (async () => {
          try {
            const [settingsList, plansList, schoolsList, requestsList, archivesList] = await withTransientPgRecovery(() =>
              Promise.all([
                pgDb.select().from(superAdminSettings),
                pgDb.select().from(subscriptionPlans),
                pgDb.select().from(schools),
                pgDb.select().from(schoolRequests),
                pgDb.select().from(deletedSchoolArchives),
              ])
            );

            const parsePayload = (raw: string | null | undefined): Record<string, any> | null => {
              if (!raw) return null;
              try {
                return JSON.parse(raw);
              } catch {
                return null;
              }
            };

            pgNorm = {
              settingsRows: settingsList.map((s) => ({ key: s.key, value: s.value })),
              planRows: plansList
                .map((p) => parsePayload(p.payloadJson))
                .filter((x): x is Record<string, any> => Boolean(x)),
              schoolRows: schoolsList
                .map((s) => parsePayload(s.payloadJson))
                .filter((x): x is Record<string, any> => Boolean(x)),
              requestRows: requestsList
                .map((r) => parsePayload(r.payloadJson))
                .filter((x): x is Record<string, any> => Boolean(x)),
              archiveRows: archivesList
                .map((a) => parsePayload(a.snapshotJson))
                .filter((x): x is Record<string, any> => Boolean(x)),
            };
          } catch (error) {
            pgErr = error;
            console.warn('Failed to read relational Cloud SQL state:', error instanceof Error ? error.message : String(error));
          }
        })()
      : Promise.resolve(),
    hasSupabase
      ? (async () => {
          supaNorm = await loadNormalizedStateFromSupabase().catch(() => null);
        })()
      : Promise.resolve(),
  ]);

  const scoreNorm = (n: NormState | null): number => {
    if (!n) return -1;
    const isCustomized = n.settingsRows.some(
      (s) => s.key === 'super_admin_config_customized' && String(s.value).toLowerCase() === 'true'
    );
    return (
      (isCustomized ? 500 : 0) +
      n.schoolRows.length * 100 +
      n.requestRows.length * 25 +
      n.planRows.length * 10 +
      n.settingsRows.length +
      n.archiveRows.length * 10
    );
  };

  if (pgNorm && supaNorm) {
    return scoreNorm(supaNorm) > scoreNorm(pgNorm) ? supaNorm : pgNorm;
  }
  if (pgNorm) return pgNorm;
  if (supaNorm) return supaNorm;

  if (pgErr) {
    throw new Error('Cloud SQL relational read failed.', { cause: pgErr });
  }
  return null;
}

export async function saveMasterCheckpointToCloudSql(
  input: SaveMasterCheckpointInput
): Promise<{ saved: boolean; version: number; skippedReason?: string; supabaseSynced?: boolean }> {
  const hasPg = isCloudSqlConfigured();
  const hasSupabase = isSupabaseConfigured();
  if (!hasPg && !hasSupabase) {
    return { saved: false, version: 0, skippedReason: 'not_configured' };
  }
  if (!hasPg && hasSupabase) {
    const supaOnly = await syncCheckpointToSupabase(input);
    return { ...supaOnly, supabaseSynced: supaOnly.saved };
  }

  try {
    let pgExistingMeta: CloudCheckpointMeta | null = null;
    let supaExistingMeta: CloudCheckpointMeta | null = null;
    let pgMetaReadOk = false;
    let supaMetaReadOk = !hasSupabase;
    await Promise.all([
      (async () => {
        try {
          const rows = await withTransientPgRecovery(() =>
            pgDb
              .select({
                id: cloudCheckpoints.id,
                version: cloudCheckpoints.version,
                checksum: cloudCheckpoints.checksum,
                encoding: cloudCheckpoints.encoding,
                schoolCount: cloudCheckpoints.schoolCount,
                nonDefaultSchoolCount: cloudCheckpoints.nonDefaultSchoolCount,
                userCount: cloudCheckpoints.userCount,
                nonTestUserCount: cloudCheckpoints.nonTestUserCount,
                studentCount: cloudCheckpoints.studentCount,
                requestCount: cloudCheckpoints.requestCount,
                superAdminCustomized: cloudCheckpoints.superAdminCustomized,
                superAdminConfigUpdatedAt: cloudCheckpoints.superAdminConfigUpdatedAt,
                hasRealData: cloudCheckpoints.hasRealData,
                buildId: cloudCheckpoints.buildId,
                updatedAt: cloudCheckpoints.updatedAt,
              })
              .from(cloudCheckpoints)
              .where(eq(cloudCheckpoints.id, 'master'))
              .limit(1)
          );
          pgExistingMeta = rows[0] || null;
          pgMetaReadOk = true;
        } catch (err) {
          console.warn('[Cloud SQL] Failed to verify existing checkpoint metadata before write:', err instanceof Error ? err.message : String(err));
        }
      })(),
      hasSupabase
        ? (async () => {
            try {
              supaExistingMeta = await getSupabaseCheckpointMeta();
              supaMetaReadOk = true;
            } catch (err) {
              const detail = err instanceof Error
                ? `${err.message}${err.cause ? ` (cause: ${String((err.cause as any)?.message || err.cause)})` : ''}`
                : String(err);
              console.warn('[Supabase] Metadata pre-check warning before PG write:', detail);
            }
          })()
        : Promise.resolve(),
    ]);

    // Refuse overwriting remote checkpoint when all configured remote metadata checks failed transiently
    if (!pgMetaReadOk && (!hasSupabase || !supaMetaReadOk)) {
      return {
        saved: false,
        version: Number(input.minKnownVersion || 0),
        skippedReason: 'remote_meta_unreadable',
      };
    }

    const { winner: existingMeta } = pickAuthoritativeCheckpointMeta(pgExistingMeta, supaExistingMeta);
    const guardMetas = [pgExistingMeta, supaExistingMeta].filter((m): m is CloudCheckpointMeta => Boolean(m));
    const allowAccountShrink = Boolean(input.allowAccountShrink);
    const allowRequestShrink = Boolean(input.allowRequestShrink) || allowAccountShrink;
    const allowConfigShrink = Boolean(input.allowConfigShrink) || allowAccountShrink;

    if (guardMetas.length > 0) {
      for (const meta of guardMetas) {
        if (meta.superAdminCustomized && !input.superAdminCustomized && !allowConfigShrink) {
          return {
            saved: false,
            version: existingMeta?.version || meta.version,
            skippedReason: 'anti_super_admin_reset_protection',
          };
        }

        if (!allowAccountShrink) {
          const wouldShrinkAccountsOrSchools =
            (!input.stats.hasRealData && meta.hasRealData) ||
            meta.nonDefaultSchoolCount > input.stats.nonDefaultSchoolCount ||
            meta.schoolCount > input.stats.schoolCount ||
            meta.nonTestUserCount > input.stats.nonTestUserCount ||
            meta.userCount > input.stats.userCount ||
            (!allowRequestShrink && meta.requestCount > input.stats.requestCount);

          if (wouldShrinkAccountsOrSchools) {
            return {
              saved: false,
              version: existingMeta?.version || meta.version,
              skippedReason: 'anti_account_shrink_protection',
            };
          }
        }

        if (!input.allowShrink && meta.studentCount > input.stats.studentCount) {
          return {
            saved: false,
            version: existingMeta?.version || meta.version,
            skippedReason: 'anti_shrink_protection',
          };
        }
      }
    }

    const checksum = crypto.createHash('sha256').update(input.sqlDump, 'utf8').digest('hex');
    const compressedPayload = (await gzipAsync(Buffer.from(input.sqlDump, 'utf8'))).toString('base64');
    const maxVersion = Math.max(
      pgExistingMeta?.version || 0,
      supaExistingMeta?.version || 0,
      Number(input.minKnownVersion || 0)
    );
    const nextVersion = maxVersion > 0 ? maxVersion + 1 : 1;
    const now = new Date();

    const statsShrank = Boolean(
      existingMeta &&
        (existingMeta.nonDefaultSchoolCount > input.stats.nonDefaultSchoolCount ||
          existingMeta.schoolCount > input.stats.schoolCount ||
          existingMeta.nonTestUserCount > input.stats.nonTestUserCount ||
          existingMeta.userCount > input.stats.userCount ||
          existingMeta.requestCount > input.stats.requestCount ||
          existingMeta.studentCount > input.stats.studentCount)
    );

    await withTransientPgRecovery(() => pgDb.transaction(async (tx) => {
      // Preserve a rolling previous checkpoint whenever data shrinks or during explicit replacement
      if (pgExistingMeta && (input.allowShrink || allowAccountShrink || statsShrank)) {
        const prevRows = await tx
          .select()
          .from(cloudCheckpoints)
          .where(eq(cloudCheckpoints.id, 'master'))
          .limit(1);
        if (prevRows[0]) {
          await tx
            .insert(cloudCheckpoints)
            .values({
              ...prevRows[0],
              id: 'previous',
              updatedAt: now,
            })
            .onConflictDoUpdate({
              target: cloudCheckpoints.id,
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
        .insert(cloudCheckpoints)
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
          target: cloudCheckpoints.id,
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

      if (input.normalized) {
        // Batch sync Super Admin settings key-value table (never delete keys during normal saves)
        if (input.normalized.settingsRows.length > 0) {
          const settingsMap = new Map<string, { key: string; value: string; updatedAt: Date }>();
          for (const s of input.normalized.settingsRows) {
            if (!s?.key) continue;
            const k = String(s.key);
            if (k === 'system_jwt_secret' || k === 'system_jwt_secret_history') continue;
            settingsMap.set(k, {
              key: k,
              value: String(s.value ?? ''),
              updatedAt: now,
            });
          }
          const settingsValues = Array.from(settingsMap.values());
          if (settingsValues.length > 0) {
            if (allowConfigShrink) {
              const keepKeys = Array.from(
                new Set([...settingsMap.keys(), 'system_jwt_secret', 'system_jwt_secret_history', 'anti_reset_protection_enabled', 'anti_reset_protection_activated_at'])
              );
              await tx.delete(superAdminSettings).where(notInArray(superAdminSettings.key, keepKeys));
            }
            await tx
              .insert(superAdminSettings)
              .values(settingsValues)
              .onConflictDoUpdate({
                target: superAdminSettings.key,
                set: {
                  value: sql`excluded.value`,
                  updatedAt: sql`excluded.updated_at`,
                },
              });
          }
        }

        // Batch sync subscription plans
        if (input.normalized.planRows.length > 0 || allowConfigShrink) {
          await tx.delete(subscriptionPlans);
          const planMap = new Map<number, any>();
          for (const p of input.normalized.planRows) {
            if (p.id == null || !p.name) continue;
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
          const planValues = Array.from(planMap.values());
          if (planValues.length > 0) {
            await tx.insert(subscriptionPlans).values(planValues);
          }
        }

        // Batch sync schools registry (never clear table unless rows exist or explicit school shrink allowed)
        if (input.normalized.schoolRows.length > 0 || allowAccountShrink) {
          const schoolMap = new Map<number, any>();
          for (const sc of input.normalized.schoolRows) {
            if (sc.id == null || !sc.nom) continue;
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
          const schoolValues = Array.from(schoolMap.values());
          if (schoolValues.length > 0 || allowAccountShrink) {
            await tx.delete(schools);
            if (schoolValues.length > 0) {
              await tx.insert(schools).values(schoolValues);
            }
          }
        }

        // Batch sync school creation requests
        if (input.normalized.requestRows.length > 0 || allowRequestShrink) {
          await tx.delete(schoolRequests);
          const reqMap = new Map<number, any>();
          for (const r of input.normalized.requestRows) {
            if (r.id == null || !r.reference) continue;
            const rid = Number(r.id);
            reqMap.set(rid, {
              id: rid,
              reference: String(r.reference),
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
          const reqValues = Array.from(reqMap.values());
          if (reqValues.length > 0) {
            await tx.insert(schoolRequests).values(reqValues);
          }
        }

        // Batch sync deleted school archives (append/upsert, never purge)
        if (input.normalized.archiveRows.length > 0) {
          const archMap = new Map<number, any>();
          for (const arch of input.normalized.archiveRows) {
            if (arch.id == null) continue;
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
          const archValues = Array.from(archMap.values());
          if (archValues.length > 0) {
            await tx
              .insert(deletedSchoolArchives)
              .values(archValues)
              .onConflictDoUpdate({
                target: deletedSchoolArchives.id,
                set: {
                  snapshotJson: sql`excluded.snapshot_json`,
                },
              });
          }
        }

        // Batch reconcile user directory into PostgreSQL users table (never wipe with empty array)
        if (input.normalized.userRows.length > 0) {
          const seenUids = new Set<string>();
          const userValues: any[] = [];
          for (const u of input.normalized.userRows) {
            if (!u.email) continue;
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
          if (userValues.length > 0) {
            await tx.delete(users);
            await tx.insert(users).values(userValues);
          }
        }

        // Batch sync subscription licenses
        if (input.normalized.licenseRows && (input.normalized.licenseRows.length > 0 || input.allowShrink)) {
          await tx.delete(subscriptionLicenses);
          const licMap = new Map<number, any>();
          const seenKeys = new Set<string>();
          for (const lic of input.normalized.licenseRows) {
            const key = String(lic?.license_key || lic?.key || '').trim();
            if (lic?.id == null || !key || seenKeys.has(key)) continue;
            seenKeys.add(key);
            const lid = Number(lic.id);
            licMap.set(lid, {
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
          const licValues = Array.from(licMap.values());
          if (licValues.length > 0) {
            await tx.insert(subscriptionLicenses).values(licValues);
          }
        }

        // Batch sync subscription payment transactions
        if (input.normalized.transactionRows && (input.normalized.transactionRows.length > 0 || input.allowShrink)) {
          await tx.delete(subscriptionTransactions);
          const txMap = new Map<number, any>();
          const seenRefs = new Set<string>();
          for (const tr of input.normalized.transactionRows) {
            const ref = String(tr?.reference || tr?.transaction_id || (tr?.id != null ? `TX-${tr.id}` : '')).trim();
            if (tr?.id == null || !ref || seenRefs.has(ref)) continue;
            seenRefs.add(ref);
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
          const txValues = Array.from(txMap.values());
          if (txValues.length > 0) {
            await tx.insert(subscriptionTransactions).values(txValues);
          }
        }

        // Batch sync Super Admin notifications
        if (input.normalized.notificationRows && (input.normalized.notificationRows.length > 0 || input.allowShrink)) {
          await tx.delete(superAdminNotifications);
          const notifMap = new Map<number, any>();
          for (const n of input.normalized.notificationRows) {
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
          const notifValues = Array.from(notifMap.values());
          if (notifValues.length > 0) {
            await tx.insert(superAdminNotifications).values(notifValues);
          }
        }

        // Batch sync SaaS audit logs (append/upsert without purging history)
        if (input.normalized.auditRows && input.normalized.auditRows.length > 0) {
          const auditMap = new Map<number, any>();
          for (const log of input.normalized.auditRows) {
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
          const auditValues = Array.from(auditMap.values());
          if (auditValues.length > 0) {
            await tx
              .insert(saasAuditLogs)
              .values(auditValues)
              .onConflictDoNothing({ target: saasAuditLogs.id });
          }
        }
      }
    }));

    let supabaseSynced = false;
    if (hasSupabase) {
      const supaSync = await syncCheckpointToSupabase(input, {
        precomputedChecksum: checksum,
        precomputedPayload: compressedPayload,
        targetVersion: nextVersion,
        ...(supaMetaReadOk ? { knownExistingMeta: supaExistingMeta } : {}),
      }).catch((err) => {
        console.warn('[Supabase] Post-PG sync warning:', err instanceof Error ? err.message : String(err));
        return { saved: false };
      });
      supabaseSynced = Boolean(supaSync?.saved);
    }

    return { saved: true, version: nextVersion, supabaseSynced };
  } catch (error) {
    console.warn('Failed to persist checkpoint to Cloud SQL:', error instanceof Error ? error.message : String(error));
    if (hasSupabase) {
      const fallbackVersion = Number(input.minKnownVersion || 0) > 0 ? Number(input.minKnownVersion) + 1 : 1;
      const supaFallback = await syncCheckpointToSupabase(input, {
        targetVersion: fallbackVersion,
      }).catch(() => ({ saved: false, version: 0 }));
      if (supaFallback.saved) {
        return { saved: true, version: supaFallback.version, supabaseSynced: true };
      }
    }
    throw new Error('Cloud SQL persistence write failed.', { cause: error });
  }
}

export async function saveSchoolBackupToCloudSql(params: {
  schoolId: number;
  label: string;
  backupType: string;
  format: string;
  checksumSha256: string;
  sizeBytes: number;
  payload: string;
}): Promise<number | null> {
  const hasPg = isCloudSqlConfigured();
  const hasSupabase = isSupabaseConfigured();
  if (!hasPg && !hasSupabase) return null;

  let pgId: number | null = null;
  if (hasPg) {
    try {
      const inserted = await withTransientPgRecovery(() =>
        pgDb
          .insert(cloudBackupSnapshots)
          .values({
            schoolId: params.schoolId,
            label: params.label,
            backupType: params.backupType,
            format: params.format,
            checksumSha256: params.checksumSha256,
            sizeBytes: params.sizeBytes,
            payload: params.payload,
          })
          .returning({ id: cloudBackupSnapshots.id })
      );
      pgId = inserted[0]?.id ?? null;
    } catch (error) {
      console.warn('Failed to save school backup snapshot to Cloud SQL:', error instanceof Error ? error.message : String(error));
      if (!hasSupabase) {
        throw new Error('Cloud SQL snapshot save failed.', { cause: error });
      }
    }
  }

  let supaId: number | null = null;
  if (hasSupabase) {
    supaId = await saveSchoolBackupToSupabase(params).catch(() => null);
  }

  return pgId ?? supaId;
}

export async function loadSchoolBackupFromCloudSql(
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
  const hasPg = isCloudSqlConfigured();
  const hasSupabase = isSupabaseConfigured();
  if (!hasPg && !hasSupabase) return null;

  if (hasPg) {
    try {
      const pgSnap = await withTransientPgRecovery(async () => {
        if (checksumSha256) {
          const exact = await pgDb
            .select()
            .from(cloudBackupSnapshots)
            .where(
              and(
                eq(cloudBackupSnapshots.schoolId, schoolId),
                eq(cloudBackupSnapshots.checksumSha256, checksumSha256)
              )
            )
            .orderBy(desc(cloudBackupSnapshots.createdAt))
            .limit(1);
          if (exact[0]?.payload) {
            return exact[0];
          }
        }

        const latest = await pgDb
          .select()
          .from(cloudBackupSnapshots)
          .where(eq(cloudBackupSnapshots.schoolId, schoolId))
          .orderBy(desc(cloudBackupSnapshots.createdAt))
          .limit(1);

        return latest[0] || null;
      });
      if (pgSnap) return pgSnap;
    } catch (error) {
      console.warn('Failed to load school backup snapshot from Cloud SQL:', error instanceof Error ? error.message : String(error));
    }
  }

  if (hasSupabase) {
    return loadSchoolBackupFromSupabase(schoolId, checksumSha256).catch(() => null);
  }
  return null;
}

export async function listSchoolBackupsFromCloudSql(schoolId: number, limitCount = 20) {
  const hasPg = isCloudSqlConfigured();
  const hasSupabase = isSupabaseConfigured();
  if (!hasPg && !hasSupabase) return [];

  if (hasPg) {
    try {
      const pgList = await withTransientPgRecovery(() =>
        pgDb
          .select({
            id: cloudBackupSnapshots.id,
            schoolId: cloudBackupSnapshots.schoolId,
            label: cloudBackupSnapshots.label,
            backupType: cloudBackupSnapshots.backupType,
            format: cloudBackupSnapshots.format,
            checksumSha256: cloudBackupSnapshots.checksumSha256,
            sizeBytes: cloudBackupSnapshots.sizeBytes,
            createdAt: cloudBackupSnapshots.createdAt,
          })
          .from(cloudBackupSnapshots)
          .where(eq(cloudBackupSnapshots.schoolId, schoolId))
          .orderBy(desc(cloudBackupSnapshots.createdAt))
          .limit(limitCount)
      );
      if (pgList.length > 0 || !hasSupabase) return pgList;
    } catch (error) {
      console.warn('Failed to list school backups from Cloud SQL:', error instanceof Error ? error.message : String(error));
    }
  }

  if (hasSupabase) {
    return listSchoolBackupsFromSupabase(schoolId, limitCount).catch(() => []);
  }
  return [];
}

export async function upsertSuperAdminSettingsToCloudSql(
  rows: Array<{ key: string; value: string }>
): Promise<boolean> {
  const hasPg = isCloudSqlConfigured();
  const hasSupabase = isSupabaseConfigured();
  if (!hasPg && !hasSupabase) return false;

  let pgOk = false;
  if (hasPg) {
    try {
      const now = new Date();
      const dedup = new Map<string, { key: string; value: string; updatedAt: Date }>();
      for (const r of rows) {
        if (!r?.key) continue;
        const k = String(r.key);
        dedup.set(k, {
          key: k,
          value: String(r.value ?? ''),
          updatedAt: now,
        });
      }
      const values = Array.from(dedup.values());
      if (values.length === 0) return true;

      await withTransientPgRecovery(() =>
        pgDb
          .insert(superAdminSettings)
          .values(values)
          .onConflictDoUpdate({
            target: superAdminSettings.key,
            set: {
              value: sql`excluded.value`,
              updatedAt: sql`excluded.updated_at`,
            },
          })
      );
      pgOk = true;
    } catch (error) {
      console.warn('[Cloud SQL] Fast super_admin_settings upsert warning:', (error as any)?.message || String(error));
    }
  }

  const supaOk = hasSupabase ? await upsertSuperAdminSettingsToSupabase(rows).catch(() => false) : false;
  return pgOk || supaOk;
}

export async function deleteSuperAdminSettingsFromCloudSql(keys: string[]): Promise<boolean> {
  const hasPg = isCloudSqlConfigured();
  const hasSupabase = isSupabaseConfigured();
  if (!hasPg && !hasSupabase) return false;
  const cleanKeys = Array.from(new Set((keys || []).map((k) => String(k || '').trim()).filter(Boolean)));
  if (cleanKeys.length === 0) return true;

  let pgOk = false;
  if (hasPg) {
    try {
      await withTransientPgRecovery(() =>
        pgDb.delete(superAdminSettings).where(inArray(superAdminSettings.key, cleanKeys))
      );
      pgOk = true;
    } catch (error) {
      console.warn('[Cloud SQL] Fast super_admin_settings delete warning:', (error as any)?.message || String(error));
    }
  }

  const supaOk = hasSupabase ? await deleteSuperAdminSettingsFromSupabase(cleanKeys).catch(() => false) : false;
  return pgOk || supaOk;
}


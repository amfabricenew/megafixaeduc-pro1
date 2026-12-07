import zlib from 'zlib';
import crypto from 'crypto';
import { and, desc, eq, inArray, notInArray, sql } from 'drizzle-orm';
import { pgDb, isCloudSqlConfigured, withTransientPgRecovery } from './index.ts';
import {
  cloudCheckpoints,
  cloudBackupSnapshots,
  deletedSchoolArchives,
  schoolRequests,
  schools,
  subscriptionPlans,
  superAdminSettings,
  users,
} from './schema.ts';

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
  normalized?: {
    settingsRows: Array<{ key: string; value: string }>;
    planRows: Array<Record<string, any>>;
    schoolRows: Array<Record<string, any>>;
    requestRows: Array<Record<string, any>>;
    userRows: Array<Record<string, any>>;
    archiveRows: Array<Record<string, any>>;
  };
}

export async function getMasterCheckpointMeta(): Promise<CloudCheckpointMeta | null> {
  if (!isCloudSqlConfigured()) return null;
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

    return rows[0] || null;
  } catch (error) {
    console.warn('Failed to read Cloud SQL checkpoint metadata:', error instanceof Error ? error.message : String(error));
    throw new Error('Cloud SQL metadata query failed.', { cause: error });
  }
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
        if (out.length >= 6) break;
      }
    }
    return out;
  } catch {
    return [];
  }
}

export async function getOrInitCloudJwtSecretDetailed(
  fallbackSecret: string,
  preferredEnvSecret?: string
): Promise<{ secret: string; historySecrets: string[]; syncedWithDb: boolean }> {
  const cleanEnv = preferredEnvSecret && preferredEnvSecret.trim().length >= 32 && preferredEnvSecret.trim() !== 'fallback_secret_for_dev_only'
    ? preferredEnvSecret.trim()
    : '';
  const cleanFallback = fallbackSecret && fallbackSecret.trim().length >= 32 && fallbackSecret.trim() !== 'fallback_secret_for_dev_only'
    ? fallbackSecret.trim()
    : '';

  if (!isCloudSqlConfigured()) {
    return {
      secret: cleanEnv || cleanFallback || fallbackSecret,
      historySecrets: cleanEnv && cleanFallback && cleanEnv !== cleanFallback ? [cleanFallback] : [],
      syncedWithDb: false,
    };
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

      // Preserve prior DB secret in rolling history if an env secret differs (multi-env / rotation safety)
      let historyChanged = false;
      if (cleanEnv && canonicalSecret && cleanEnv !== canonicalSecret && !historySet.has(canonicalSecret)) {
        historySet.add(canonicalSecret);
        historyChanged = true;
      }

      const mergedHistory = Array.from(historySet).slice(-6);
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
    });
  } catch (error) {
    console.warn('[Cloud SQL] JWT secret sync notice:', (error as any)?.message || String(error));
  }
  return {
    secret: cleanEnv || cleanFallback || fallbackSecret,
    historySecrets: [],
    syncedWithDb: false,
  };
}

export async function getOrInitCloudJwtSecret(fallbackSecret: string): Promise<string> {
  const res = await getOrInitCloudJwtSecretDetailed(fallbackSecret);
  return res.secret;
}

export async function loadMasterCheckpoint(): Promise<(CloudCheckpointMeta & { sqlDump: string }) | null> {
  if (!isCloudSqlConfigured()) return null;
  try {
    const rows = await withTransientPgRecovery(() =>
      pgDb
        .select()
        .from(cloudCheckpoints)
        .where(eq(cloudCheckpoints.id, 'master'))
        .limit(1)
    );

    const row = rows[0];
    if (!row || !row.payload) return null;

    let sqlDump = '';
    if (row.encoding === 'gzip-base64') {
      sqlDump = zlib.gunzipSync(Buffer.from(row.payload, 'base64')).toString('utf8');
    } else {
      sqlDump = row.payload;
    }

    if (row.checksum) {
      const actualChecksum = crypto.createHash('sha256').update(sqlDump, 'utf8').digest('hex');
      if (actualChecksum !== row.checksum) {
        console.warn('[Cloud SQL] Checksum mismatch on master checkpoint.');
        return null;
      }
    }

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
  } catch (error) {
    console.warn('Failed to load Cloud SQL master checkpoint:', error instanceof Error ? error.message : String(error));
    throw new Error('Cloud SQL checkpoint load failed.', { cause: error });
  }
}

export async function loadNormalizedRelationalState(): Promise<{
  settingsRows: Array<{ key: string; value: string }>;
  planRows: Array<Record<string, any>>;
  schoolRows: Array<Record<string, any>>;
  requestRows: Array<Record<string, any>>;
  archiveRows: Array<Record<string, any>>;
} | null> {
  if (!isCloudSqlConfigured()) return null;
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

    return {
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
    console.warn('Failed to read relational Cloud SQL state:', error instanceof Error ? error.message : String(error));
    throw new Error('Cloud SQL relational read failed.', { cause: error });
  }
}

export async function saveMasterCheckpointToCloudSql(
  input: SaveMasterCheckpointInput
): Promise<{ saved: boolean; version: number; skippedReason?: string }> {
  if (!isCloudSqlConfigured()) {
    return { saved: false, version: 0, skippedReason: 'not_configured' };
  }

  try {
    const existingMeta = await getMasterCheckpointMeta();
    if (existingMeta && !input.allowShrink) {
      const wouldShrink =
        (!input.stats.hasRealData && existingMeta.hasRealData) ||
        existingMeta.nonDefaultSchoolCount > input.stats.nonDefaultSchoolCount ||
        existingMeta.schoolCount > input.stats.schoolCount ||
        existingMeta.nonTestUserCount > input.stats.nonTestUserCount ||
        existingMeta.requestCount > input.stats.requestCount ||
        (existingMeta.studentCount > input.stats.studentCount && input.stats.studentCount === 0);

      if (wouldShrink) {
        return {
          saved: false,
          version: existingMeta.version,
          skippedReason: 'anti_shrink_protection',
        };
      }
    }

    const checksum = crypto.createHash('sha256').update(input.sqlDump, 'utf8').digest('hex');
    const compressedPayload = zlib.gzipSync(Buffer.from(input.sqlDump, 'utf8')).toString('base64');
    const nextVersion = existingMeta ? Number(existingMeta.version || 0) + 1 : 1;
    const now = new Date();

    const statsShrank = Boolean(
      existingMeta &&
        (existingMeta.nonDefaultSchoolCount > input.stats.nonDefaultSchoolCount ||
          existingMeta.schoolCount > input.stats.schoolCount ||
          existingMeta.nonTestUserCount > input.stats.nonTestUserCount ||
          existingMeta.requestCount > input.stats.requestCount ||
          existingMeta.studentCount > input.stats.studentCount)
    );

    await withTransientPgRecovery(() => pgDb.transaction(async (tx) => {
      // Preserve a rolling previous checkpoint whenever data shrinks or during explicit replacement
      if (existingMeta && (input.allowShrink || statsShrank)) {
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
        // Batch sync Super Admin settings key-value table (never overwrite authoritative JWT secret/history from checkpoints)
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
            if (input.allowShrink || input.superAdminCustomized) {
              const keepKeys = Array.from(
                new Set([...settingsMap.keys(), 'system_jwt_secret', 'system_jwt_secret_history'])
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
        if (input.normalized.planRows.length > 0 || input.allowShrink) {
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

        // Batch sync schools registry
        if (input.normalized.schoolRows.length > 0 || input.allowShrink) {
          await tx.delete(schools);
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
          if (schoolValues.length > 0) {
            await tx.insert(schools).values(schoolValues);
          }
        }

        // Batch sync school creation requests
        if (input.normalized.requestRows.length > 0 || input.allowShrink) {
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

        // Batch reconcile user directory into PostgreSQL users table
        if (input.normalized.userRows.length > 0 || input.allowShrink) {
          await tx.delete(users);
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
            await tx.insert(users).values(userValues);
          }
        }
      }
    }));

    return { saved: true, version: nextVersion };
  } catch (error) {
    console.warn('Failed to persist checkpoint to Cloud SQL:', error instanceof Error ? error.message : String(error));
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
  if (!isCloudSqlConfigured()) return null;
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

    return inserted[0]?.id ?? null;
  } catch (error) {
    console.warn('Failed to save school backup snapshot to Cloud SQL:', error instanceof Error ? error.message : String(error));
    throw new Error('Cloud SQL snapshot save failed.', { cause: error });
  }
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
  if (!isCloudSqlConfigured()) return null;
  try {
    return await withTransientPgRecovery(async () => {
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
  } catch (error) {
    console.warn('Failed to load school backup snapshot from Cloud SQL:', error instanceof Error ? error.message : String(error));
    return null;
  }
}

export async function listSchoolBackupsFromCloudSql(schoolId: number, limitCount = 20) {
  if (!isCloudSqlConfigured()) return [];
  try {
    return await withTransientPgRecovery(() =>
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
  } catch (error) {
    console.warn('Failed to list school backups from Cloud SQL:', error instanceof Error ? error.message : String(error));
    return [];
  }
}

export async function upsertSuperAdminSettingsToCloudSql(
  rows: Array<{ key: string; value: string }>
): Promise<boolean> {
  if (!isCloudSqlConfigured()) return false;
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
    return true;
  } catch (error) {
    console.warn('[Cloud SQL] Fast super_admin_settings upsert warning:', (error as any)?.message || String(error));
    return false;
  }
}

export async function deleteSuperAdminSettingsFromCloudSql(keys: string[]): Promise<boolean> {
  if (!isCloudSqlConfigured()) return false;
  const cleanKeys = Array.from(new Set((keys || []).map((k) => String(k || '').trim()).filter(Boolean)));
  if (cleanKeys.length === 0) return true;
  try {
    await withTransientPgRecovery(() =>
      pgDb.delete(superAdminSettings).where(inArray(superAdminSettings.key, cleanKeys))
    );
    return true;
  } catch (error) {
    console.warn('[Cloud SQL] Fast super_admin_settings delete warning:', (error as any)?.message || String(error));
    return false;
  }
}


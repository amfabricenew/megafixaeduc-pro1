// Firestore database service retired: PostgreSQL (Cloud SQL) is the single authoritative server database.
// Methods are retained as safe no-ops to preserve legacy call compatibility without making Firestore requests.

const BOOTSTRAPPED_SUPER_ADMIN_EMAILS = new Set([
  'ayedeguef@gmail.com',
  'amfabricenew@gmail.com',
]);

export function isBootstrappedSuperAdminEmail(email?: string | null): boolean {
  return Boolean(email && BOOTSTRAPPED_SUPER_ADMIN_EMAILS.has(email.trim().toLowerCase()));
}

export function sanitizeSchoolConfigPayload(_configData: Record<string, unknown>): string {
  return '{}';
}

export const firestoreDbService = {
  async verifyConnection(): Promise<boolean> {
    return false;
  },

  async canSyncSchoolSettingsWithFirestore(_schoolId: number): Promise<{
    canRead: boolean;
    canWrite: boolean;
  }> {
    return { canRead: false, canWrite: false };
  },

  async upsertUserProfile(
    _uid: string,
    _data: { email: string; role?: string; school_id?: number | null; nom?: string },
    _options?: { throwOnError?: boolean }
  ): Promise<boolean> {
    return false;
  },

  async saveSuperAdminSettingsMap(
    _settingsMap: Record<string, unknown>,
    _options?: { throwOnError?: boolean }
  ): Promise<boolean> {
    return false;
  },

  async saveSchoolConfigSnapshot(
    _schoolId: number,
    _snapshot: Record<string, unknown>,
    _options?: { throwOnError?: boolean }
  ): Promise<boolean> {
    return false;
  },

  async getSchoolConfigSnapshot<T = any>(
    _schoolId: number,
    _options?: { throwOnError?: boolean }
  ): Promise<{ data: T | null } | null> {
    return null;
  },

  async syncSchoolOperationalDomainToFirestore(
    _schoolId: number,
    _options?: { force?: boolean; throwOnError?: boolean }
  ): Promise<{ syncedSlices: number }> {
    return { syncedSlices: 0 };
  },

  async restoreSchoolOperationalDomainFromFirestore(
    _schoolId: number,
    _options?: { throwOnError?: boolean }
  ): Promise<{ restored: boolean }> {
    return { restored: false };
  },

  async syncNormalizedEntitiesFromVault(
    _vault: any,
    _options?: { throwOnError?: boolean }
  ): Promise<boolean> {
    return false;
  },
};

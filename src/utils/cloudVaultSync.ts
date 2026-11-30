// Firestore vault synchronization has been retired.
// PostgreSQL (Cloud SQL) is the single authoritative database on the backend.

export async function syncCloudVaultWithFirestore(_options: {
  allowShrink?: boolean;
  prioritizeRemote?: boolean;
  throwOnError?: boolean;
} = {}): Promise<{ reconciled: number; pushed: boolean } | null> {
  return { reconciled: 0, pushed: false };
}

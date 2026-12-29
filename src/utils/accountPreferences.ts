import { apiFetch } from './api';

export interface AccountPreferences {
  activeSpace: 'all' | 'primaire' | 'secondaire' | null;
  selectedYearId: number | null;
  language: 'fr' | 'en' | null;
}

let inFlightFetch: Promise<AccountPreferences | null> | null = null;
let lastFetchedAt = 0;
let lastCachedPrefs: AccountPreferences | null = null;

function hasAuthToken(): boolean {
  try {
    const token = typeof window !== 'undefined' ? window.localStorage?.getItem('token') : null;
    return Boolean(token && token !== 'null' && token !== 'undefined' && token.includes('.'));
  } catch {
    return false;
  }
}

export function clearCachedAccountPreferences(): void {
  lastFetchedAt = 0;
  lastCachedPrefs = null;
  inFlightFetch = null;
}

export async function fetchAccountPreferences(force = false): Promise<AccountPreferences | null> {
  if (!hasAuthToken()) return null;
  const now = Date.now();
  if (!force && lastCachedPrefs && now - lastFetchedAt < 4000) {
    return lastCachedPrefs;
  }
  if (!force && inFlightFetch) {
    return inFlightFetch;
  }

  inFlightFetch = (async () => {
    try {
      const res = await apiFetch('/api/account/preferences', { cache: 'no-store' });
      if (!res.ok) return null;
      const data = await res.json();
      const prefs: AccountPreferences = {
        activeSpace:
          data?.activeSpace === 'all' || data?.activeSpace === 'primaire' || data?.activeSpace === 'secondaire'
            ? data.activeSpace
            : null,
        selectedYearId:
          typeof data?.selectedYearId === 'number' && Number.isInteger(data.selectedYearId) && data.selectedYearId > 0
            ? data.selectedYearId
            : null,
        language: data?.language === 'fr' || data?.language === 'en' ? data.language : null,
      };
      lastCachedPrefs = prefs;
      lastFetchedAt = Date.now();
      return prefs;
    } catch {
      return null;
    } finally {
      inFlightFetch = null;
    }
  })();

  return inFlightFetch;
}

export async function saveAccountPreferences(
  patch: Partial<{
    activeSpace: 'all' | 'primaire' | 'secondaire';
    selectedYearId: number;
    language: 'fr' | 'en';
  }>
): Promise<boolean> {
  if (!hasAuthToken()) return false;
  if (lastCachedPrefs) {
    lastCachedPrefs = {
      ...lastCachedPrefs,
      ...(patch.activeSpace !== undefined ? { activeSpace: patch.activeSpace } : {}),
      ...(patch.selectedYearId !== undefined ? { selectedYearId: patch.selectedYearId } : {}),
      ...(patch.language !== undefined ? { language: patch.language } : {}),
    };
  }
  try {
    const res = await apiFetch('/api/account/preferences', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      lastFetchedAt = Date.now();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('accountPreferencesChanged', { detail: patch }));
      }
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

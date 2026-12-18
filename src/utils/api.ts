import { useEffect, useRef } from 'react';
import { handleStaticApiFallback } from './cloudFallback';
import { observeServerHeaders, markLocalDataVersionSeen } from './appUpdater';
import { getActiveSpaceFromBrowser } from './cycleScope';

let rateLimitedUntil = 0;
let lastNotifyDispatchAt = 0;
let sessionRefreshPromise: Promise<string | null> | null = null;
let lastSessionRefreshFailedAt = 0;
let lastProactiveRefreshAt = 0;

export const INACTIVITY_TIMEOUT_MS = 15 * 60 * 1000;
export const LAST_ACTIVITY_STORAGE_KEY = 'megafixa_last_activity';
let lastDomActivityAt = Date.now();
let lastStorageActivitySyncAt = 0;

export function getLastUserActivityAt(): number {
  try {
    const raw = typeof window !== 'undefined' && window.localStorage ? window.localStorage.getItem(LAST_ACTIVITY_STORAGE_KEY) : null;
    const stored = raw ? Number(raw) : 0;
    if (Number.isFinite(stored) && stored > lastDomActivityAt) {
      lastDomActivityAt = stored;
    }
  } catch {
    // ignore storage errors
  }
  return lastDomActivityAt;
}

export function markUserActivity(broadcast = true, forceStorageWrite = false): number {
  const now = Date.now();
  lastDomActivityAt = now;
  if (forceStorageWrite || now - lastStorageActivitySyncAt >= 2500) {
    lastStorageActivitySyncAt = now;
    try {
      window.localStorage?.setItem(LAST_ACTIVITY_STORAGE_KEY, String(now));
    } catch {
      // ignore storage errors
    }
    if (broadcast && appSyncChannel) {
      try {
        appSyncChannel.postMessage({ type: 'USER_ACTIVITY', timestamp: now });
      } catch {
        // ignore channel errors
      }
    }
  }
  return now;
}

export function clearLastUserActivity(): void {
  lastDomActivityAt = Date.now();
  lastStorageActivitySyncAt = 0;
  try {
    window.localStorage?.removeItem(LAST_ACTIVITY_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function isRateLimited(): boolean {
  return Date.now() < rateLimitedUntil;
}

export function getRateLimitRemainingMs(): number {
  return Math.max(0, rateLimitedUntil - Date.now());
}

export function markRateLimited(ms = 4000): void {
  const safeMs = Math.max(1500, Math.min(ms, 8000));
  const until = Date.now() + safeMs;
  if (until > rateLimitedUntil) {
    rateLimitedUntil = until;
  }
}

// ============================================================================
// Global Request Queue + Concurrency Cap + In-flight GET Deduplication
// Paces concurrent GET requests without blocking user mutations or retrying 429s
// ============================================================================
const MAX_CONCURRENT_API_REQUESTS = 8;
const MIN_DISPATCH_GAP_MS = 0;
const GET_MICRO_CACHE_TTL_MS = 4000;
const REFERENCE_GET_CACHE_TTL_MS = 20000;

function getMicroCacheTtlForUrl(url: string): number {
  if (
    url.includes('/api/school-info') ||
    url.includes('/api/annees') ||
    url.includes('/api/school-subscription') ||
    url.includes('/api/classes') ||
    url.includes('/api/matieres')
  ) {
    return REFERENCE_GET_CACHE_TTL_MS;
  }
  return GET_MICRO_CACHE_TTL_MS;
}

interface QueuedTask {
  priority: 'high' | 'normal';
  signal?: AbortSignal | null;
  run: () => void;
}

let activeApiCount = 0;
let lastDispatchAt = 0;
let queueDrainTimer: ReturnType<typeof setTimeout> | null = null;
let lastObservedServerDataVersion: string | null = null;
const requestQueue: QueuedTask[] = [];

const inFlightGetRequests = new Map<string, Promise<Response>>();
const recentGetCache = new Map<string, { timestamp: number; response: Response }>();

function clearGetMicroCache() {
  recentGetCache.clear();
}

if (typeof window !== 'undefined') {
  window.addEventListener('activeSpaceChanged', clearGetMicroCache);
}

function drainQueue() {
  if (queueDrainTimer !== null) {
    clearTimeout(queueDrainTimer);
    queueDrainTimer = null;
  }

  while (activeApiCount < MAX_CONCURRENT_API_REQUESTS && requestQueue.length > 0) {
    const now = Date.now();
    const gapRemaining = lastDispatchAt + MIN_DISPATCH_GAP_MS - now;
    if (gapRemaining > 0) {
      queueDrainTimer = setTimeout(drainQueue, gapRemaining);
      return;
    }

    const next = requestQueue.shift();
    if (!next) break;
    if (next.signal?.aborted) continue;

    activeApiCount++;
    lastDispatchAt = Date.now();
    next.run();
  }
}

function enqueueApiSlot<T>(
  priority: 'high' | 'normal',
  signal: AbortSignal | null | undefined,
  fn: () => Promise<T>
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('The operation was aborted.', 'AbortError'));
      return;
    }

    const task: QueuedTask = {
      priority,
      signal,
      run: () => {
        Promise.resolve()
          .then(fn)
          .then(resolve, reject)
          .finally(() => {
            activeApiCount = Math.max(0, activeApiCount - 1);
            drainQueue();
          });
      },
    };

    if (priority === 'high') {
      const firstNormalIdx = requestQueue.findIndex((t) => t.priority === 'normal');
      if (firstNormalIdx === -1) {
        requestQueue.push(task);
      } else {
        requestQueue.splice(firstNormalIdx, 0, task);
      }
    } else {
      requestQueue.push(task);
    }

    drainQueue();
  });
}

let appSyncChannel: BroadcastChannel | null = null;
if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
  try {
    appSyncChannel = new BroadcastChannel('megafixa_app_sync');
  } catch {
    // ignore BroadcastChannel errors
  }
}

export const notifyAppUpdate = () => {
  if (typeof window !== 'undefined') {
    const now = Date.now();
    if (now - lastNotifyDispatchAt < 1500) return;
    lastNotifyDispatchAt = now;
    const timestamp = now.toString();
    try {
      localStorage.setItem('megafixa_last_update', timestamp);
    } catch {
      // ignore storage error
    }
    window.dispatchEvent(new CustomEvent('app:data-updated', { detail: { timestamp } }));
    window.dispatchEvent(new CustomEvent('refresh_notifications', { detail: { timestamp } }));
    if (appSyncChannel) {
      try {
        appSyncChannel.postMessage({ type: 'DATA_CHANGED', timestamp });
      } catch {
        // ignore channel errors
      }
    }
  }
};

const safeStorageGet = (key: string): string | null => {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage.getItem(key) : null;
  } catch {
    return null;
  }
};

export function getJwtRemainingMs(token: string | null): number | null {
  if (!token || typeof token !== 'string') return null;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    const payload = JSON.parse(json);
    if (typeof payload?.exp === 'number') {
      return payload.exp * 1000 - Date.now();
    }
    return null;
  } catch {
    return null;
  }
}

function storeRefreshedSession(token: string, user?: any): void {
  try {
    window.localStorage.setItem('token', token);
    if (user) {
      window.localStorage.setItem('user', JSON.stringify(user));
    }
    window.dispatchEvent(
      new CustomEvent('megafixa-session-refreshed', {
        detail: { token, user: user || null },
      })
    );
  } catch {
    // ignore storage errors
  }
}

function wrapSafeResponse(res: Response): Response {
  return new Proxy(res, {
    get(target: any, prop: string | symbol) {
      if (prop === 'json') {
        return async () => {
          const contentType = target.headers.get('content-type') || '';
          if (contentType.includes('text/html')) {
            if (target.status === 404) {
              return { error: "Ressource introuvable sur le serveur (Erreur 404).", status: 404 };
            }
            if (target.status === 429) {
              return { error: "Trop de requêtes simultanées vers le serveur (429). Veuillez patienter quelques secondes puis réessayer.", status: 429 };
            }
            return { error: `Réponse inattendue du serveur (${target.status})`, status: target.status };
          }
          try {
            return await target.json();
          } catch {
            if (target.status === 404) {
              return { error: "Ressource introuvable sur le serveur (Erreur 404).", status: 404 };
            }
            if (target.status === 409) {
              return { error: "Cette adresse email ou ressource est déjà utilisée.", status: 409 };
            }
            if (target.status === 429) {
              return { error: "Trop de requêtes simultanées vers le serveur (429). Veuillez patienter quelques secondes puis réessayer.", status: 429 };
            }
            return { error: `Erreur de communication avec le serveur (${target.status})`, status: target.status };
          }
        };
      }
      if (prop === 'clone') {
        return () => wrapSafeResponse(target.clone());
      }
      const value = target[prop];
      return typeof value === 'function' ? value.bind(target) : value;
    }
  });
}

function shouldSkipMutationBroadcast(url: string): boolean {
  return (
    url.includes('/api/super-admin/cloud-vault/reconcile') ||
    url.includes('/api/school/firestore-reconcile') ||
    url.includes('/api/super-admin/notifications/mark-read') ||
    url.includes('/api/super-admin/settings') ||
    url.includes('/api/super-admin/test-') ||
    url.includes('/api/send-email') ||
    url.includes('/api/notifications/') ||
    url.includes('/api/auth/login') ||
    url.includes('/api/auth/google') ||
    url.includes('/api/auth/refresh') ||
    url.includes('/api/auth/ping') ||
    url.includes('/api/auth/logout') ||
    url.includes('/api/auth/verify')
  );
}

export async function trySilentSessionRefresh(forceJwtRefresh = false): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  if (safeStorageGet('logged_out') === 'true') return null;
  try {
    if (window.sessionStorage?.getItem('megafixa_logout_reason')) return null;
  } catch {}
  if (sessionRefreshPromise) return sessionRefreshPromise;
  if (!forceJwtRefresh && Date.now() - lastSessionRefreshFailedAt < 10000) return null;

  sessionRefreshPromise = (async () => {
    try {
      const rawToken = safeStorageGet('token');
      const currentToken =
        rawToken && rawToken !== 'null' && rawToken !== 'undefined' && rawToken.includes('.') ? rawToken : null;

      // 1. Try native backend rolling session refresh first (works for password + Google logins)
      if (currentToken) {
        try {
          let refreshRes = await fetch('/api/auth/refresh', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${currentToken}`,
            },
          });
          if (refreshRes.status === 503) {
            await new Promise((resolve) => setTimeout(resolve, 1200));
            refreshRes = await fetch('/api/auth/refresh', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${currentToken}`,
              },
            });
          }
          if (refreshRes.ok) {
            const refreshData = await refreshRes.json().catch(() => null);
            if (refreshData?.success && typeof refreshData?.token === 'string' && refreshData.token.length > 10) {
              storeRefreshedSession(refreshData.token, refreshData.user);
              return refreshData.token as string;
            }
          } else if (refreshRes.status === 429 || refreshRes.status >= 500) {
            // Transient server/proxy response: do NOT mark credentials as failed
            return null;
          } else if (refreshRes.status === 401) {
            const refreshErr = await refreshRes.json().catch(() => null);
            if (refreshErr?.code === 'SESSION_INACTIVE' || refreshErr?.code === 'SESSION_REVOKED') {
              window.dispatchEvent(
                new CustomEvent('megafixa-force-logout', {
                  detail: {
                    reason: refreshErr.code === 'SESSION_INACTIVE' ? 'inactivity' : 'revoked',
                    message: refreshErr?.error,
                  },
                })
              );
              lastSessionRefreshFailedAt = Date.now();
              return null;
            }
          }
        } catch {
          // Network hiccup: return cleanly without marking credentials invalid
          return null;
        }
      }

      // 2. Fallback: Firebase authenticated Google session (loaded lazily so landing/app boot stays fast)
      const { auth } = await import('../lib/firebase');
      if (auth && typeof (auth as any).authStateReady === 'function') {
        await Promise.race([
          (auth as any).authStateReady().catch(() => {}),
          new Promise<void>((resolve) => setTimeout(resolve, 2500)),
        ]);
      }
      const fbUser = auth?.currentUser;
      if (!fbUser || !fbUser.emailVerified) {
        lastSessionRefreshFailedAt = Date.now();
        return null;
      }
      const idToken = await fbUser.getIdToken(true);
      if (!idToken) {
        lastSessionRefreshFailedAt = Date.now();
        return null;
      }

      const res = await fetch('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      });
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          lastSessionRefreshFailedAt = Date.now();
        }
        return null;
      }
      const data = await res.json().catch(() => null);
      if (data?.success && typeof data?.token === 'string' && data.token.length > 10) {
        storeRefreshedSession(data.token, data.user);
        return data.token as string;
      }
      lastSessionRefreshFailedAt = Date.now();
      return null;
    } catch {
      return null;
    } finally {
      sessionRefreshPromise = null;
    }
  })();

  return sessionRefreshPromise;
}

export async function proactiveSessionRefreshIfNeeded(): Promise<void> {
  if (typeof window === 'undefined') return;
  if (safeStorageGet('logged_out') === 'true') return;
  const now = Date.now();
  if (now - lastProactiveRefreshAt < 10 * 60 * 1000) return;

  const token = safeStorageGet('token');
  if (!token) return;
  const remainingMs = getJwtRemainingMs(token);
  // Renew automatically whenever less than 25 days remain on the 30-day session token
  if (remainingMs !== null && remainingMs < 25 * 24 * 60 * 60 * 1000) {
    lastProactiveRefreshAt = now;
    await trySilentSessionRefresh(true);
  }
}

const executeSingleFetch = async (
  input: RequestInfo | URL,
  init?: RequestInit,
  retryCount = 0
): Promise<Response> => {
  const rawStoredToken = safeStorageGet('token');
  const token =
    rawStoredToken && rawStoredToken !== 'null' && rawStoredToken !== 'undefined' && rawStoredToken.includes('.')
      ? rawStoredToken
      : null;
  const selectedYearId = safeStorageGet('selected_year_id');

  let url = '';
  if (typeof input === 'string') {
    url = input;
  } else if (input instanceof URL) {
    url = input.toString();
  } else if (input instanceof Request) {
    url = input.url;
  }

  const isPublicApi = url.includes('/api/public/');
  const isApiUrl = url.includes('/api/');
  const methodUpper = (init?.method || (input instanceof Request ? input.method : 'GET')).toUpperCase();
  const isMutation = ['POST', 'PUT', 'DELETE', 'PATCH'].includes(methodUpper);

  if (isMutation) {
    clearGetMicroCache();
  }

  const shouldUseTimeout = !init?.signal && typeof AbortController !== 'undefined' && methodUpper === 'GET';
  const controller = shouldUseTimeout ? new AbortController() : null;
  const timeoutMs = isPublicApi ? 12000 : 20000;
  const timeoutId = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  let res: Response;

  try {
    const runNetworkFetch = async () => {
      const hasRecentDomActivity = Date.now() - getLastUserActivityAt() < 90000;
      const applyCommonHeaders = (headers: Headers) => {
        const existingAuth = (headers.get('Authorization') || headers.get('authorization') || '').trim();
        const existingTokenPart = existingAuth.toLowerCase().startsWith('bearer ')
          ? existingAuth.slice(7).trim()
          : '';
        const hasValidExistingAuth =
          Boolean(existingTokenPart) &&
          existingTokenPart !== 'null' &&
          existingTokenPart !== 'undefined' &&
          existingTokenPart.includes('.');

        if (!hasValidExistingAuth && (headers.has('Authorization') || headers.has('authorization'))) {
          headers.delete('Authorization');
          headers.delete('authorization');
        }
        if (!isPublicApi && token && !hasValidExistingAuth) {
          headers.set('Authorization', `Bearer ${token}`);
        }
        if (!isPublicApi && selectedYearId && !headers.has('X-Academic-Year-ID')) {
          headers.set('X-Academic-Year-ID', selectedYearId);
        }
        if (!isPublicApi && !headers.has('X-Active-Space')) {
          headers.set('X-Active-Space', getActiveSpaceFromBrowser());
        }
        if (!isPublicApi && !headers.has('X-Background-Poll') && !headers.has('X-User-Activity')) {
          if (hasRecentDomActivity || isMutation) {
            headers.set('X-User-Activity', '1');
          } else {
            headers.set('X-Background-Poll', '1');
          }
        }
      };

      if (isApiUrl) {
        if (input instanceof Request) {
          const newHeaders = new Headers(input.headers);
          applyCommonHeaders(newHeaders);
          if (init?.body && typeof init.body === 'string' && !newHeaders.has('Content-Type') && !newHeaders.has('content-type')) {
            const trimmed = init.body.trim();
            if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
              newHeaders.set('Content-Type', 'application/json');
            }
          }
          const newRequest = new Request(input, { headers: newHeaders });
          return fetch(newRequest, controller ? { ...init, signal: controller.signal } : init);
        } else {
          const newInit = { ...init, ...(controller ? { signal: controller.signal } : {}) };
          const headers = new Headers(newInit.headers || {});
          applyCommonHeaders(headers);
          if (newInit.body && typeof newInit.body === 'string' && !headers.has('Content-Type') && !headers.has('content-type')) {
            const trimmed = newInit.body.trim();
            if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
              headers.set('Content-Type', 'application/json');
            }
          }
          newInit.headers = headers;
          return fetch(input, newInit);
        }
      } else {
        const newInit = { ...init, ...(controller ? { signal: controller.signal } : {}) };
        if (newInit.body && typeof newInit.body === 'string') {
          const headers = new Headers(newInit.headers || {});
          if (!headers.has('Content-Type') && !headers.has('content-type')) {
            const trimmed = newInit.body.trim();
            if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
              headers.set('Content-Type', 'application/json');
              newInit.headers = headers;
            }
          }
        }
        return fetch(input, newInit);
      }
    };

    if (isApiUrl && !isMutation) {
      res = await enqueueApiSlot(
        'normal',
        init?.signal || controller?.signal,
        runNetworkFetch
      );
    } else {
      // Execute user-initiated mutations immediately with zero queue delay or retry loops
      res = await runNetworkFetch();
    }

    if (timeoutId) clearTimeout(timeoutId);

    const resContentType = (res.headers.get('content-type') || '').toLowerCase();
    const isAuthCredentialEndpoint =
      url.includes('/api/auth/login') ||
      url.includes('/api/auth/google') ||
      url.includes('/api/auth/register') ||
      url.includes('/api/auth/setup-password') ||
      url.includes('/api/auth/refresh') ||
      url.includes('/api/auth/logout');

    if (res.status === 401 && isApiUrl && !isPublicApi && !isAuthCredentialEndpoint) {
      const errBody = resContentType.includes('application/json')
        ? await res.clone().json().catch(() => null)
        : null;

      if (
        errBody?.code === 'SESSION_INACTIVE' ||
        errBody?.code === 'SESSION_REVOKED' ||
        errBody?.reason === 'inactivity_timeout'
      ) {
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('megafixa-force-logout', {
              detail: {
                reason: errBody?.code === 'SESSION_INACTIVE' || errBody?.reason === 'inactivity_timeout' ? 'inactivity' : 'revoked',
                message: errBody?.error,
              },
            })
          );
        }
        return res;
      }

      if (retryCount === 0) {
        const refreshedToken = await trySilentSessionRefresh();
        if (refreshedToken) {
          if (input instanceof Request) {
            const retryHeaders = new Headers(input.headers);
            retryHeaders.set('Authorization', `Bearer ${refreshedToken}`);
            return executeSingleFetch(new Request(input, { headers: retryHeaders }), init, retryCount + 1);
          } else {
            const retryHeaders = new Headers(init?.headers || {});
            retryHeaders.set('Authorization', `Bearer ${refreshedToken}`);
            return executeSingleFetch(input, { ...init, headers: retryHeaders }, retryCount + 1);
          }
        }
      }

      if (
        (errBody?.code === 'TOKEN_EXPIRED' || errBody?.code === 'TOKEN_INVALID') &&
        typeof window !== 'undefined'
      ) {
        window.dispatchEvent(
          new CustomEvent('megafixa-force-logout', {
            detail: {
              reason: 'revoked',
              message: errBody?.error || "Votre session a expiré. Veuillez vous reconnecter.",
            },
          })
        );
      }
    }

    if (res.status === 429) {
      // Never loop-retry 429 requests ("tentatives"); briefly pause background polling only
      if (!isMutation) {
        markRateLimited(4000);
      }
    } else if (
      [502, 503, 504].includes(res.status) &&
      !resContentType.includes('application/json') &&
      retryCount < 2
    ) {
      // Upstream reverse-proxy 502/503/504 (non-JSON: container cold-start or socket reset before reaching Express)
      const delayMs = retryCount === 0 ? 1200 : 2500;
      await new Promise(resolve => setTimeout(resolve, delayMs));
      return executeSingleFetch(input, init, retryCount + 1);
    } else if (res.status === 503 && resContentType.includes('application/json') && retryCount < 3) {
      const err503 = await res.clone().json().catch(() => null);
      if (err503?.code === 'JWT_SYNC_PENDING') {
        const syncDelays = [800, 1500, 2500];
        await new Promise(resolve => setTimeout(resolve, syncDelays[retryCount] ?? 2000));
        return executeSingleFetch(input, init, retryCount + 1);
      }
    } else if (!isMutation) {
      const isBusinessJson503 = res.status === 503 && resContentType.includes('application/json');
      if (retryCount < 2 && !isBusinessJson503 && [502, 503, 504].includes(res.status)) {
        const delay = retryCount === 0 ? 900 : 1800;
        await new Promise(resolve => setTimeout(resolve, delay));
        return executeSingleFetch(input, init, retryCount + 1);
      }
    }

    const responseDataVersion = res.headers.get('X-App-Data-Version');
    if (responseDataVersion) {
      if (lastObservedServerDataVersion && lastObservedServerDataVersion !== responseDataVersion) {
        clearGetMicroCache();
      }
      lastObservedServerDataVersion = responseDataVersion;
    }

    if (res.ok && isMutation) {
      markLocalDataVersionSeen(responseDataVersion);
    }

    observeServerHeaders(res.headers);

    if (res.status === 404) {
      const fallback = await handleStaticApiFallback(url, init);
      if (fallback) return fallback;
    }

    if (!res.ok) {
      if (res.status >= 500) {
        console.error(`apiFetch FAILED: ${methodUpper} ${url} - Status: ${res.status}`);
        try {
          const errorData = await res.clone().json();
          console.error("apiFetch error details:", errorData);
        } catch {
          // ignore
        }
      } else if (res.status !== 429) {
        try {
          const errorData = await res.clone().json();
          console.warn(`apiFetch ${res.status} [${methodUpper} ${url}]:`, errorData?.error || errorData?.message || res.statusText);
        } catch {
          // ignore
        }
      }
    }
  } catch (netErr: any) {
    if (timeoutId) clearTimeout(timeoutId);
    if (init?.signal?.aborted) {
      throw netErr;
    }
    const isIdempotentConfigSave =
      methodUpper === 'PUT' || url.includes('/api/super-admin/settings');
    // Retry idempotent GETs and idempotent config saves once on transient connection drop
    if (
      retryCount < 1 &&
      ((!isMutation && (methodUpper === 'GET' || netErr?.name === 'TypeError')) || isIdempotentConfigSave)
    ) {
      await new Promise(resolve => setTimeout(resolve, isIdempotentConfigSave ? 800 : 400));
      return executeSingleFetch(input, init, retryCount + 1);
    }

    const staticFallback = await handleStaticApiFallback(url, init);
    if (staticFallback) return staticFallback;

    console.warn("apiFetch network/server error:", netErr?.message || netErr);
    const errObj = {
      error: "Impossible de contacter le serveur. Veuillez vérifier votre connexion réseau ou l'état du serveur.",
      success: false
    };
    return new Response(JSON.stringify(errObj), {
      status: 503,
      statusText: "Service Unavailable",
      headers: { 'Content-Type': 'application/json' }
    });
  }

  if (res.ok && isMutation && !shouldSkipMutationBroadcast(url)) {
    clearGetMicroCache();
    notifyAppUpdate();
  }

  return res;
};

export const apiFetch = async (input: RequestInfo | URL, init?: RequestInit, retryCount = 0): Promise<Response> => {
  let url = '';
  if (typeof input === 'string') {
    url = input;
  } else if (input instanceof URL) {
    url = input.toString();
  } else if (input instanceof Request) {
    url = input.url;
  }

  const methodUpper = (init?.method || (input instanceof Request ? input.method : 'GET')).toUpperCase();
  const canDedupeGet =
    retryCount === 0 &&
    methodUpper === 'GET' &&
    url.includes('/api/') &&
    typeof input === 'string' &&
    !init?.body &&
    !init?.signal;

  if (canDedupeGet) {
    const token = safeStorageGet('token') || '';
    const yearId = safeStorageGet('selected_year_id') || '';
    const activeSpace = getActiveSpaceFromBrowser();
    const cacheKey = `${url}::${token.slice(-16)}::${yearId}::${activeSpace}`;

    const cached = recentGetCache.get(cacheKey);
    const cacheTtl = getMicroCacheTtlForUrl(url);
    if (cached && Date.now() - cached.timestamp < cacheTtl) {
      return wrapSafeResponse(cached.response.clone());
    }

    const existingPromise = inFlightGetRequests.get(cacheKey);
    if (existingPromise) {
      const sharedRes = await existingPromise;
      return wrapSafeResponse(sharedRes.clone());
    }

    const fetchPromise = executeSingleFetch(input, init, retryCount)
      .then((res) => {
        if (res.ok) {
          recentGetCache.set(cacheKey, { timestamp: Date.now(), response: res.clone() });
        }
        return res;
      })
      .finally(() => {
        inFlightGetRequests.delete(cacheKey);
      });

    inFlightGetRequests.set(cacheKey, fetchPromise);
    const res = await fetchPromise;
    return wrapSafeResponse(res.clone());
  }

  const res = await executeSingleFetch(input, init, retryCount);
  return wrapSafeResponse(res);
};

export function useAppSync(onSync: () => void, intervalMs: number = 45000) {
  const savedHandler = useRef(onSync);
  const lastRunRef = useRef<number>(0);

  useEffect(() => {
    savedHandler.current = onSync;
  }, [onSync]);

  useEffect(() => {
    let updateDebounce: ReturnType<typeof setTimeout> | null = null;

    const handler = (force = false) => {
      if (isRateLimited()) return;
      const now = Date.now();
      if (!force && now - lastRunRef.current < 15000) return;
      lastRunRef.current = now;
      savedHandler.current();
    };

    const onUpdated = () => {
      if (isRateLimited()) return;
      if (updateDebounce) clearTimeout(updateDebounce);
      updateDebounce = setTimeout(() => {
        updateDebounce = null;
        handler(true);
      }, 300);
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        handler(false);
      }
    };

    window.addEventListener('app:data-updated', onUpdated);
    document.addEventListener('visibilitychange', onVisibilityChange);

    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'megafixa_last_update') {
        onUpdated();
      }
    };
    window.addEventListener('storage', handleStorage);

    let channel: BroadcastChannel | null = null;
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        channel = new BroadcastChannel('megafixa_app_sync');
        channel.onmessage = (event) => {
          if (event.data && event.data.type === 'DATA_CHANGED') {
            onUpdated();
          }
        };
      } catch {
        // channel error
      }
    }

    const effectiveInterval = Math.max(intervalMs, 45000);
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      handler(false);
    }, effectiveInterval);

    return () => {
      if (updateDebounce) clearTimeout(updateDebounce);
      window.removeEventListener('app:data-updated', onUpdated);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('storage', handleStorage);
      if (channel) {
        channel.close();
      }
      clearInterval(timer);
    };
  }, [intervalMs]);
}

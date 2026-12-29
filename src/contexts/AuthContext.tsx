import {
  apiFetch,
  isRateLimited,
  trySilentSessionRefresh,
  proactiveSessionRefreshIfNeeded,
  INACTIVITY_TIMEOUT_MS,
  LAST_ACTIVITY_STORAGE_KEY,
  markUserActivity,
  getLastUserActivityAt,
  clearLastUserActivity,
  getJwtRemainingMs,
} from '../utils/api';
import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type { SchoolPlanDetails } from '../utils/subscriptions';
import type { CountryEducationProfile } from '../utils/educationSystems';
import {
  fetchAccountPreferences,
  saveAccountPreferences,
  clearCachedAccountPreferences,
} from '../utils/accountPreferences';

const INACTIVITY_WARNING_MS = 14 * 60 * 1000;
const LOGOUT_REASON_SESSION_KEY = 'megafixa_logout_reason';

declare global {
  interface Window {
    Brevo?: any;
  }
}

interface User {
  id: number;
  nom: string;
  email: string;
  role: string;
  permissions?: any[];
  enseignant_id?: number | null;
  eleve_id?: number | null;
  cycle?: string | null;
  google_id?: string | null;
  is_test_account?: boolean | number;
  is_first_login?: boolean | number;
  must_change_password?: boolean | number;
  education_system?: CountryEducationProfile;
  workspace_binding?: {
    isBound: boolean;
    boundWorkspaceEmail: string;
    connectedAt: string | null;
    defaultLoginEmail: string;
    schoolEmail: string;
    emailChanged: boolean;
  };
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  schoolPlan: string | null;
  schoolPlanDetails: SchoolPlanDetails | null;
  years: any[];
  selectedYearId: number | null;
  selectedYear: any | null;
  login: (token: string, userData: User) => void;
  logout: () => void;
  refreshUser: () => Promise<void>;
  refreshPlan: () => Promise<void>;
  fetchYears: () => Promise<void>;
  setSelectedYearId: (id: number) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const safeGet = (key: string): string | null => {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage.getItem(key) : null;
  } catch {
    return null;
  }
};

const getValidToken = (): string | null => {
  const t = safeGet('token');
  if (!t || t === 'null' || t === 'undefined' || !t.includes('.')) return null;
  return t;
};

const safeSet = (key: string, value: string): void => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // ignore storage errors in restricted webviews
  }
};

const safeRemove = (key: string): void => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // ignore storage errors
  }
};

const isPublicUnblockedRoute = (): boolean => {
  if (typeof window === 'undefined') return false;
  const p = (window.location.pathname || '/').toLowerCase();
  return (
    p === '/' ||
    p === '/welcome' ||
    p === '/login' ||
    p === '/parent-login' ||
    p === '/signup' ||
    p.startsWith('/formulaire-enseignant') ||
    p.startsWith('/collecte-enseignant') ||
    p.startsWith('/public/') ||
    p.startsWith('/f/') ||
    p.startsWith('/verifier-document') ||
    p.startsWith('/verify-doc') ||
    p.startsWith('/demande-compte-ecole') ||
    p.startsWith('/demande-ecole') ||
    p.startsWith('/school-request') ||
    p.startsWith('/paiement') ||
    p.startsWith('/subscription-payment') ||
    p.startsWith('/setup-password')
  );
};

const isBackForwardNavigation = (): boolean => {
  if (typeof window === 'undefined' || !window.performance) return false;
  try {
    const entries = window.performance.getEntriesByType?.('navigation') as PerformanceNavigationTiming[] | undefined;
    if (entries && entries.length > 0 && entries[0].type === 'back_forward') {
      return true;
    }
    const legacyNav = (window.performance as any).navigation;
    if (legacyNav && legacyNav.type === 2) {
      return true;
    }
  } catch {}
  return false;
};

const clearStoredSession = (reason?: 'manual' | 'inactivity' | 'revoked', message?: string): void => {
  safeSet('logged_out', 'true');
  safeRemove('token');
  safeRemove('user');
  safeRemove('selected_year_id');
  safeRemove('activeSpace');
  clearLastUserActivity();
  if (reason === 'inactivity' || reason === 'revoked') {
    try {
      window.sessionStorage?.setItem(
        LOGOUT_REASON_SESSION_KEY,
        message ||
          (reason === 'inactivity'
            ? "Votre compte a été déconnecté automatiquement après 15 minutes d'inactivité."
            : "Votre session a expiré. Veuillez vous reconnecter.")
      );
    } catch {}
  }
};

const getStoredSessionExpiry = (): { expired: boolean; reason?: 'manual' | 'inactivity' | 'revoked'; message?: string } => {
  if (typeof window === 'undefined') return { expired: false };
  if (safeGet('logged_out') === 'true') {
    return { expired: true, reason: 'manual' };
  }
  const token = getValidToken();
  if (!token) {
    return { expired: true, reason: 'manual' };
  }
  const remainingMs = getJwtRemainingMs(token);
  if (remainingMs !== null && remainingMs <= 0) {
    return {
      expired: true,
      reason: 'revoked',
      message: "Votre session a expiré. Veuillez vous reconnecter.",
    };
  }
  const lastActRaw = safeGet(LAST_ACTIVITY_STORAGE_KEY);
  const lastActMs = lastActRaw ? Number(lastActRaw) : 0;
  if (Number.isFinite(lastActMs) && lastActMs > 0 && Date.now() - lastActMs >= INACTIVITY_TIMEOUT_MS) {
    return {
      expired: true,
      reason: 'inactivity',
      message: "Votre session a été déconnectée automatiquement après 15 minutes d'inactivité.",
    };
  }
  return { expired: false };
};

const getInitialCachedUser = (): { user: User | null; serialized: string } => {
  if (typeof window === 'undefined') return { user: null, serialized: '' };
  const expiry = getStoredSessionExpiry();
  if (expiry.expired) {
    if (expiry.reason === 'inactivity' || expiry.reason === 'revoked') {
      clearStoredSession(expiry.reason, expiry.message);
    }
    return { user: null, serialized: '' };
  }
  const raw = safeGet('user');
  if (!raw) return { user: null, serialized: '' };
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.id) {
      return { user: parsed as User, serialized: raw };
    }
  } catch {
    // ignore malformed cached user
  }
  return { user: null, serialized: '' };
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const initialCache = React.useMemo(() => getInitialCachedUser(), []);
  const [user, setUser] = useState<User | null>(initialCache.user);
  const [loading, setLoading] = useState<boolean>(() => {
    if (isPublicUnblockedRoute()) return false;
    if (getStoredSessionExpiry().expired) return false;
    if (!initialCache.user) return true;
    // When returning via browser history, validate session with the server before displaying any protected page
    if (isBackForwardNavigation()) return true;
    const lastActRaw = safeGet(LAST_ACTIVITY_STORAGE_KEY);
    const lastActMs = lastActRaw ? Number(lastActRaw) : 0;
    if (!lastActMs || Date.now() - lastActMs >= 60 * 1000) return true;
    return false;
  });
  const [schoolPlan, setSchoolPlan] = useState<string | null>(null);
  const [schoolPlanDetails, setSchoolPlanDetails] = useState<SchoolPlanDetails | null>(null);
  const [years, setYears] = useState<any[]>([]);
  const [selectedYearId, setSelectedYearIdState] = useState<number | null>(null);

  const fetchYears = async () => {
    try {
      const [res, prefs] = await Promise.all([
        apiFetch('/api/annees'),
        fetchAccountPreferences(false).catch(() => null),
      ]);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setYears(data);

          // 1. Prefer server-synced selectedYearId so PC & phone always share the same year context
          if (prefs?.selectedYearId && data.some((y: any) => y.id === prefs.selectedYearId)) {
            setSelectedYearIdState(prefs.selectedYearId);
            safeSet('selected_year_id', prefs.selectedYearId.toString());
            return;
          }
          
          // 2. Fallback: localStorage cache (for immediate offline continuity)
          const storedYearId = safeGet('selected_year_id');
          if (storedYearId) {
            const id = parseInt(storedYearId);
            if (data.some((y: any) => y.id === id)) {
              setSelectedYearIdState(id);
              return;
            }
          }
          
          // 3. Fallback: active year
          const active = data.find((y: any) => y.est_active === 1);
          let newId = null;
          if (active) {
            newId = active.id;
          } else if (data.length > 0) {
            newId = data[0].id;
          }

          if (newId) {
            setSelectedYearIdState(newId);
            safeSet('selected_year_id', newId.toString());
          }
        } else {
          console.error('Expected array from /api/annees, got:', data);
          setYears([]);
        }
      }
    } catch (e) {
      console.warn('Unable to fetch years:', e);
    }
  };

  const setSelectedYearId = (id: number) => {
    setSelectedYearIdState(id);
    safeSet('selected_year_id', id.toString());
    // Trigger a window event so other components can react if needed
    window.dispatchEvent(new CustomEvent('academic_year_changed', { detail: { yearId: id } }));
    
    // Persist on the server before reloading so all devices stay on the same academic year
    void saveAccountPreferences({ selectedYearId: id }).finally(() => {
      window.location.reload();
    });
  };

  const userJsonRef = React.useRef<string>(initialCache.serialized);
  const refreshInFlightRef = React.useRef<Promise<void> | null>(null);

  const refreshPlan = async () => {
    try {
      const res = await apiFetch('/api/school-subscription');
      if (res.ok) {
        const data = await res.json();
        const nextPlan = data.plan || 'standard';
        setSchoolPlan(prev => (prev === nextPlan ? prev : nextPlan));
        if (Array.isArray(data.featureIds) || Array.isArray(data.features)) {
          setSchoolPlanDetails({
            name: nextPlan,
            plan_id: data.plan_id ?? null,
            statut: data.statut,
            date_fin: data.date_fin,
            school_nom: data.school_nom,
            featureIds: Array.isArray(data.featureIds) ? data.featureIds : [],
            features: Array.isArray(data.features) ? data.features : [],
            student_limit: Number(data.student_limit ?? 0),
            staff_limit: Number(data.staff_limit ?? 0),
            current_students: data.current_students !== undefined ? Number(data.current_students) : undefined,
            current_staff: data.current_staff !== undefined ? Number(data.current_staff) : undefined,
            strictFormulaConfigured: Boolean(data.strictFormulaConfigured),
          });
        }
      }
    } catch (e) {
      console.warn('Unable to refresh school plan:', e);
      setSchoolPlan(prev => prev || 'standard');
    }
  };

  const refreshUser = async () => {
    if (refreshInFlightRef.current) {
      return refreshInFlightRef.current;
    }

    const promise = (async () => {
      try {
        await proactiveSessionRefreshIfNeeded().catch(() => {});
        const token = getValidToken();
        if (!token) {
          setLoading(false);
          return;
        }

        const response = await apiFetch('/api/auth/me', {
          headers: { 'Authorization': `Bearer ${token}` }
        });

        if (response.ok) {
          const userData = await response.json();
          const serialized = JSON.stringify(userData);
          if (serialized !== userJsonRef.current) {
            userJsonRef.current = serialized;
            safeSet('user', serialized);
            setUser(userData);
          }
        } else if (response.status === 401) {
          const errPayload = await response.clone().json().catch(() => null);
          if (
            errPayload?.code === 'SESSION_INACTIVE' ||
            errPayload?.code === 'SESSION_REVOKED' ||
            errPayload?.code === 'TOKEN_EXPIRED' ||
            errPayload?.code === 'TOKEN_INVALID'
          ) {
            logout(
              errPayload.code === 'SESSION_INACTIVE' ? 'inactivity' : 'revoked',
              errPayload?.error
            );
            return;
          }
          const refreshedToken = await trySilentSessionRefresh(true);
          if (refreshedToken) {
            const retryRes = await apiFetch('/api/auth/me', {
              headers: { 'Authorization': `Bearer ${refreshedToken}` }
            });
            if (retryRes.ok) {
              const userData = await retryRes.json();
              const serialized = JSON.stringify(userData);
              userJsonRef.current = serialized;
              safeSet('user', serialized);
              setUser(userData);
              return;
            }
            if (retryRes.status === 503) {
              console.warn('Auth sync temporarily pending (503) after refresh. Keeping session.');
              return;
            }
          }
          // Re-verify once after a short delay so transient cold-start/deploy hydration never logs out active sessions
          await new Promise((resolve) => setTimeout(resolve, 1200));
          const latestToken = getValidToken();
          if (!latestToken) return;
          const confirmRes = await apiFetch('/api/auth/me', {
            headers: { 'Authorization': `Bearer ${latestToken}` }
          }).catch(() => null);
          if (confirmRes && confirmRes.ok) {
            const userData = await confirmRes.json();
            const serialized = JSON.stringify(userData);
            userJsonRef.current = serialized;
            safeSet('user', serialized);
            setUser(userData);
            return;
          }
          if (confirmRes && confirmRes.status === 503) {
            console.warn('Auth sync temporarily pending (503) on confirm. Keeping session.');
            return;
          }
          if (confirmRes && confirmRes.status === 401) {
            const confirmPayload = await confirmRes.clone().json().catch(() => null);
            const errText = String(confirmPayload?.error || errPayload?.error || '').toLowerCase();
            if (
              confirmPayload?.code === 'SESSION_INACTIVE' ||
              confirmPayload?.code === 'SESSION_REVOKED' ||
              confirmPayload?.code === 'TOKEN_EXPIRED' ||
              confirmPayload?.code === 'TOKEN_INVALID' ||
              errText.includes('session') ||
              errText.includes('compte') ||
              errText.includes('refusé')
            ) {
              logout(
                confirmPayload?.code === 'SESSION_INACTIVE' ? 'inactivity' : 'revoked',
                confirmPayload?.error || errPayload?.error
              );
            }
          }
        } else if (response.status === 403) {
          const errPayload = await response.clone().json().catch(() => null);
          const errText = String(errPayload?.error || '').toLowerCase();
          if (errText.includes('activé') || errText.includes('approuvé') || errText.includes('désactivé')) {
            logout();
          }
        } else {
          console.warn(`Auth sync failed with status ${response.status}. Keeping session.`);
        }
      } catch (error) {
        console.warn('Unable to refresh user data:', error);
      } finally {
        setLoading(false);
        refreshInFlightRef.current = null;
      }
    })();

    refreshInFlightRef.current = promise;
    return promise;
  };

  const [inactivityWarningSeconds, setInactivityWarningSeconds] = useState<number | null>(null);
  const logoutInProgressRef = React.useRef<boolean>(false);
  const lastServerPingAtRef = React.useRef<number>(0);

  const logout = useCallback((reason?: 'manual' | 'inactivity' | 'revoked', customMessage?: string) => {
    if (logoutInProgressRef.current) return;
    logoutInProgressRef.current = true;

    const activeToken = safeGet('token');
    lastIdentifiedEmailRef.current = null;
    userJsonRef.current = '';
    setInactivityWarningSeconds(null);

    if (reason === 'inactivity' || reason === 'revoked') {
      try {
        window.sessionStorage?.setItem(
          LOGOUT_REASON_SESSION_KEY,
          customMessage ||
            (reason === 'inactivity'
              ? "Votre compte a été déconnecté automatiquement après 15 minutes d'inactivité."
              : "Votre session a expiré. Veuillez vous reconnecter.")
        );
      } catch {}
    }

    if (activeToken) {
      try {
        fetch('/api/auth/logout', {
          method: 'POST',
          keepalive: true,
          headers: { Authorization: `Bearer ${activeToken}` },
        }).catch(() => {});
      } catch {}
    }

    clearCachedAccountPreferences();
    safeSet('logged_out', 'true');
    safeRemove('token');
    safeRemove('user');
    safeRemove('selected_year_id');
    safeRemove('activeSpace');
    clearLastUserActivity();
    setUser(null);
    setSchoolPlan(null);
    setSchoolPlanDetails(null);
    setYears([]);
    setSelectedYearIdState(null);

    try {
      if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
        const ch = new BroadcastChannel('megafixa_app_sync');
        ch.postMessage({ type: 'FORCE_LOGOUT', reason: reason || 'manual' });
        ch.close();
      }
    } catch {}

    import('../lib/firebase')
      .then(({ auth }) => auth?.signOut?.())
      .catch(() => {});

    window.setTimeout(() => {
      logoutInProgressRef.current = false;
    }, 300);
  }, []);

  const login = (token: string, userData: User) => {
    logoutInProgressRef.current = false;
    safeRemove('logged_out');
    try {
      window.sessionStorage?.removeItem(LOGOUT_REASON_SESSION_KEY);
    } catch {}
    markUserActivity(true, true);
    lastServerPingAtRef.current = Date.now();
    setInactivityWarningSeconds(null);
    clearCachedAccountPreferences();
    safeSet('token', token);
    const serialized = JSON.stringify(userData);
    userJsonRef.current = serialized;
    safeSet('user', serialized);
    setUser(userData);
    if (userData?.role !== 'super_admin') {
      refreshPlan();
      fetchYears();
      fetchAccountPreferences(true).then((prefs) => {
        if (prefs?.activeSpace) {
          safeSet('activeSpace', prefs.activeSpace);
        } else {
          safeSet('activeSpace', 'all');
        }
        if (prefs?.language) {
          safeSet('app_language', prefs.language);
          window.dispatchEvent(new CustomEvent('appLanguageSynced', { detail: { language: prefs.language } }));
        }
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('activeSpaceChanged'));
        }
      }).catch(() => {
        safeSet('activeSpace', 'all');
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('activeSpaceChanged'));
        }
      });
    } else {
      safeSet('activeSpace', 'all');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('activeSpaceChanged'));
      }
    }
  };

  useEffect(() => {
    const publicRoute = isPublicUnblockedRoute();
    const isLoggedOut = safeGet('logged_out') === 'true';
    const token = getValidToken();

    if (publicRoute) {
      setLoading(false);
      // Do not block public forms or pages waiting on auth checks
      if (!isLoggedOut && token) {
        refreshUser().catch(() => {});
      }
      return;
    }

    if (isLoggedOut || !token) {
      setUser(null);
      safeRemove('user');
      safeRemove('token');
      setLoading(false);
      return;
    }

    // Safety guard: never stay stuck in loading screen beyond 5 seconds
    const safetyTimer = setTimeout(() => {
      setLoading(false);
    }, 5000);

    // Parallelize session validation with plan & academic year loading for faster startup
    const initialRole = initialCache.user?.role;
    const tasks: Promise<void>[] = [refreshUser()];
    if (initialRole !== 'super_admin') {
      tasks.push(refreshPlan(), fetchYears());
    }

    Promise.allSettled(tasks).finally(() => {
      clearTimeout(safetyTimer);
    });

    return () => clearTimeout(safetyTimer);
  }, []);

  // Guard against browser history / Back-Forward cache (bfcache) restoring an expired authenticated view
  useEffect(() => {
    const checkSessionOnHistoryRestore = (event?: Event) => {
      if (isPublicUnblockedRoute()) return;
      const expiry = getStoredSessionExpiry();
      if (expiry.expired) {
        if (expiry.reason === 'inactivity' || expiry.reason === 'revoked') {
          logout(expiry.reason, expiry.message);
        } else {
          clearStoredSession('manual');
          setUser(null);
          setLoading(false);
        }
        return;
      }
      const persisted = Boolean((event as PageTransitionEvent | undefined)?.persisted);
      if (persisted || event?.type === 'pageshow') {
        refreshUser().catch(() => {});
      }
    };

    window.addEventListener('pageshow', checkSessionOnHistoryRestore);
    window.addEventListener('popstate', checkSessionOnHistoryRestore);
    return () => {
      window.removeEventListener('pageshow', checkSessionOnHistoryRestore);
      window.removeEventListener('popstate', checkSessionOnHistoryRestore);
    };
  }, [logout]);

  // Polling for updates and listening for permission & cross-level sync events
  const lastSyncRef = React.useRef<number>(0);
  const lastIdentifiedEmailRef = React.useRef<string | null>(null);

  useEffect(() => {
    const email = user?.email?.trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;
    if (lastIdentifiedEmailRef.current === email) return;
    lastIdentifiedEmailRef.current = email;

    try {
      window.Brevo = window.Brevo || [];
      window.Brevo.push(function () {
        if (window.Brevo && typeof window.Brevo.identify === 'function') {
          const nameParts = (user?.nom || '').trim().split(/\s+/).filter(Boolean);
          const firstName = nameParts[0] || '';
          const lastName = nameParts.slice(1).join(' ') || '';
          window.Brevo.identify({
            identifiers: {
              email_id: email,
            },
            attributes: {
              ...(firstName ? { FIRSTNAME: firstName } : {}),
              ...(lastName ? { LASTNAME: lastName } : {}),
              ...(user?.role ? { ROLE: user.role } : {}),
            },
          });
        }
      });
    } catch {
      // Ignore tracker failures if blocked by browser privacy extensions
    }
  }, [user?.email, user?.nom, user?.role]);

  const userId = user?.id ?? null;
  const userRole = user?.role ?? null;

  // Universal 15-minute inactivity auto-logout & cross-tab activity synchronization
  useEffect(() => {
    if (!userId) {
      setInactivityWarningSeconds(null);
      return;
    }

    if (!safeGet(LAST_ACTIVITY_STORAGE_KEY)) {
      markUserActivity(false, true);
    }

    let pingInFlight = false;
    const syncActivityToServer = (forcePing = false) => {
      const now = Date.now();
      const elapsed = now - getLastUserActivityAt();
      if (elapsed >= INACTIVITY_TIMEOUT_MS) return;
      if (pingInFlight) return;
      if (!forcePing && now - lastServerPingAtRef.current < 120000) return;

      const activeToken = getValidToken();
      if (!activeToken) return;

      pingInFlight = true;
      lastServerPingAtRef.current = now;
      fetch('/api/auth/ping', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${activeToken}`,
          'X-User-Activity': '1',
        },
      })
        .then(async (res) => {
          if (res.status === 401) {
            const payload = await res.json().catch(() => null);
            if (
              payload?.code === 'SESSION_INACTIVE' ||
              payload?.code === 'SESSION_REVOKED' ||
              payload?.code === 'TOKEN_EXPIRED' ||
              payload?.code === 'TOKEN_INVALID'
            ) {
              logout(payload?.code === 'SESSION_INACTIVE' ? 'inactivity' : 'revoked', payload?.error);
            }
          }
        })
        .catch(() => {})
        .finally(() => {
          pingInFlight = false;
        });
    };

    if (lastServerPingAtRef.current === 0 && Date.now() - getLastUserActivityAt() < INACTIVITY_TIMEOUT_MS) {
      syncActivityToServer(true);
    }

    let lastLocalThrottleAt = 0;
    const onHumanActivity = () => {
      const now = Date.now();
      if (now - lastLocalThrottleAt < 2500) return;
      lastLocalThrottleAt = now;
      markUserActivity(true);
      setInactivityWarningSeconds(prev => (prev !== null ? null : prev));
      if (now - lastServerPingAtRef.current >= 120000) {
        syncActivityToServer();
      }
    };

    const activityEvents: Array<keyof WindowEventMap> = [
      'pointerdown',
      'keydown',
      'touchstart',
      'wheel',
      'mousemove',
    ];
    activityEvents.forEach((evt) => {
      window.addEventListener(evt, onHumanActivity, { passive: true });
    });
    // Use capture=true for scroll because scrolling inside overflow containers (<main>) does not bubble to window
    window.addEventListener('scroll', onHumanActivity, { capture: true, passive: true });

    const onVisibilityOrFocus = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const now = Date.now();
      const lastAct = getLastUserActivityAt();
      if (now - lastAct >= INACTIVITY_TIMEOUT_MS) {
        logout('inactivity');
        return;
      }
      if (lastAct > lastServerPingAtRef.current && now - lastServerPingAtRef.current >= 60000) {
        syncActivityToServer(true);
      }
    };

    const handleForceLogoutEvent = (e: Event) => {
      const custom = e as CustomEvent<{ reason?: 'inactivity' | 'revoked'; message?: string }>;
      logout(custom?.detail?.reason || 'inactivity', custom?.detail?.message);
    };

    const handleCrossTabStorage = (e: StorageEvent) => {
      if (e.key === 'logged_out' && e.newValue === 'true') {
        logout('inactivity');
      } else if (e.key === LAST_ACTIVITY_STORAGE_KEY && e.newValue) {
        setInactivityWarningSeconds(prev => (prev !== null ? null : prev));
      }
    };

    let bc: BroadcastChannel | null = null;
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        bc = new BroadcastChannel('megafixa_app_sync');
        bc.onmessage = (event) => {
          if (event.data?.type === 'USER_ACTIVITY') {
            markUserActivity(false);
            setInactivityWarningSeconds(prev => (prev !== null ? null : prev));
          } else if (event.data?.type === 'FORCE_LOGOUT') {
            logout(event.data?.reason === 'inactivity' ? 'inactivity' : 'manual');
          }
        };
      } catch {}
    }

    document.addEventListener('visibilitychange', onVisibilityOrFocus);
    window.addEventListener('focus', onVisibilityOrFocus);
    window.addEventListener('megafixa-force-logout', handleForceLogoutEvent);
    window.addEventListener('storage', handleCrossTabStorage);

    const idleCheckInterval = window.setInterval(() => {
      const now = Date.now();
      const lastAct = getLastUserActivityAt();
      const elapsed = now - lastAct;

      if (elapsed >= INACTIVITY_TIMEOUT_MS) {
        logout('inactivity');
        return;
      }

      if (elapsed >= INACTIVITY_WARNING_MS) {
        const secs = Math.max(1, Math.ceil((INACTIVITY_TIMEOUT_MS - elapsed) / 1000));
        setInactivityWarningSeconds(secs);
      } else {
        setInactivityWarningSeconds(prev => (prev !== null ? null : prev));
      }

      // Sync recent human activity whenever activity happened after the last server ping
      if (
        lastAct > lastServerPingAtRef.current &&
        now - lastServerPingAtRef.current >= 120000
      ) {
        syncActivityToServer();
      }
    }, 5000);

    return () => {
      window.clearInterval(idleCheckInterval);
      activityEvents.forEach((evt) => {
        window.removeEventListener(evt, onHumanActivity);
      });
      window.removeEventListener('scroll', onHumanActivity, { capture: true });
      document.removeEventListener('visibilitychange', onVisibilityOrFocus);
      window.removeEventListener('focus', onVisibilityOrFocus);
      window.removeEventListener('megafixa-force-logout', handleForceLogoutEvent);
      window.removeEventListener('storage', handleCrossTabStorage);
      if (bc) bc.close();
    };
  }, [userId, logout]);

  useEffect(() => {
    if (!userId) return;

    const handlePermissionSync = (force = false) => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (isRateLimited()) return;
      const now = Date.now();
      const minGap = force ? 8000 : 15000;
      if (now - lastSyncRef.current < minGap) return;
      lastSyncRef.current = now;
      refreshUser();
      if (userRole !== 'super_admin') {
        refreshPlan();
        fetchYears();
        fetchAccountPreferences(true).then((prefs) => {
          if (prefs?.activeSpace) {
            safeSet('activeSpace', prefs.activeSpace);
            window.dispatchEvent(new Event('activeSpaceChanged'));
          }
          if (prefs?.language) {
            safeSet('app_language', prefs.language);
            window.dispatchEvent(new CustomEvent('appLanguageSynced', { detail: { language: prefs.language } }));
          }
        }).catch(() => {});
      }
    };

    const handleResumeSync = () => handlePermissionSync(false);
    const handleWorkspaceSync = () => handlePermissionSync(true);

    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (isRateLimited()) return;
      refreshUser();
      if (userRole !== 'super_admin') {
        refreshPlan();
        fetchYears();
      }
    }, 300000);

    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'school_permissions_version' || e.key === 'user') {
        handlePermissionSync(false);
      }
    };

    const handleSessionRefreshed = (e: Event) => {
      const custom = e as CustomEvent<{ user?: User | null }>;
      if (custom?.detail?.user) {
        const serialized = JSON.stringify(custom.detail.user);
        userJsonRef.current = serialized;
        setUser(custom.detail.user);
      }
    };

    window.addEventListener('school_permissions_updated', handleResumeSync);
    window.addEventListener('school_subscription_updated', handleResumeSync);
    window.addEventListener('workspaceBindingChanged', handleWorkspaceSync);
    window.addEventListener('focus', handleResumeSync);
    document.addEventListener('visibilitychange', handleResumeSync);
    window.addEventListener('storage', handleStorage);
    window.addEventListener('megafixa-session-refreshed', handleSessionRefreshed);

    return () => {
      clearInterval(interval);
      window.removeEventListener('school_permissions_updated', handleResumeSync);
      window.removeEventListener('school_subscription_updated', handleResumeSync);
      window.removeEventListener('workspaceBindingChanged', handleWorkspaceSync);
      window.removeEventListener('focus', handleResumeSync);
      document.removeEventListener('visibilitychange', handleResumeSync);
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('megafixa-session-refreshed', handleSessionRefreshed);
    };
  }, [userId, userRole]);

  const selectedYear = (Array.isArray(years) && typeof years.find === 'function') ? years.find(y => y.id === selectedYearId) || null : null;

  return (
    <AuthContext.Provider value={{ 
      user, 
      loading, 
      schoolPlan, 
      schoolPlanDetails,
      years, 
      selectedYearId, 
      selectedYear,
      login, 
      logout, 
      refreshUser, 
      refreshPlan,
      fetchYears,
      setSelectedYearId
    }}>
      {loading && !isPublicUnblockedRoute() ? (
        <div className="min-h-screen w-full flex items-center justify-center bg-slate-50">
          <div className="flex flex-col items-center gap-3">
            <div className="w-10 h-10 border-4 border-[#013efb] border-t-transparent rounded-full animate-spin" />
            <p className="text-sm font-medium text-slate-500">Chargement en cours...</p>
          </div>
        </div>
      ) : (
        <>
          {children}
          {user && inactivityWarningSeconds !== null && (
            <div className="fixed bottom-4 right-4 left-4 sm:left-auto sm:max-w-md z-[9999] bg-slate-900 text-white px-4 py-3.5 rounded-2xl shadow-2xl border border-amber-400/40 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-bold text-amber-300">Inactivité détectée</p>
                <p className="text-xs text-slate-200 mt-0.5">
                  Déconnexion automatique dans <span className="font-bold text-white">{inactivityWarningSeconds}s</span>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  markUserActivity(true);
                  setInactivityWarningSeconds(null);
                }}
                className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs shrink-0 cursor-pointer transition-colors"
              >
                Rester connecté
              </button>
            </div>
          )}
        </>
      )}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface WorkspaceAuthConfig {
  supabaseConfigured: boolean;
  supabaseUrl: string | null;
  supabaseAnonKey: string | null;
  supabaseMisconfiguredReason?: 'secret_key_in_anon_env' | null;
  activeProvider: 'supabase' | 'firebase';
  firebaseAuthSettingsUrl: string | null;
}

export const SUPABASE_SECRET_KEY_ERROR_MESSAGE =
  "Clé secrète Supabase détectée dans le navigateur : remplacez SUPABASE_ANON_KEY (ou VITE_SUPABASE_ANON_KEY) sur le serveur par votre clé publique « Publishable / anon » (sb_publishable_… ou JWT avec rôle anon), jamais par la clé secrète sb_secret_… / service_role. Pensez également à régénérer la clé secrète exposée dans Supabase Dashboard.";

function isSupabaseSecretKey(rawKey: string | null | undefined): boolean {
  const key = (rawKey || '').trim();
  if (!key) return false;
  if (/^sb_secret_/i.test(key)) return true;
  if (key.startsWith('eyJ') && key.split('.').length === 3) {
    try {
      const base64 = key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
      const payload = JSON.parse(atob(padded));
      const role = String(payload?.role || '').toLowerCase();
      if (role === 'service_role' || role === 'supabase_admin') return true;
    } catch {
      // Ignore non-JWT decode issues
    }
  }
  return false;
}

export interface WorkspaceUser {
  uid?: string;
  email?: string | null;
  displayName?: string | null;
  photoURL?: string | null;
  provider?: 'supabase' | 'firebase';
}

// Strict in-memory storage adapter so OAuth tokens are never written to localStorage/sessionStorage
const memoryMap = new Map<string, string>();
const inMemoryStorage = {
  getItem: (key: string) => memoryMap.get(key) ?? null,
  setItem: (key: string, value: string) => {
    memoryMap.set(key, value);
  },
  removeItem: (key: string) => {
    memoryMap.delete(key);
  },
};

let cachedConfig: WorkspaceAuthConfig | null = null;
let configPromise: Promise<WorkspaceAuthConfig> | null = null;
let supabaseClient: SupabaseClient | null = null;
let supabaseClientKey = '';

function readViteSupabaseEnv(): { url: string | null; anonKey: string | null; rejectedSecret: boolean } {
  try {
    const env = (import.meta as any)?.env || {};
    const url = typeof env.VITE_SUPABASE_URL === 'string' && env.VITE_SUPABASE_URL.trim()
      ? env.VITE_SUPABASE_URL.trim()
      : null;
    const rawKey = typeof env.VITE_SUPABASE_ANON_KEY === 'string' && env.VITE_SUPABASE_ANON_KEY.trim()
      ? env.VITE_SUPABASE_ANON_KEY.trim()
      : null;
    if (rawKey && isSupabaseSecretKey(rawKey)) {
      return { url, anonKey: null, rejectedSecret: true };
    }
    return { url, anonKey: rawKey, rejectedSecret: false };
  } catch {
    return { url: null, anonKey: null, rejectedSecret: false };
  }
}

export async function loadWorkspaceAuthConfig(forceRefresh = false): Promise<WorkspaceAuthConfig> {
  if (cachedConfig && !forceRefresh) {
    return cachedConfig;
  }
  if (configPromise && !forceRefresh) {
    return configPromise;
  }

  configPromise = (async () => {
    const viteEnv = readViteSupabaseEnv();
    let url = viteEnv.url;
    let anonKey = viteEnv.anonKey;
    let misconfiguredReason: 'secret_key_in_anon_env' | null = viteEnv.rejectedSecret
      ? 'secret_key_in_anon_env'
      : null;
    let firebaseAuthSettingsUrl: string | null = null;

    let fetchedOk = false;
    try {
      const res = await fetch('/api/workspace/auth-config', { cache: 'no-store' });
      if (res.ok) {
        fetchedOk = true;
        const data = await res.json();
        if (data?.supabaseMisconfiguredReason === 'secret_key_in_anon_env') {
          misconfiguredReason = 'secret_key_in_anon_env';
          anonKey = null;
        } else if (data?.supabaseUrl && data?.supabaseAnonKey) {
          if (isSupabaseSecretKey(data.supabaseAnonKey)) {
            misconfiguredReason = 'secret_key_in_anon_env';
            anonKey = null;
          } else {
            url = data.supabaseUrl;
            anonKey = data.supabaseAnonKey;
            misconfiguredReason = null;
          }
        }
        if (typeof data?.firebaseAuthSettingsUrl === 'string' && data.firebaseAuthSettingsUrl) {
          firebaseAuthSettingsUrl = data.firebaseAuthSettingsUrl;
        }
      }
    } catch {
      // Fallback gracefully without permanently caching transient fetch failure
    }

    const supabaseConfigured = Boolean(url && anonKey && /^https?:\/\//i.test(url) && !isSupabaseSecretKey(anonKey));
    const resolvedConfig: WorkspaceAuthConfig = {
      supabaseConfigured,
      supabaseUrl: supabaseConfigured ? url : null,
      supabaseAnonKey: supabaseConfigured ? anonKey : null,
      supabaseMisconfiguredReason: supabaseConfigured ? null : misconfiguredReason,
      activeProvider: supabaseConfigured ? 'supabase' : 'firebase',
      firebaseAuthSettingsUrl,
    };
    if (fetchedOk || supabaseConfigured || misconfiguredReason) {
      cachedConfig = resolvedConfig;
    }
    return resolvedConfig;
  })();

  try {
    return await configPromise;
  } finally {
    configPromise = null;
  }
}

export function getCachedWorkspaceAuthConfig(): WorkspaceAuthConfig | null {
  return cachedConfig;
}

function getSupabaseClient(url: string, anonKey: string): SupabaseClient {
  if (isSupabaseSecretKey(anonKey)) {
    throw new Error(SUPABASE_SECRET_KEY_ERROR_MESSAGE);
  }
  const sig = `${url}|${anonKey}`;
  if (!supabaseClient || supabaseClientKey !== sig) {
    supabaseClient = createClient(url, anonKey, {
      auth: {
        flowType: 'implicit',
        detectSessionInUrl: false,
        persistSession: false,
        autoRefreshToken: false,
        storage: inMemoryStorage,
      },
    });
    supabaseClientKey = sig;
  }
  return supabaseClient;
}

/**
 * Parses a Supabase implicit OAuth callback hash strictly into memory,
 * fetches the user profile, and immediately removes tokens from the URL bar.
 */
export async function consumeSupabaseOAuthCallback(
  config: WorkspaceAuthConfig
): Promise<{ user: WorkspaceUser; accessToken: string } | null> {
  if (typeof window === 'undefined' || !config.supabaseUrl || !config.supabaseAnonKey) {
    return null;
  }

  const rawHash = window.location.hash || '';
  if (!rawHash || rawHash.length < 2) {
    return null;
  }

  const params = new URLSearchParams(rawHash.slice(1));
  const oauthError = params.get('error_description') || params.get('error');
  if (oauthError) {
    window.history.replaceState(null, document.title, window.location.pathname + window.location.search);
    throw new Error(`Erreur OAuth Supabase : ${decodeURIComponent(oauthError.replace(/\+/g, ' '))}`);
  }

  const supabaseAccessToken = params.get('access_token');
  const providerToken = params.get('provider_token');
  if (!supabaseAccessToken && !providerToken) {
    return null;
  }

  // Strip tokens from the URL bar immediately
  window.history.replaceState(null, document.title, window.location.pathname + window.location.search);

  if (!providerToken) {
    throw new Error(
      "Supabase a authentifié le compte, mais aucun jeton Google Workspace (provider_token) n'a été retourné. Vérifiez que le fournisseur Google est activé dans Supabase avec les autorisations Workspace."
    );
  }

  const client = getSupabaseClient(config.supabaseUrl, config.supabaseAnonKey);
  let user: WorkspaceUser = {
    email: null,
    displayName: 'Compte Google',
    photoURL: null,
    provider: 'supabase',
  };

  if (supabaseAccessToken) {
    try {
      const { data } = await client.auth.getUser(supabaseAccessToken);
      if (data?.user) {
        const meta = data.user.user_metadata || {};
        user = {
          uid: data.user.id,
          email: data.user.email || meta.email || null,
          displayName: meta.full_name || meta.name || data.user.email || 'Compte Google',
          photoURL: meta.avatar_url || meta.picture || null,
          provider: 'supabase',
        };
      }
    } catch {
      // Fallback to Google userinfo endpoint using the in-memory provider token
    }
  }

  if (!user.email) {
    try {
      const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${providerToken}` },
      });
      if (profileRes.ok) {
        const profile = await profileRes.json();
        user = {
          uid: profile.sub || user.uid,
          email: profile.email || null,
          displayName: profile.name || profile.email || 'Compte Google',
          photoURL: profile.picture || null,
          provider: 'supabase',
        };
      }
    } catch {
      // Keep default user label if profile fetch fails
    }
  }

  return { user, accessToken: providerToken };
}

export async function signInWithSupabaseGoogle(
  scopes: string[],
  redirectTo?: string,
  options?: { loginHint?: string; forceSelectAccount?: boolean }
): Promise<void> {
  const config = await loadWorkspaceAuthConfig();
  if (config.supabaseMisconfiguredReason === 'secret_key_in_anon_env') {
    throw new Error(SUPABASE_SECRET_KEY_ERROR_MESSAGE);
  }
  if (!config.supabaseUrl || !config.supabaseAnonKey) {
    throw new Error(
      "Supabase Auth n'est pas configuré sur le serveur (SUPABASE_URL et SUPABASE_ANON_KEY manquants)."
    );
  }

  const client = getSupabaseClient(config.supabaseUrl, config.supabaseAnonKey);
  const targetRedirect =
    redirectTo ||
    (typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}${window.location.search}`
      : undefined);

  const loginHint = options?.loginHint?.trim();
  const queryParams: Record<string, string> = {
    access_type: 'offline',
  };
  if (loginHint) {
    queryParams.login_hint = loginHint;
  }
  if (!loginHint || options?.forceSelectAccount) {
    queryParams.prompt = 'select_account';
  }

  const { data, error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: {
      scopes: scopes.join(' '),
      redirectTo: targetRedirect,
      queryParams,
      skipBrowserRedirect: true,
    },
  });

  if (error) {
    if (/forbidden use of secret api key/i.test(error.message || '')) {
      throw new Error(SUPABASE_SECRET_KEY_ERROR_MESSAGE);
    }
    throw new Error(error.message || 'Échec de la connexion Google via Supabase.');
  }

  if (!data?.url) {
    throw new Error("Impossible d'obtenir l'URL d'authentification Supabase Google.");
  }

  window.location.assign(data.url);
}

export async function signOutSupabaseWorkspace(): Promise<void> {
  memoryMap.clear();
  if (supabaseClient) {
    try {
      await supabaseClient.auth.signOut({ scope: 'local' });
    } catch {
      // ignore sign out errors
    }
  }
}

/**
 * Parses a Supabase implicit OAuth callback hash for basic sign-in / account linking
 * (does not require Google Workspace provider_token). Strips tokens from URL immediately.
 */
export async function consumeSupabaseLoginCallback(
  config: WorkspaceAuthConfig
): Promise<{ user: WorkspaceUser; supabaseAccessToken: string } | null> {
  if (typeof window === 'undefined' || !config.supabaseUrl || !config.supabaseAnonKey) {
    return null;
  }

  const rawHash = window.location.hash || '';
  if (!rawHash || rawHash.length < 2) {
    return null;
  }

  const params = new URLSearchParams(rawHash.slice(1));
  const oauthError = params.get('error_description') || params.get('error');
  if (oauthError) {
    window.history.replaceState(null, document.title, window.location.pathname + window.location.search);
    throw new Error(`Erreur OAuth Supabase : ${decodeURIComponent(oauthError.replace(/\+/g, ' '))}`);
  }

  const supabaseAccessToken = params.get('access_token');
  if (!supabaseAccessToken) {
    return null;
  }

  window.history.replaceState(null, document.title, window.location.pathname + window.location.search);

  const client = getSupabaseClient(config.supabaseUrl, config.supabaseAnonKey);
  const { data, error } = await client.auth.getUser(supabaseAccessToken);
  if (error || !data?.user?.email) {
    if (/forbidden use of secret api key/i.test(error?.message || '')) {
      throw new Error(SUPABASE_SECRET_KEY_ERROR_MESSAGE);
    }
    throw new Error(error?.message || "Impossible de vérifier la session Google via Supabase.");
  }

  const meta = data.user.user_metadata || {};
  return {
    supabaseAccessToken,
    user: {
      uid: data.user.id,
      email: data.user.email,
      displayName: meta.full_name || meta.name || data.user.email.split('@')[0],
      photoURL: meta.avatar_url || meta.picture || null,
      provider: 'supabase',
    },
  };
}

export async function signInWithSupabaseGoogleLogin(redirectTo?: string): Promise<void> {
  await signInWithSupabaseGoogle(['openid', 'email', 'profile'], redirectTo);
}

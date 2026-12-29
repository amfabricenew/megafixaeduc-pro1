import {
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  User
} from 'firebase/auth';
import { auth } from './firebase';
import {
  loadWorkspaceAuthConfig,
  getCachedWorkspaceAuthConfig,
  consumeSupabaseOAuthCallback,
  signInWithSupabaseGoogle,
  signOutSupabaseWorkspace,
  SUPABASE_SECRET_KEY_ERROR_MESSAGE,
  type WorkspaceUser,
} from './supabase-auth';
import { apiFetch } from '../utils/api';

export interface SchoolWorkspaceBinding {
  schoolId?: number;
  schoolName?: string;
  schoolEmail: string;
  aiEmail?: string;
  boundWorkspaceEmail: string;
  connectedAt: string | null;
  defaultLoginEmail: string;
  isBound: boolean;
  emailChanged?: boolean;
}

export const fetchSchoolWorkspaceBinding = async (): Promise<SchoolWorkspaceBinding | null> => {
  try {
    const res = await apiFetch('/api/workspace/school-binding', { cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json();
    return {
      schoolId: data?.schoolId,
      schoolName: data?.schoolName || '',
      schoolEmail: String(data?.schoolEmail || '').trim(),
      aiEmail: String(data?.aiEmail || '').trim(),
      boundWorkspaceEmail: String(data?.boundWorkspaceEmail || '').trim(),
      connectedAt: data?.connectedAt || null,
      defaultLoginEmail: String(data?.defaultLoginEmail || '').trim(),
      isBound: Boolean(data?.isBound),
      emailChanged: Boolean(data?.emailChanged),
    };
  } catch {
    return null;
  }
};

export const saveSchoolWorkspaceBinding = async (email: string): Promise<SchoolWorkspaceBinding | null> => {
  try {
    const res = await apiFetch('/api/workspace/school-binding', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'bind', email: email.trim() }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return {
      schoolEmail: String(data?.schoolEmail || '').trim(),
      boundWorkspaceEmail: String(data?.boundWorkspaceEmail || email).trim(),
      connectedAt: data?.connectedAt || null,
      defaultLoginEmail: String(data?.schoolEmail || data?.boundWorkspaceEmail || email).trim(),
      isBound: Boolean(data?.isBound),
    };
  } catch {
    return null;
  }
};

export const clearSchoolWorkspaceBinding = async (): Promise<void> => {
  try {
    await apiFetch('/api/workspace/school-binding', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'disconnect' }),
    });
  } catch {
    // non-fatal
  }
};

export const buildWorkspaceGoogleProvider = (loginHint?: string, forceSelectAccount = false): GoogleAuthProvider => {
  const p = new GoogleAuthProvider();
  const params: Record<string, string> = {};
  const trimmedHint = loginHint?.trim();
  if (trimmedHint) {
    params.login_hint = trimmedHint;
  }
  if (!trimmedHint || forceSelectAccount) {
    params.prompt = 'select_account';
  }
  p.setCustomParameters(params);
  WORKSPACE_SCOPES.forEach(scope => p.addScope(scope));
  return p;
};

export type { WorkspaceUser };

export const WORKSPACE_SCOPES = [
  'https://mail.google.com/',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.compose',
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.modify',
  'https://www.googleapis.com/auth/gmail.labels',
  'https://www.googleapis.com/auth/calendar',
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/tasks',
  'https://www.googleapis.com/auth/documents',
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/drive.file',
];

const provider = new GoogleAuthProvider();
provider.setCustomParameters({
  prompt: 'select_account'
});
WORKSPACE_SCOPES.forEach(scope => provider.addScope(scope));

// In-memory token & user caching (MANDATORY per Workspace Integration Skill)
let cachedAccessToken: string | null = null;
let cachedWorkspaceUser: WorkspaceUser | null = null;
let isSigningIn = false;

export const isUnauthorizedDomainError = (err: any): boolean => {
  const code = String(err?.code || '');
  const msg = String(err?.message || err || '');
  return code === 'auth/unauthorized-domain' || msg.includes('auth/unauthorized-domain') || msg.includes('unauthorized-domain');
};

export const getWorkspaceFirebaseSettingsUrl = (): string => {
  return (
    getCachedWorkspaceAuthConfig()?.firebaseAuthSettingsUrl ||
    'https://console.firebase.google.com/project/chrome-pride-dh7sp/authentication/settings'
  );
};

export const toWorkspaceUser = (user: User): WorkspaceUser => ({
  uid: user.uid,
  email: user.email,
  displayName: user.displayName,
  photoURL: user.photoURL,
  provider: 'firebase',
});

export class WorkspaceApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'WorkspaceApiError';
    this.status = status;
  }
}

const authExpiredListeners = new Set<() => void>();

export const onWorkspaceAuthExpired = (listener: () => void): (() => void) => {
  authExpiredListeners.add(listener);
  return () => {
    authExpiredListeners.delete(listener);
  };
};

export const notifyWorkspaceAuthExpired = () => {
  cachedAccessToken = null;
  cachedWorkspaceUser = null;
  authExpiredListeners.forEach((cb) => {
    try {
      cb();
    } catch {
      // ignore listener errors
    }
  });
};

export const handleGoogleApiError = async (res: Response, context: string): Promise<never> => {
  let detail = '';
  try {
    const raw = await res.text();
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        detail = parsed?.error?.message || parsed?.error_description || raw;
      } catch {
        detail = raw;
      }
    }
  } catch {
    detail = '';
  }

  if (res.status === 401) {
    notifyWorkspaceAuthExpired();
    throw new WorkspaceApiError(
      'Votre session Google Workspace a expiré. Veuillez vous reconnecter avec Google.',
      401
    );
  }

  if (res.status === 403) {
    throw new WorkspaceApiError(
      `Accès refusé pour ${context} (403). Vérifiez les autorisations accordées à votre compte Google${detail ? ` : ${detail}` : '.'}`,
      403
    );
  }

  throw new WorkspaceApiError(
    `Erreur ${context} (${res.status})${detail ? ` : ${detail}` : ''}`,
    res.status
  );
};

// Initialize auth state listener. Call this on app load.
export const initWorkspaceAuth = (
  onAuthSuccess?: (user: WorkspaceUser, token: string) => void,
  onAuthFailure?: (notice?: string) => void
) => {
  let cancelled = false;
  let firebaseUnsub: (() => void) | null = null;

  (async () => {
    const config = await loadWorkspaceAuthConfig();
    if (cancelled) return;

    if (config.activeProvider === 'supabase') {
      try {
        const callbackRes = await consumeSupabaseOAuthCallback(config);
        if (cancelled) return;
        if (callbackRes) {
          cachedAccessToken = callbackRes.accessToken;
          cachedWorkspaceUser = callbackRes.user;
          if (onAuthSuccess) onAuthSuccess(callbackRes.user, callbackRes.accessToken);
          return;
        }
      } catch (err: any) {
        if (cancelled) return;
        cachedAccessToken = null;
        cachedWorkspaceUser = null;
        if (onAuthFailure) onAuthFailure(err?.message || 'Erreur lors de la connexion Google via Supabase.');
        return;
      }

      if (cachedAccessToken && cachedWorkspaceUser) {
        if (onAuthSuccess) onAuthSuccess(cachedWorkspaceUser, cachedAccessToken);
      } else {
        if (onAuthFailure) onAuthFailure();
      }
      return;
    }

    // Default: Firebase Auth (AI Studio native OAuth flow)
    getRedirectResult(auth)
      .then((result) => {
        if (cancelled) return;
        if (result) {
          const credential = GoogleAuthProvider.credentialFromResult(result);
          if (credential?.accessToken) {
            cachedAccessToken = credential.accessToken;
            cachedWorkspaceUser = toWorkspaceUser(result.user);
            if (onAuthSuccess) onAuthSuccess(cachedWorkspaceUser, cachedAccessToken);
          }
        }
      })
      .catch((err) => {
        if (cancelled) return;
        if (err?.code !== 'auth/popup-closed-by-user' && err?.code !== 'auth/popup-blocked') {
          console.warn('[Google Workspace] Redirect auth check notice:', err?.message || err);
        }
      });

    firebaseUnsub = onAuthStateChanged(auth, async (user: User | null) => {
      if (cancelled) return;
      if (user) {
        if (cachedAccessToken) {
          cachedWorkspaceUser = toWorkspaceUser(user);
          if (onAuthSuccess) onAuthSuccess(cachedWorkspaceUser, cachedAccessToken);
        } else if (!isSigningIn) {
          cachedAccessToken = null;
          cachedWorkspaceUser = null;
          if (onAuthFailure) onAuthFailure();
        }
      } else {
        cachedAccessToken = null;
        cachedWorkspaceUser = null;
        if (onAuthFailure) onAuthFailure();
      }
    });
  })();

  return () => {
    cancelled = true;
    if (firebaseUnsub) firebaseUnsub();
  };
};

export const connectWorkspace = async (
  preferRedirect = false,
  options?: { loginHint?: string; forceSelectAccount?: boolean }
): Promise<{ user: WorkspaceUser; accessToken: string }> => {
  try {
    isSigningIn = true;
    const config = await loadWorkspaceAuthConfig(true);
    const resolvedHint = options?.loginHint?.trim() || undefined;

    if (config.supabaseMisconfiguredReason === 'secret_key_in_anon_env') {
      throw new Error(SUPABASE_SECRET_KEY_ERROR_MESSAGE);
    }
    if (config.activeProvider === 'supabase') {
      await signInWithSupabaseGoogle(WORKSPACE_SCOPES, undefined, {
        loginHint: resolvedHint,
        forceSelectAccount: options?.forceSelectAccount,
      });
      return new Promise<{ user: WorkspaceUser; accessToken: string }>(() => {});
    }

    const activeProvider = buildWorkspaceGoogleProvider(resolvedHint, options?.forceSelectAccount);

    if (preferRedirect === true) {
      await signInWithRedirect(auth, activeProvider);
      return new Promise<{ user: WorkspaceUser; accessToken: string }>(() => {});
    }

    const result = await signInWithPopup(auth, activeProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error("Impossible d'obtenir le jeton d'accès Google Workspace.");
    }
    cachedAccessToken = credential.accessToken;
    cachedWorkspaceUser = toWorkspaceUser(result.user);
    return { user: cachedWorkspaceUser, accessToken: cachedAccessToken };
  } catch (error: any) {
    if (error?.code === 'auth/popup-closed-by-user' || error?.message?.includes('popup-closed-by-user')) {
      console.info('[Google Workspace Auth] La fenêtre contextuelle a été fermée par l’utilisateur.');
    } else if (error?.code === 'auth/popup-blocked' || error?.message?.includes('popup-blocked')) {
      console.warn('[Google Workspace Auth] La fenêtre pop-up a été bloquée par le navigateur.');
    } else if (!isUnauthorizedDomainError(error)) {
      console.error('[Google Workspace Auth Error]', error);
    }
    throw error;
  } finally {
    isSigningIn = false;
  }
};

export const getWorkspaceAccessToken = (): string | null => {
  return cachedAccessToken;
};

export const setWorkspaceAccessToken = (token: string | null) => {
  cachedAccessToken = token;
  if (!token) {
    cachedWorkspaceUser = null;
  }
};

export const disconnectWorkspace = async () => {
  cachedAccessToken = null;
  cachedWorkspaceUser = null;
  await signOutSupabaseWorkspace();
  try {
    await auth.signOut();
  } catch {
    // ignore signOut errors
  }
};

/* =========================================================================
   1. GOOGLE CALENDAR API
   ========================================================================= */

export interface CalendarEvent {
  id: string;
  summary: string;
  description?: string;
  location?: string;
  start: { dateTime?: string; date?: string };
  end: { dateTime?: string; date?: string };
  htmlLink?: string;
  status?: string;
}

export async function listCalendarEvents(options: {
  timeMin?: string;
  timeMax?: string;
  maxResults?: number;
} = {}): Promise<CalendarEvent[]> {
  const token = getWorkspaceAccessToken();
  if (!token) throw new Error("Veuillez connecter votre compte Google Workspace.");

  const {
    timeMin = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
    maxResults = 50
  } = options;

  let url = `https://www.googleapis.com/calendar/v3/calendars/primary/events?singleEvents=true&orderBy=startTime&timeMin=${encodeURIComponent(timeMin)}&maxResults=${maxResults}`;
  if (options.timeMax) {
    url += `&timeMax=${encodeURIComponent(options.timeMax)}`;
  }

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  });

  if (!res.ok) {
    await handleGoogleApiError(res, 'Google Calendar');
  }

  const data = await res.json();
  return (data.items || []).map((item: any) => ({
    id: item.id,
    summary: item.summary || '(Événement sans titre)',
    description: item.description,
    location: item.location,
    start: item.start || {},
    end: item.end || {},
    htmlLink: item.htmlLink,
    status: item.status
  }));
}

export async function createCalendarEvent(event: {
  summary: string;
  description?: string;
  location?: string;
  startDateTime: string; // ISO string
  endDateTime: string;   // ISO string
}): Promise<CalendarEvent> {
  const token = getWorkspaceAccessToken();
  if (!token) throw new Error("Veuillez connecter votre compte Google Workspace.");

  const payload = {
    summary: event.summary,
    description: event.description,
    location: event.location,
    start: {
      dateTime: event.startDateTime,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
    },
    end: {
      dateTime: event.endDateTime,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
    }
  };

  const res = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    await handleGoogleApiError(res, "la création de l'événement Calendar");
  }

  return await res.json();
}

export async function deleteCalendarEvent(eventId: string): Promise<void> {
  const token = getWorkspaceAccessToken();
  if (!token) throw new Error("Veuillez connecter votre compte Google Workspace.");

  const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` }
  });

  if (!res.ok && res.status !== 404) {
    await handleGoogleApiError(res, "la suppression de l'événement Calendar");
  }
}

/* =========================================================================
   2. GOOGLE TASKS API
   ========================================================================= */

export interface GoogleTaskList {
  id: string;
  title: string;
  updated?: string;
}

export interface GoogleTaskItem {
  id: string;
  title: string;
  notes?: string;
  status: 'needsAction' | 'completed';
  due?: string;
  updated?: string;
}

export async function listTaskLists(): Promise<GoogleTaskList[]> {
  const token = getWorkspaceAccessToken();
  if (!token) throw new Error("Veuillez connecter votre compte Google Workspace.");

  const res = await fetch('https://tasks.googleapis.com/tasks/v1/users/@me/lists', {
    headers: { Authorization: `Bearer ${token}` }
  });

  if (!res.ok) {
    await handleGoogleApiError(res, 'Google Tasks (listes)');
  }

  const data = await res.json();
  return data.items || [];
}

export async function listTasks(taskListId: string = '@default'): Promise<GoogleTaskItem[]> {
  const token = getWorkspaceAccessToken();
  if (!token) throw new Error("Veuillez connecter votre compte Google Workspace.");

  const res = await fetch(`https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(taskListId)}/tasks?showCompleted=true&showHidden=true`, {
    headers: { Authorization: `Bearer ${token}` }
  });

  if (!res.ok) {
    await handleGoogleApiError(res, 'Google Tasks');
  }

  const data = await res.json();
  return (data.items || []).map((t: any) => ({
    id: t.id,
    title: t.title || '(Tâche sans titre)',
    notes: t.notes,
    status: t.status === 'completed' ? 'completed' : 'needsAction',
    due: t.due,
    updated: t.updated
  }));
}

export async function createGoogleTask(taskListId: string = '@default', task: {
  title: string;
  notes?: string;
  due?: string; // ISO date format e.g. YYYY-MM-DDT00:00:00.000Z
}): Promise<GoogleTaskItem> {
  const token = getWorkspaceAccessToken();
  if (!token) throw new Error("Veuillez connecter votre compte Google Workspace.");

  const res = await fetch(`https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(taskListId)}/tasks`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      title: task.title,
      notes: task.notes,
      due: task.due
    })
  });

  if (!res.ok) {
    await handleGoogleApiError(res, 'la création Google Tasks');
  }

  return await res.json();
}

export async function updateGoogleTaskStatus(
  taskListId: string = '@default',
  taskId: string,
  completed: boolean
): Promise<GoogleTaskItem> {
  const token = getWorkspaceAccessToken();
  if (!token) throw new Error("Veuillez connecter votre compte Google Workspace.");

  const res = await fetch(`https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(taskListId)}/tasks/${encodeURIComponent(taskId)}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      status: completed ? 'completed' : 'needsAction'
    })
  });

  if (!res.ok) {
    await handleGoogleApiError(res, 'la mise à jour Google Tasks');
  }

  return await res.json();
}

export async function deleteGoogleTask(taskListId: string = '@default', taskId: string): Promise<void> {
  const token = getWorkspaceAccessToken();
  if (!token) throw new Error("Veuillez connecter votre compte Google Workspace.");

  const res = await fetch(`https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(taskListId)}/tasks/${encodeURIComponent(taskId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` }
  });

  if (!res.ok && res.status !== 404) {
    await handleGoogleApiError(res, 'la suppression Google Tasks');
  }
}

/* =========================================================================
   3. GOOGLE DOCS API & DRIVE
   ========================================================================= */

export interface GoogleDriveDocFile {
  id: string;
  name: string;
  createdTime?: string;
  modifiedTime?: string;
  webViewLink?: string;
  iconLink?: string;
}

export async function listGoogleDocs(): Promise<GoogleDriveDocFile[]> {
  const token = getWorkspaceAccessToken();
  if (!token) throw new Error("Veuillez connecter votre compte Google Workspace.");

  const q = encodeURIComponent("mimeType='application/vnd.google-apps.document' and trashed=false");
  const url = `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,createdTime,modifiedTime,webViewLink,iconLink)&orderBy=modifiedTime desc&pageSize=25`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  });

  if (!res.ok) {
    await handleGoogleApiError(res, 'Google Docs (liste)');
  }

  const data = await res.json();
  return data.files || [];
}

export async function createGoogleDocWithTemplate(title: string, bodyContent: string): Promise<{
  documentId: string;
  title: string;
  webViewLink: string;
}> {
  const token = getWorkspaceAccessToken();
  if (!token) throw new Error("Veuillez connecter votre compte Google Workspace.");

  // 1. Create document
  const createRes = await fetch('https://docs.googleapis.com/v1/documents', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ title })
  });

  if (!createRes.ok) {
    await handleGoogleApiError(createRes, 'la création Google Docs');
  }

  const doc = await createRes.json();
  const documentId = doc.documentId;

  // 2. Insert initial formatted text into document if provided
  if (bodyContent && bodyContent.trim().length > 0) {
    const updateRes = await fetch(`https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}:batchUpdate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        requests: [
          {
            insertText: {
              location: { index: 1 },
              text: `${bodyContent}\n`
            }
          }
        ]
      })
    });
    if (!updateRes.ok) {
      await handleGoogleApiError(updateRes, "l'insertion du texte Google Docs");
    }
  }

  return {
    documentId,
    title,
    webViewLink: `https://docs.google.com/document/d/${documentId}/edit`
  };
}

/* =========================================================================
   4. GOOGLE SHEETS API & DRIVE
   ========================================================================= */

export interface GoogleDriveSheetFile {
  id: string;
  name: string;
  createdTime?: string;
  modifiedTime?: string;
  webViewLink?: string;
  iconLink?: string;
}

export async function listGoogleSheets(): Promise<GoogleDriveSheetFile[]> {
  const token = getWorkspaceAccessToken();
  if (!token) throw new Error("Veuillez connecter votre compte Google Workspace.");

  const q = encodeURIComponent("mimeType='application/vnd.google-apps.spreadsheet' and trashed=false");
  const url = `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,createdTime,modifiedTime,webViewLink,iconLink)&orderBy=modifiedTime desc&pageSize=25`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  });

  if (!res.ok) {
    await handleGoogleApiError(res, 'Google Sheets (liste)');
  }

  const data = await res.json();
  return data.files || [];
}

export async function createGoogleSpreadsheetWithData(
  title: string,
  headers: string[],
  rows: (string | number | null | undefined)[][]
): Promise<{
  spreadsheetId: string;
  spreadsheetUrl: string;
}> {
  const token = getWorkspaceAccessToken();
  if (!token) throw new Error("Veuillez connecter votre compte Google Workspace.");

  // 1. Create Spreadsheet
  const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      properties: { title }
    })
  });

  if (!createRes.ok) {
    await handleGoogleApiError(createRes, 'la création Google Sheets');
  }

  const sheetData = await createRes.json();
  const spreadsheetId = sheetData.spreadsheetId;
  const spreadsheetUrl = sheetData.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;
  const firstSheetTitle: string = sheetData.sheets?.[0]?.properties?.title || 'Sheet1';
  const targetRange = `'${firstSheetTitle.replace(/'/g, "''")}'!A1`;

  // 2. Populate Header & Rows
  const values = [
    headers,
    ...rows.map(row => row.map(cell => cell === null || cell === undefined ? '' : String(cell)))
  ];

  if (values.length > 0) {
    const updateRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(targetRange)}?valueInputOption=USER_ENTERED`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          values
        })
      }
    );

    if (!updateRes.ok) {
      await handleGoogleApiError(updateRes, "l'écriture des données Google Sheets");
    }
  }

  return {
    spreadsheetId,
    spreadsheetUrl
  };
}

export async function readSpreadsheetValues(spreadsheetId: string, range: string = 'A1:Z100'): Promise<{
  values: string[][];
}> {
  const token = getWorkspaceAccessToken();
  if (!token) throw new Error("Veuillez connecter votre compte Google Workspace.");

  const res = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}`, {
    headers: { Authorization: `Bearer ${token}` }
  });

  if (!res.ok) {
    await handleGoogleApiError(res, 'la lecture Google Sheets');
  }

  const data = await res.json();
  return { values: data.values || [] };
}

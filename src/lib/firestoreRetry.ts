import {
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  type DocumentReference,
  type DocumentSnapshot,
  type DocumentData,
  type Query,
  type QuerySnapshot,
  type SetOptions,
  type UpdateData,
  type WithFieldValue,
  type Unsubscribe,
  type FirestoreError,
} from 'firebase/firestore';

export interface FirestoreRetryOptions {
  /** Maximum number of retry attempts after the initial try (default: 4, i.e. 5 total attempts) */
  maxRetries?: number;
  /** Initial backoff delay in ms for generic transient errors (default: 500) */
  baseDelayMs?: number;
  /** Initial backoff delay in ms when rate-limited / 429 (default: 1500) */
  rateLimitBaseDelayMs?: number;
  /** Exponential growth factor (default: 2) */
  factor?: number;
  /** Maximum backoff delay cap in ms (default: 20000) */
  maxDelayMs?: number;
  /** Optional label for diagnostics */
  operationName?: string;
  /** Optional abort signal */
  signal?: AbortSignal;
  /** Optional hook invoked before each retry sleep */
  onRetry?: (info: {
    attempt: number;
    maxRetries: number;
    delayMs: number;
    isRateLimit: boolean;
    error: unknown;
  }) => void;
}

export interface SnapshotRetryOptions {
  /** Maximum consecutive transient re-subscribe attempts before invoking onError (default: 6) */
  maxRetries?: number;
  baseDelayMs?: number;
  rateLimitBaseDelayMs?: number;
  maxDelayMs?: number;
  operationName?: string;
}

const DEFAULT_MAX_RETRIES = 4;
const DEFAULT_BASE_DELAY_MS = 500;
const DEFAULT_RATE_LIMIT_BASE_DELAY_MS = 1500;
const DEFAULT_FACTOR = 2;
const DEFAULT_MAX_DELAY_MS = 20000;
const MAX_COOLDOWN_MS = 30000;
const MAX_CONCURRENT_OPS = 4;
const MIN_OP_GAP_MS = 25;

let firestoreRateLimitedUntil = 0;
let activeOpsCount = 0;
let lastOpStartedAt = 0;
const waitQueue: Array<() => void> = [];

function extractErrorFields(error: unknown): {
  code: string;
  message: string;
  status: number | null;
  retryAfterMs: number | null;
} {
  if (!error || typeof error !== 'object') {
    const msg = String(error ?? '');
    return {
      code: '',
      message: msg,
      status: msg.includes('429') ? 429 : null,
      retryAfterMs: null,
    };
  }

  const errObj = error as Record<string, any>;
  const code = String(errObj.code || errObj.cause?.code || '').toLowerCase();
  const message = String(errObj.message || errObj.cause?.message || String(error));
  const rawStatus = errObj.status ?? errObj.httpStatus ?? errObj.statusCode ?? errObj.cause?.status;
  const status = typeof rawStatus === 'number' && Number.isFinite(rawStatus) ? rawStatus : null;

  let retryAfterMs: number | null = null;
  const rawRetryAfter = errObj.retryAfterMs ?? errObj.retryAfter ?? errObj.customData?.retryAfter;
  if (typeof rawRetryAfter === 'number' && Number.isFinite(rawRetryAfter) && rawRetryAfter > 0) {
    retryAfterMs = rawRetryAfter > 1000 ? rawRetryAfter : rawRetryAfter * 1000;
  } else if (typeof rawRetryAfter === 'string') {
    const secs = Number(rawRetryAfter);
    if (Number.isFinite(secs) && secs > 0) {
      retryAfterMs = secs * 1000;
    }
  } else {
    const retryMatch = message.match(/retry[-_\s]?after[:=\s]+(\d+(?:\.\d+)?)/i);
    if (retryMatch) {
      const parsed = Number(retryMatch[1]);
      if (Number.isFinite(parsed) && parsed > 0) {
        retryAfterMs = parsed * 1000;
      }
    }
  }

  return { code, message, status, retryAfterMs };
}

const NON_TRANSIENT_CODES = new Set([
  'permission-denied',
  'unauthenticated',
  'not-found',
  'invalid-argument',
  'already-exists',
  'failed-precondition',
  'out-of-range',
  'unimplemented',
]);

export function isFirestoreRateLimitError(error: unknown): boolean {
  const { code, message, status } = extractErrorFields(error);
  if (status === 429) return true;
  if (
    code === 'resource-exhausted' ||
    code === 'too-many-requests' ||
    code === '429' ||
    code.includes('resource-exhausted') ||
    code.includes('too-many-requests')
  ) {
    return true;
  }
  return /too many requests|resource[-_\s]?exhausted|quota exceeded|rate[-_\s]?limit|http\s*429|\b429\b/i.test(
    message
  );
}

export function isFirestoreTransientError(error: unknown): boolean {
  if (isFirestoreRateLimitError(error)) return true;
  const { code, message, status } = extractErrorFields(error);

  if (NON_TRANSIENT_CODES.has(code)) {
    return false;
  }
  if (/missing or insufficient permissions/i.test(message)) {
    return false;
  }

  if (status !== null && (status === 408 || status === 500 || status === 502 || status === 503 || status === 504)) {
    return true;
  }

  if (
    code === 'unavailable' ||
    code === 'deadline-exceeded' ||
    code === 'aborted' ||
    code === 'cancelled' ||
    code === 'internal' ||
    code === 'unknown' ||
    code === 'network-request-failed'
  ) {
    return true;
  }

  return /unavailable|deadline[-_\s]?exceeded|timed out|timeout|network|failed to fetch|connection reset|econnreset|etimedout|transport errored|temporarily|try again|could not reach cloud firestore|\b(502|503|504)\b/i.test(
    message
  );
}

export function getFirestoreCooldownRemainingMs(): number {
  return Math.max(0, firestoreRateLimitedUntil - Date.now());
}

export function extendFirestoreCooldown(durationMs: number): void {
  const safeDuration = Math.min(MAX_COOLDOWN_MS, Math.max(0, Math.round(durationMs)));
  const target = Date.now() + safeDuration;
  if (target > firestoreRateLimitedUntil) {
    firestoreRateLimitedUntil = target;
  }
}

export function resetFirestoreCooldownForTests(): void {
  firestoreRateLimitedUntil = 0;
}

export function computeExponentialBackoffMs(
  attempt: number,
  options: Pick<
    FirestoreRetryOptions,
    'baseDelayMs' | 'rateLimitBaseDelayMs' | 'factor' | 'maxDelayMs'
  > & { isRateLimit?: boolean; retryAfterMs?: number | null } = {}
): number {
  const isRateLimit = Boolean(options.isRateLimit);
  const base = isRateLimit
    ? (options.rateLimitBaseDelayMs ?? DEFAULT_RATE_LIMIT_BASE_DELAY_MS)
    : (options.baseDelayMs ?? DEFAULT_BASE_DELAY_MS);
  const factor = options.factor ?? DEFAULT_FACTOR;
  const maxDelay = options.maxDelayMs ?? DEFAULT_MAX_DELAY_MS;

  const rawExponential = base * Math.pow(factor, Math.max(0, attempt));
  const capped = Math.min(maxDelay, rawExponential);
  // Equal/bounded jitter (50%..100% of exponential cap) prevents thundering herds while preserving meaningful backoff
  let jittered = Math.round(capped * (0.5 + Math.random() * 0.5));

  if (options.retryAfterMs && options.retryAfterMs > jittered) {
    jittered = Math.min(maxDelay, Math.round(options.retryAfterMs));
  }
  return Math.max(100, jittered);
}

function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) {
    if (signal?.aborted) {
      return Promise.reject(new DOMException('Aborted', 'AbortError'));
    }
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      if (signal && onAbort) {
        signal.removeEventListener('abort', onAbort);
      }
      resolve();
    }, ms);

    const onAbort = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };

    if (signal) {
      signal.addEventListener('abort', onAbort, { once: true });
    }
  });
}

async function acquireConcurrencySlot(signal?: AbortSignal): Promise<() => void> {
  while (activeOpsCount >= MAX_CONCURRENT_OPS) {
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    await new Promise<void>((resolve) => {
      waitQueue.push(resolve);
    });
  }
  activeOpsCount++;
  const now = Date.now();
  const elapsed = now - lastOpStartedAt;
  if (elapsed < MIN_OP_GAP_MS) {
    lastOpStartedAt = now + (MIN_OP_GAP_MS - elapsed);
    await sleepWithAbort(MIN_OP_GAP_MS - elapsed, signal).catch((err) => {
      releaseConcurrencySlot();
      throw err;
    });
  } else {
    lastOpStartedAt = now;
  }

  let released = false;
  return () => {
    if (released) return;
    released = true;
    releaseConcurrencySlot();
  };
}

function releaseConcurrencySlot(): void {
  activeOpsCount = Math.max(0, activeOpsCount - 1);
  const next = waitQueue.shift();
  if (next) next();
}

/**
 * Executes a Firestore asynchronous operation with shared concurrency throttling,
 * global rate-limit cooldown coordination, and exponential backoff with jitter.
 */
export async function withFirestoreRetry<T>(
  operation: () => Promise<T>,
  options: FirestoreRetryOptions = {}
): Promise<T> {
  const maxRetries = Math.max(0, options.maxRetries ?? DEFAULT_MAX_RETRIES);
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (options.signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    const cooldownRemaining = getFirestoreCooldownRemainingMs();
    if (cooldownRemaining > 0) {
      const jitterWait = cooldownRemaining + Math.round(Math.random() * 250);
      await sleepWithAbort(jitterWait, options.signal);
    }

    const release = await acquireConcurrencySlot(options.signal);
    try {
      const result = await operation();
      release();
      return result;
    } catch (error) {
      release();
      lastError = error;

      const isRateLimit = isFirestoreRateLimitError(error);
      const isTransient = isRateLimit || isFirestoreTransientError(error);

      if (!isTransient || attempt >= maxRetries) {
        throw error;
      }

      const { retryAfterMs } = extractErrorFields(error);
      const delayMs = computeExponentialBackoffMs(attempt, {
        baseDelayMs: options.baseDelayMs,
        rateLimitBaseDelayMs: options.rateLimitBaseDelayMs,
        factor: options.factor,
        maxDelayMs: options.maxDelayMs,
        isRateLimit,
        retryAfterMs,
      });

      if (isRateLimit) {
        extendFirestoreCooldown(delayMs);
      }

      if (options.onRetry) {
        options.onRetry({
          attempt: attempt + 1,
          maxRetries,
          delayMs,
          isRateLimit,
          error,
        });
      } else if (typeof console !== 'undefined') {
        const label = options.operationName ? ` (${options.operationName})` : '';
        console.warn(
          `[FirestoreRetry]${label} ${isRateLimit ? '429/rate-limit' : 'transient error'} on attempt ${
            attempt + 1
          }/${maxRetries + 1}; retrying in ${delayMs}ms`
        );
      }

      await sleepWithAbort(delayMs, options.signal);
    }
  }

  throw lastError;
}

export function firestoreGetDoc<AppModelType = DocumentData, DbModelType extends DocumentData = DocumentData>(
  reference: DocumentReference<AppModelType, DbModelType>,
  retryOptions?: FirestoreRetryOptions
): Promise<DocumentSnapshot<AppModelType, DbModelType>> {
  return withFirestoreRetry(() => getDoc(reference), {
    operationName: retryOptions?.operationName ?? `getDoc:${reference.path}`,
    ...retryOptions,
  });
}

export function firestoreGetDocFromServer<AppModelType = DocumentData, DbModelType extends DocumentData = DocumentData>(
  reference: DocumentReference<AppModelType, DbModelType>,
  retryOptions?: FirestoreRetryOptions
): Promise<DocumentSnapshot<AppModelType, DbModelType>> {
  return withFirestoreRetry(() => getDocFromServer(reference), {
    operationName: retryOptions?.operationName ?? `getDocFromServer:${reference.path}`,
    ...retryOptions,
  });
}

export function firestoreGetDocs<AppModelType = DocumentData, DbModelType extends DocumentData = DocumentData>(
  queryRef: Query<AppModelType, DbModelType>,
  retryOptions?: FirestoreRetryOptions
): Promise<QuerySnapshot<AppModelType, DbModelType>> {
  return withFirestoreRetry(() => getDocs(queryRef), {
    operationName: retryOptions?.operationName ?? 'getDocs',
    ...retryOptions,
  });
}

export function firestoreSetDoc<AppModelType = DocumentData, DbModelType extends DocumentData = DocumentData>(
  reference: DocumentReference<AppModelType, DbModelType>,
  data: WithFieldValue<AppModelType>,
  setOptions?: SetOptions,
  retryOptions?: FirestoreRetryOptions
): Promise<void> {
  return withFirestoreRetry(
    () => (setOptions ? setDoc(reference, data as any, setOptions) : setDoc(reference, data)),
    {
      operationName: retryOptions?.operationName ?? `setDoc:${reference.path}`,
      ...retryOptions,
    }
  );
}

export function firestoreUpdateDoc<AppModelType = DocumentData, DbModelType extends DocumentData = DocumentData>(
  reference: DocumentReference<AppModelType, DbModelType>,
  data: UpdateData<DbModelType>,
  retryOptions?: FirestoreRetryOptions
): Promise<void> {
  return withFirestoreRetry(() => updateDoc(reference, data), {
    operationName: retryOptions?.operationName ?? `updateDoc:${reference.path}`,
    ...retryOptions,
  });
}

export function firestoreDeleteDoc<AppModelType = DocumentData, DbModelType extends DocumentData = DocumentData>(
  reference: DocumentReference<AppModelType, DbModelType>,
  retryOptions?: FirestoreRetryOptions
): Promise<void> {
  return withFirestoreRetry(() => deleteDoc(reference), {
    operationName: retryOptions?.operationName ?? `deleteDoc:${reference.path}`,
    ...retryOptions,
  });
}

/**
 * Wraps Firestore onSnapshot with automatic exponential backoff re-subscription
 * on transient/rate-limit errors so realtime listeners recover seamlessly without
 * terminating the user session.
 */
export function firestoreOnSnapshotWithRetry<
  AppModelType = DocumentData,
  DbModelType extends DocumentData = DocumentData
>(
  reference: DocumentReference<AppModelType, DbModelType>,
  onNext: (snapshot: DocumentSnapshot<AppModelType, DbModelType>) => void,
  onError?: (error: FirestoreError | Error) => void,
  options?: SnapshotRetryOptions
): Unsubscribe;
export function firestoreOnSnapshotWithRetry<
  AppModelType = DocumentData,
  DbModelType extends DocumentData = DocumentData
>(
  queryRef: Query<AppModelType, DbModelType>,
  onNext: (snapshot: QuerySnapshot<AppModelType, DbModelType>) => void,
  onError?: (error: FirestoreError | Error) => void,
  options?: SnapshotRetryOptions
): Unsubscribe;
export function firestoreOnSnapshotWithRetry(
  target: any,
  onNext: (snapshot: any) => void,
  onError?: (error: any) => void,
  options: SnapshotRetryOptions = {}
): Unsubscribe {
  const maxRetries = Math.max(0, options.maxRetries ?? 6);
  let disposed = false;
  let retryAttempt = 0;
  let activeUnsubscribe: Unsubscribe | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;

  const subscribe = () => {
    if (disposed) return;
    if (activeUnsubscribe) {
      try {
        activeUnsubscribe();
      } catch {
        // ignore cleanup error
      }
      activeUnsubscribe = null;
    }

    activeUnsubscribe = onSnapshot(
      target,
      (snapshot: any) => {
        retryAttempt = 0;
        onNext(snapshot);
      },
      (err: FirestoreError) => {
        if (disposed) return;
        const isRateLimit = isFirestoreRateLimitError(err);
        const isTransient = isRateLimit || isFirestoreTransientError(err);

        if (isTransient && retryAttempt < maxRetries) {
          const delayMs = computeExponentialBackoffMs(retryAttempt, {
            baseDelayMs: options.baseDelayMs ?? 800,
            rateLimitBaseDelayMs: options.rateLimitBaseDelayMs ?? 2000,
            maxDelayMs: options.maxDelayMs ?? 30000,
            isRateLimit,
          });
          if (isRateLimit) {
            extendFirestoreCooldown(delayMs);
          }
          retryAttempt++;
          if (typeof console !== 'undefined') {
            const label = options.operationName ? ` (${options.operationName})` : '';
            console.warn(
              `[FirestoreSnapshotRetry]${label} transient error (${err?.code || 'unknown'}); re-subscribing in ${delayMs}ms (attempt ${retryAttempt}/${maxRetries})`
            );
          }
          if (activeUnsubscribe) {
            try {
              activeUnsubscribe();
            } catch {
              // ignore cleanup error
            }
            activeUnsubscribe = null;
          }
          retryTimer = setTimeout(() => {
            retryTimer = null;
            subscribe();
          }, delayMs);
          return;
        }

        if (onError) {
          onError(err);
        }
      }
    );
  };

  const initialCooldown = getFirestoreCooldownRemainingMs();
  if (initialCooldown > 0) {
    retryTimer = setTimeout(() => {
      retryTimer = null;
      subscribe();
    }, initialCooldown + Math.round(Math.random() * 250));
  } else {
    subscribe();
  }

  return () => {
    disposed = true;
    if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
    if (activeUnsubscribe) {
      try {
        activeUnsubscribe();
      } catch {
        // ignore cleanup error
      }
      activeUnsubscribe = null;
    }
  };
}

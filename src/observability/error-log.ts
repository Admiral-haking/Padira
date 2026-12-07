import { Types } from 'mongoose';

import { connectMongoose } from '@/lib/mongoose';
import { ErrorLogModel } from '@/models/observability/ErrorLog';
import { notifyAdminLogWebhook } from './log-webhook';

export type ErrorLogLevel = 'error' | 'warning' | 'info' | 'success' | 'debug';
export type ErrorLogCategory =
  | 'api'
  | 'payment'
  | 'sync'
  | 'marketplace'
  | 'ai'
  | 'system'
  | 'wms'
  | 'seo'
  | 'auth'
  | 'inventory'
  | 'shipping'
  | 'holoo';

export type ErrorLogInput = {
  level?: ErrorLogLevel;
  category?: ErrorLogCategory;
  source: string;
  message?: string;
  error?: unknown;
  statusCode?: number;
  route?: string;
  method?: string;
  requestId?: string;
  sessionId?: string;
  ip?: string;
  userAgent?: string;
  userId?: string;
  metadata?: Record<string, unknown>;
  rawPayload?: unknown;
};

const SENSITIVE_KEY =
  /(?:token|secret|password|passwd|api[_-]?key|authorization|cookie|session|otp|client[_-]?secret|private[_-]?key)/i;

function redactString(value: string): string {
  return value
    .replace(/(Bearer\s+)[^\s,;]+/gi, '$1[REDACTED]')
    .replace(
      /((?:api[_-]?key|token|secret|password|authorization)\s*[:=]\s*)[^\s,;]+/gi,
      '$1[REDACTED]',
    );
}

function stringifyMetadata(value: unknown, seen = new WeakSet<object>(), depth = 0): unknown {
  if (value == null) return value;
  if (depth > 6) return '[MaxDepth]';
  if (value instanceof Date) return value.toISOString();
  if (value instanceof Error) {
    return {
      name: value.name,
      message: redactString(value.message),
      stack: value.stack ? redactString(value.stack) : undefined,
    };
  }
  if (Array.isArray(value)) {
    if (seen.has(value)) return '[Circular]';
    seen.add(value);
    return value.slice(0, 50).map((item) => stringifyMetadata(item, seen, depth + 1));
  }
  if (typeof value === 'object') {
    if (seen.has(value)) return '[Circular]';
    seen.add(value);
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .slice(0, 80)
        .map(([key, item]) => [
          key,
          SENSITIVE_KEY.test(key) ? '[REDACTED]' : stringifyMetadata(item, seen, depth + 1),
        ]),
    );
  }
  if (typeof value === 'bigint') return value.toString();
  return typeof value === 'string' ? redactString(value) : value;
}

function pickString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function formatErrors(errors: unknown): string | undefined {
  if (!errors) return undefined;
  if (typeof errors === 'string') return pickString(errors.replace(/\s+/g, ' '))?.slice(0, 500);
  if (Array.isArray(errors)) {
    const joined = errors
      .map((entry) =>
        typeof entry === 'string'
          ? entry
          : (pickString((entry as any)?.message) ?? pickString((entry as any)?.title)),
      )
      .filter(Boolean)
      .join(' — ');
    return joined ? joined.slice(0, 500) : undefined;
  }
  if (typeof errors === 'object') {
    const joined = Object.values(errors as Record<string, unknown>)
      .flat()
      .map((entry) =>
        typeof entry === 'string'
          ? entry
          : (pickString((entry as any)?.message) ?? pickString((entry as any)?.title)),
      )
      .filter(Boolean)
      .join(' — ');
    return joined ? joined.slice(0, 500) : undefined;
  }
  return undefined;
}

/**
 * Digikala (and other upstreams) return the actionable reason inside the
 * response body — `{ status, message, errors }` — while the thrown JS error only
 * says “Request Failed With Status 400”. Without this, every upstream rejection
 * showed the same useless message in the admin error log.
 *
 * Validation errors win over a generic container message: the reported body was
 * `{ message: 'Validation failed', data: { errors: { …: ['قیمت فروش باید …'] } } }`
 * and only the nested `errors` entry explains what to do.
 */
export function extractUpstreamMessage(data: unknown, depth = 0): string | undefined {
  if (data == null || depth > 4) return undefined;
  if (typeof data === 'string') return pickString(data.replace(/\s+/g, ' '))?.slice(0, 500);
  if (typeof data !== 'object') return undefined;

  const record = data as Record<string, unknown>;
  const ownErrors = formatErrors(record.errors);
  if (ownErrors) return ownErrors;

  // Look inside nested containers before accepting a generic top-level message.
  for (const key of ['data', 'response', 'body', 'error']) {
    const nested = record[key];
    if (nested && typeof nested === 'object') {
      const deep = extractUpstreamMessage(nested, depth + 1);
      if (deep) return deep;
    }
  }

  const direct = pickString(record.message) ?? pickString(record.detail);
  return direct ? direct.slice(0, 500) : undefined;
}

/** HTTP status carried by a thrown error, its response, or its upstream body. */
export function extractStatusCode(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const record = error as Record<string, unknown>;
  const response = record.response as Record<string, unknown> | undefined;
  const data = record.data as Record<string, unknown> | undefined;
  const nestedData = data?.data as Record<string, unknown> | undefined;
  const candidates = [
    record.status,
    record.statusCode,
    response?.status,
    data?.status,
    nestedData?.status,
  ];
  for (const candidate of candidates) {
    const value = Number(candidate);
    if (Number.isInteger(value) && value >= 100 && value < 600) return value;
  }
  return undefined;
}

export function getErrorMessage(error: unknown, fallback = 'unknown_error'): string {
  if (error && typeof error === 'object') {
    const upstream = extractUpstreamMessage((error as Record<string, unknown>).data);
    if (upstream) return upstream;
  }
  if (error instanceof Error && error.message) return redactString(error.message);
  if (typeof error === 'string' && error.trim()) return redactString(error.trim());
  if (error && typeof error === 'object') {
    const record = error as Record<string, unknown>;
    const message = record.message ?? record.error ?? record.reason;
    if (typeof message === 'string' && message.trim()) return redactString(message.trim());
  }
  return fallback;
}

function getErrorStack(error: unknown): string | undefined {
  return error instanceof Error
    ? error.stack
      ? redactString(error.stack)
      : undefined
    : typeof error === 'string'
      ? redactString(error)
      : error
        ? redactString(String(error))
        : undefined;
}

function buildFingerprint(input: ErrorLogInput, message: string): string {
  return [input.category ?? 'system', input.source, input.route ?? '', message]
    .join('|')
    .slice(0, 500);
}

const ERROR_LOG_COALESCE_MS = 10_000;
const pendingErrorLogs = new Map<
  string,
  { input: ErrorLogInput; suppressedCount: number; timer: ReturnType<typeof setTimeout> }
>();

async function persistError(input: ErrorLogInput, occurrenceIncrement = 1): Promise<void> {
  try {
    await connectMongoose();
    const message = input.message?.trim() || getErrorMessage(input.error);
    // The caller often knows the status only through its own metadata
    // (`metadata.status`), and the thrown error carries it on `.status`;
    // without this the admin log showed “HTTP code not recorded”.
    const metadataStatus = Number((input.metadata as Record<string, unknown> | undefined)?.status);
    const statusCode =
      input.statusCode ??
      extractStatusCode(input.error) ??
      (Number.isInteger(metadataStatus) && metadataStatus >= 100 && metadataStatus < 600
        ? metadataStatus
        : undefined);
    const userId =
      input.userId && Types.ObjectId.isValid(input.userId)
        ? new Types.ObjectId(input.userId)
        : undefined;

    const fingerprint = buildFingerprint(input, message);
    const now = new Date();
    const document = {
      level: input.level ?? 'error',
      category: input.category ?? 'system',
      source: input.source,
      message,
      stack: getErrorStack(input.error),
      statusCode,
      route: input.route,
      method: input.method,
      requestId:
        input.requestId ?? (String((input.metadata as any)?.requestId ?? '').trim() || undefined),
      sessionId:
        input.sessionId ?? (String((input.metadata as any)?.sessionId ?? '').trim() || undefined),
      ip: input.ip ?? (String((input.metadata as any)?.ip ?? '').trim() || undefined),
      userAgent:
        input.userAgent ?? (String((input.metadata as any)?.userAgent ?? '').trim() || undefined),
      userId,
      fingerprint,
      metadata: stringifyMetadata(input.metadata),
      rawPayload: stringifyMetadata(input.rawPayload),
    };
    const updated =
      typeof (ErrorLogModel as any).findOneAndUpdate === 'function'
        ? await ErrorLogModel.findOneAndUpdate(
            { fingerprint, resolvedAt: null },
            {
              $set: { ...document, lastSeenAt: now },
              $inc: { occurrenceCount: occurrenceIncrement },
            },
            { upsert: true, new: true, setDefaultsOnInsert: true, timestamps: true },
          ).lean()
        : await ErrorLogModel.create({ ...document, occurrenceCount: 1, lastSeenAt: now });
    if (updated) void notifyAdminLogWebhook('error', updated);
  } catch (logWriteError) {
    console.error('[error-log] failed to persist error log', logWriteError);
  }
}

export async function logError(input: ErrorLogInput): Promise<void> {
  await persistError(input);
}

export function logErrorLater(input: ErrorLogInput): void {
  const message = input.message?.trim() || getErrorMessage(input.error);
  const fingerprint = buildFingerprint(input, message);
  const pending = pendingErrorLogs.get(fingerprint);
  if (pending) {
    pending.input = input;
    pending.suppressedCount += 1;
    return;
  }

  // Persist the first occurrence immediately, then collapse a same-fingerprint
  // storm into one trailing increment instead of one Mongo write per failure.
  void persistError(input);
  const timer = setTimeout(() => {
    const entry = pendingErrorLogs.get(fingerprint);
    pendingErrorLogs.delete(fingerprint);
    if (entry?.suppressedCount) void persistError(entry.input, entry.suppressedCount);
  }, ERROR_LOG_COALESCE_MS);
  timer.unref?.();
  pendingErrorLogs.set(fingerprint, { input, suppressedCount: 0, timer });
}

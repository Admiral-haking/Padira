import { HOLOO_CONNECTION_ID } from '@/holoo/constants/config';
import ServiceInfoModel from '@/models/settings/serviceInfo';
import { getServiceInfo, setServiceInfo } from '@/services/settings/servicesService';
import { logErrorLater } from '@/observability/error-log';

/**
 * Why a document failed to reach Holoo, kept where the invoice tab can read it.
 *
 * These notes deliberately live in their own `sync-error:` id namespace. The
 * sweep treats the presence of an `invoice:` / `return:` / `tracker:` marker as
 * "already done", so writing the failure onto the real marker would stop the
 * document from ever being retried — the opposite of what a failure means.
 */

const NOTE_PREFIX = 'sync-error:';

/** Consecutive failures after which a document stops taking a batch slot. */
const DEFAULT_MAX_ATTEMPTS = 8;
/** Base spacing between retries; grows with the attempt count. */
const DEFAULT_BACKOFF_MINUTES = 15;

export type HolooRetryPolicy = {
  maxAttempts: number;
  backoffMinutes: number;
};

export function holooRetryPolicy(): HolooRetryPolicy {
  const attempts = Number(process.env.HOLOO_MAX_SYNC_ATTEMPTS);
  const backoff = Number(process.env.HOLOO_RETRY_BACKOFF_MINUTES);
  return {
    // 0 means "never give up", which is the old behaviour.
    maxAttempts:
      Number.isFinite(attempts) && attempts >= 0
        ? Math.min(Math.floor(attempts), 1000)
        : DEFAULT_MAX_ATTEMPTS,
    backoffMinutes:
      Number.isFinite(backoff) && backoff >= 0
        ? Math.min(Math.floor(backoff), 24 * 60)
        : DEFAULT_BACKOFF_MINUTES,
  };
}

export type RetryDecision = {
  retry: boolean;
  reason?: 'exhausted' | 'backoff';
  /** When the next attempt becomes due, for the "why is this stuck" report. */
  nextAttemptAt?: number;
};

/**
 * Whether a previously failing document should take a slot in this batch.
 *
 * Without this, one document that Holoo keeps rejecting is retried on every
 * sweep forever, occupying a batch slot that newer documents need — the "0 of
 * 25" symptom. Exhausted documents are *deferred*, never marked synced: they
 * stay pending and visible with their failure note, waiting for a human.
 */
export function shouldRetryHolooDocument(
  note: HolooSyncFailureNote | undefined,
  now = Date.now(),
  policy = holooRetryPolicy(),
): RetryDecision {
  if (!note) return { retry: true };

  if (policy.maxAttempts > 0 && note.attempts >= policy.maxAttempts) {
    return { retry: false, reason: 'exhausted' };
  }

  if (policy.backoffMinutes > 0) {
    const waitMs = policy.backoffMinutes * 60_000 * Math.max(1, note.attempts);
    const nextAttemptAt = Number(note.at ?? 0) + waitMs;
    if (now < nextAttemptAt) return { retry: false, reason: 'backoff', nextAttemptAt };
  }

  return { retry: true };
}

export type HolooSyncFailureNote = {
  at: number;
  message: string;
  holooCode?: string | number;
  status?: number;
  /** Consecutive failures for this document since its last success. */
  attempts: number;
};

function noteId(markerKey: string): string {
  return `${NOTE_PREFIX}${markerKey}`;
}

export async function recordHolooSyncFailure(
  markerKey: string,
  detail: { message?: unknown; holooCode?: unknown; status?: unknown },
): Promise<void> {
  if (!markerKey) return;
  try {
    const previous = await getServiceInfo<HolooSyncFailureNote>(
      'holoo',
      noteId(markerKey),
      HOLOO_CONNECTION_ID,
    );
    const note: HolooSyncFailureNote = {
      at: Date.now(),
      message: String(detail.message ?? 'خطای نامشخص').slice(0, 400),
      holooCode:
        typeof detail.holooCode === 'string' || typeof detail.holooCode === 'number'
          ? detail.holooCode
          : undefined,
      status: Number.isFinite(Number(detail.status)) ? Number(detail.status) : undefined,
      attempts: Number(previous?.attempts ?? 0) + 1,
    };
    await setServiceInfo('holoo', noteId(markerKey), HOLOO_CONNECTION_ID, note);
  } catch (error) {
    // A note must never mask the original failure, but losing the note silently
    // makes the retry backlog look healthy while the document is actually stuck.
    logErrorLater({
      level: 'error',
      category: 'holoo',
      source: 'holoo.sync-failure-note',
      message: 'holoo_sync_failure_note_persist_failed',
      error,
      metadata: { markerKey },
    });
  }
}

/** Called after a document finally syncs, so the tab stops showing a stale error. */
export async function clearHolooSyncFailure(markerKey: string): Promise<void> {
  if (!markerKey) return;
  try {
    await ServiceInfoModel.deleteOne({
      service: 'holoo',
      id: noteId(markerKey),
      vendorId: HOLOO_CONNECTION_ID,
    }).exec();
  } catch (error) {
    logErrorLater({
      level: 'warning',
      category: 'holoo',
      source: 'holoo.sync-failure-note',
      message: 'holoo_sync_failure_note_clear_failed',
      error,
      metadata: { markerKey },
    });
  }
}

/** markerKey → note, for the store-invoices tab. */
export async function getHolooSyncFailureNotes(): Promise<Map<string, HolooSyncFailureNote>> {
  const rows = await ServiceInfoModel.find(
    {
      service: 'holoo',
      vendorId: HOLOO_CONNECTION_ID,
      id: { $regex: `^${NOTE_PREFIX}` },
    },
    { id: 1, data: 1 },
  )
    .lean()
    .exec();

  const notes = new Map<string, HolooSyncFailureNote>();
  for (const row of rows) {
    const id = String((row as { id?: string }).id ?? '');
    if (!id.startsWith(NOTE_PREFIX)) continue;
    const data = ((row as { data?: unknown }).data ?? {}) as HolooSyncFailureNote;
    if (!data?.message) continue;
    notes.set(id.slice(NOTE_PREFIX.length), {
      at: Number(data.at ?? 0),
      message: String(data.message),
      holooCode: data.holooCode,
      status: data.status,
      attempts: Number(data.attempts ?? 1),
    });
  }
  return notes;
}

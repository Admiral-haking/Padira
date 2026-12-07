export type PendingWmsAttempt = Readonly<{
  signature: string;
  idempotencyKey: string;
}>;

export function newWmsIdempotencyKey(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/**
 * Preserve one key and one byte-identical body while an attempt is unresolved.
 * A changed payload starts a new logical operation; a successful caller clears
 * its ref so a later intentional repeat receives a fresh key.
 */
export function prepareWmsIdempotentRequest<T extends Record<string, unknown>>(
  payload: T,
  pendingAttempt: PendingWmsAttempt | null,
  createKey: () => string = newWmsIdempotencyKey,
): {
  attempt: PendingWmsAttempt;
  body: T & { idempotencyKey: string };
  serializedBody: string;
} {
  const signature = JSON.stringify(payload);
  const attempt =
    pendingAttempt?.signature === signature
      ? pendingAttempt
      : { signature, idempotencyKey: createKey() };
  const body = { ...payload, idempotencyKey: attempt.idempotencyKey };
  return { attempt, body, serializedBody: JSON.stringify(body) };
}

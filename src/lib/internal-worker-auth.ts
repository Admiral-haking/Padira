import { timingSafeEqual } from 'node:crypto';
import type { NextRequest } from 'next/server';

/** Authenticate private sync-worker calls without exposing the shared key. */
export function isInternalSyncWorkerRequest(req: NextRequest): boolean {
  const provided = req.headers.get('x-sync-worker-key')?.trim();
  const expected = process.env.SYNC_WORKER_CONTROL_API_KEY?.trim();
  if (!provided || !expected) return false;
  const providedBytes = Buffer.from(provided);
  const expectedBytes = Buffer.from(expected);
  return (
    providedBytes.length === expectedBytes.length && timingSafeEqual(providedBytes, expectedBytes)
  );
}

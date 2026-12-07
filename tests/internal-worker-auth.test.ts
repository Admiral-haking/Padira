import { beforeEach, describe, expect, it } from 'vitest';
import { isInternalSyncWorkerRequest } from '@/lib/internal-worker-auth';

const makeRequest = (key?: string) =>
  new Request('http://localhost/internal', {
    headers: key ? { 'x-sync-worker-key': key } : undefined,
  }) as never;

describe('internal worker authentication', () => {
  beforeEach(() => {
    process.env.SYNC_WORKER_CONTROL_API_KEY = 'worker-key-0123456789012345';
  });

  it('accepts the exact configured key', () => {
    expect(isInternalSyncWorkerRequest(makeRequest('worker-key-0123456789012345'))).toBe(true);
  });

  it('rejects wrong and differently-sized keys', () => {
    expect(isInternalSyncWorkerRequest(makeRequest('worker-key-0123456789012346'))).toBe(false);
    expect(isInternalSyncWorkerRequest(makeRequest('short'))).toBe(false);
  });
});

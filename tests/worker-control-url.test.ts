import { describe, expect, it } from 'vitest';
import { resolveSyncWorkerControlUrl } from '@/services/sync/worker-control-client';

describe('sync worker control URL', () => {
  it('repairs the legacy localhost port typo', () => {
    expect(resolveSyncWorkerControlUrl('http://127.0.0.1:301')).toBe('http://127.0.0.1:3010');
  });

  it('keeps a valid configured worker URL', () => {
    expect(resolveSyncWorkerControlUrl('https://worker.internal:8443/')).toBe(
      'https://worker.internal:8443',
    );
  });

  it('falls back safely for malformed configuration', () => {
    expect(resolveSyncWorkerControlUrl('not-a-url')).toBe('http://127.0.0.1:3010');
  });
});

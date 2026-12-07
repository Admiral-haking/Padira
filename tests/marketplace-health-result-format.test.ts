import { describe, expect, it } from 'vitest';
import {
  formatSyncJobResult,
  normalizeSyncJob,
} from '@/views/admin/marketplace-health/marketplace-health-helpers';

describe('marketplace health sync result formatting', () => {
  it('formats service, push and reconcile counts', () => {
    expect(
      formatSyncJobResult({
        result: {
          pushed: { attempted: 4, succeeded: 3, failed: 1 },
          reconciled: { attempted: 2, succeeded: 2, failed: 0 },
          orders: { services: { succeeded: 5, failed: 1 } },
        },
      }),
    ).toContain('سرویس‌ها: ۵/۶');
  });

  it('preserves cancelled as a distinct terminal status', () => {
    expect(normalizeSyncJob({ _id: 'job-1', status: 'cancelled' }).status).toBe('cancelled');
  });
});

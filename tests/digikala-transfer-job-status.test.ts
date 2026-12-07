import { describe, expect, it } from 'vitest';
import { buildDigikalaTransferJobView } from '@/services/digikala/transfer-job-status';

describe('Digikala transfer job status view', () => {
  it('preserves queued progress instead of reporting a completed pending job', () => {
    expect(
      buildDigikalaTransferJobView({
        transportStatus: 'queued',
        expectedCount: 2,
        result: {},
        progress: { total: 2, completed: 0, succeeded: 0, failed: 0 },
      }),
    ).toMatchObject({
      status: 'queued',
      progress: { total: 2, completed: 0, succeeded: 0, failed: 0 },
    });
  });

  it('preserves running progress while the worker has not produced a terminal result', () => {
    expect(
      buildDigikalaTransferJobView({
        transportStatus: 'running',
        expectedCount: 2,
        result: {},
        progress: { total: 2, completed: 1, succeeded: 1, failed: 0 },
      }),
    ).toMatchObject({
      status: 'running',
      progress: { total: 2, completed: 1, succeeded: 1, failed: 0 },
    });
  });
});

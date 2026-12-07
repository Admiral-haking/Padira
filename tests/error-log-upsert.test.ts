import { beforeEach, describe, expect, it, vi } from 'vitest';

const connect = vi.hoisted(() => vi.fn());
const create = vi.hoisted(() => vi.fn());
const findOneAndUpdate = vi.hoisted(() => vi.fn());
const lean = vi.hoisted(() => vi.fn());
const notify = vi.hoisted(() => vi.fn());

vi.mock('@/lib/mongoose', () => ({ connectMongoose: connect }));
vi.mock('@/models/observability/ErrorLog', () => ({
  ErrorLogModel: { create, findOneAndUpdate },
}));
vi.mock('@/observability/log-webhook', () => ({ notifyAdminLogWebhook: notify }));

import { logError, logErrorLater } from '@/observability/error-log';

describe('error log persistence', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
    lean.mockResolvedValue({ _id: 'saved' });
    findOneAndUpdate.mockReturnValue({ lean });
  });

  it('uses disjoint Mongo operators for an atomic deduplicating upsert', async () => {
    await logError({ category: 'marketplace', source: 'digikala.test', message: 'failed' });

    expect(findOneAndUpdate).toHaveBeenCalledOnce();
    const [filter, update, options] = findOneAndUpdate.mock.calls[0];
    expect(filter).toMatchObject({ resolvedAt: null });
    expect(filter.fingerprint).toContain('marketplace|digikala.test||failed');
    expect(update.$inc).toEqual({ occurrenceCount: 1 });
    expect(update.$setOnInsert).toBeUndefined();
    expect(Object.keys(update.$set)).not.toContain('occurrenceCount');
    expect(options).toMatchObject({ upsert: true, new: true, timestamps: true });
  });

  it('coalesces a repeated fire-and-forget storm into one trailing increment', async () => {
    vi.useFakeTimers();
    const input = { category: 'sync' as const, source: 'sync.test', message: 'same failure' };

    logErrorLater(input);
    logErrorLater(input);
    logErrorLater(input);
    await vi.advanceTimersByTimeAsync(10_000);

    expect(findOneAndUpdate).toHaveBeenCalledTimes(2);
    expect(findOneAndUpdate.mock.calls[0][1].$inc).toEqual({ occurrenceCount: 1 });
    expect(findOneAndUpdate.mock.calls[1][1].$inc).toEqual({ occurrenceCount: 2 });
  });
});

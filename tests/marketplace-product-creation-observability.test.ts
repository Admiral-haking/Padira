import { describe, expect, it } from 'vitest';
import {
  buildProductCreationMetrics,
  summarizeProductCreationDurations,
} from '../src/services/marketplace/product-creation/orchestration';

describe('marketplace product creation observability', () => {
  it('calculates queue, provider and read-back timings without exposing correlation secrets', () => {
    const metrics = buildProductCreationMetrics({
      correlationId: 'operation-secret-123456789',
      acceptedAt: '2026-11-01T10:00:00.000Z',
      queuedAt: '2026-11-01T10:00:00.200Z',
      startedAt: '2026-11-01T10:00:01.000Z',
      firstResponseAt: '2026-11-01T10:00:02.000Z',
      readbackAt: '2026-11-01T10:00:03.500Z',
      finishedAt: '2026-11-01T10:00:04.000Z',
      attempts: 3,
      httpStatuses: [200, 429, 200],
    });

    expect(metrics).toMatchObject({
      enqueueLagMs: 200,
      timeToRunningMs: 1000,
      timeToFirstResponseMs: 2000,
      readbackDurationMs: 1500,
      totalDurationMs: 4000,
      retryCount: 2,
      http429Count: 1,
    });
    expect(metrics.redactedCorrelationId).not.toContain('secret');
    expect(metrics.redactedCorrelationId).not.toBe('operation-secret-123456789');
  });

  it('reports median and p95 for fixture durations', () => {
    expect(summarizeProductCreationDurations([10, 20, 30, 40, 100])).toEqual({
      count: 5,
      medianMs: 30,
      p95Ms: 100,
    });
  });
});

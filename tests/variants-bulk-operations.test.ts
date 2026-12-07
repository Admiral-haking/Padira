import { describe, expect, it } from 'vitest';
import {
  executeBulkBatches,
  executeVariantResyncBatches,
} from '@/views/admin/catalog/variants/variants-bulk-operations';

describe('executeBulkBatches', () => {
  it('executes bounded batches and summarizes successful results', async () => {
    const batches: string[][] = [];
    const summary = await executeBulkBatches(
      ['a', 'b', 'c'],
      async (batch) => {
        batches.push(batch);
        return { succeeded: batch.length };
      },
      2,
    );

    expect(batches).toEqual([['a', 'b'], ['c']]);
    expect(summary).toEqual({ succeeded: 3, partial: 0, failed: [] });
  });

  it('converts a failed batch into per-item failures', async () => {
    const summary = await executeBulkBatches(['a', 'b'], async () => {
      throw new Error('network down');
    });

    expect(summary).toEqual({
      succeeded: 0,
      partial: 0,
      failed: [
        { id: 'a', error: 'network down' },
        { id: 'b', error: 'network down' },
      ],
    });
  });

  it('chunks resync for catalogs larger than the endpoint limit and keeps every result', async () => {
    const ids = Array.from({ length: 1001 }, (_, index) => `variant-${index}`);
    const batches: string[][] = [];
    const result = await executeVariantResyncBatches(ids, async (batch) => {
      batches.push(batch);
      return {
        succeeded: batch.length,
        results: batch.map((id) => ({ id, ok: true, status: 'succeeded' })),
      };
    });

    expect(batches.map((batch) => batch.length)).toEqual([500, 500, 1]);
    expect(result.results).toHaveLength(1001);
    expect(result.succeeded).toBe(1001);
    expect(result.results.map((item) => item.id)).toEqual(ids);
  });

  it('marks omitted server results as failed instead of reporting a false success', async () => {
    const result = await executeVariantResyncBatches(['a', 'b'], async () => ({
      results: [{ id: 'a', ok: true, status: 'succeeded' }],
    }));

    expect(result.results).toEqual([
      { id: 'a', ok: true, status: 'succeeded', queued: false },
      {
        id: 'b',
        ok: false,
        status: 'missing_result',
        error: 'نتیجهٔ ارسال مجدد این واریانت از سرور دریافت نشد.',
      },
    ]);
  });
});

export type BulkBatchResult = {
  succeeded?: number;
  partial?: number;
  failed?: Array<{ id: string; error?: string }>;
};

export type BulkSummary = {
  succeeded: number;
  partial: number;
  failed: Array<{ id: string; error?: string }>;
};

export const VARIANT_RESYNC_BATCH_SIZE = 500;

export type VariantResyncResponseItem = {
  id: string;
  ok: boolean;
  status?: string;
  jobId?: string;
  error?: string;
};

export type VariantResyncBatchResponse = {
  succeeded?: number;
  queued?: boolean;
  results?: VariantResyncResponseItem[];
};

export type VariantResyncResultItem = VariantResyncResponseItem & { queued?: boolean };

export function chunkVariantIds(ids: string[], size: number): string[][] {
  if (!Number.isInteger(size) || size < 1) throw new Error('Batch size must be a positive integer');
  const batches: string[][] = [];
  for (let offset = 0; offset < ids.length; offset += size)
    batches.push(ids.slice(offset, offset + size));
  return batches;
}

/**
 * The resync endpoint deliberately caps one request at 500 ids. Keep the UI's
 * "select all filtered" action safe for larger catalogs and preserve a
 * per-variant result when one batch fails or the server omits an item.
 */
export async function executeVariantResyncBatches(
  ids: string[],
  execute: (batch: string[]) => Promise<VariantResyncBatchResponse>,
): Promise<{ results: VariantResyncResultItem[]; succeeded: number; queued: boolean }> {
  const results: VariantResyncResultItem[] = [];
  let succeeded = 0;
  let queued = false;

  for (const batch of chunkVariantIds(ids, VARIANT_RESYNC_BATCH_SIZE)) {
    try {
      const response = await execute(batch);
      queued ||= response.queued === true;
      succeeded += Number(response.succeeded ?? 0);
      const returned = new Set<string>();
      for (const item of response.results ?? []) {
        if (!batch.includes(item.id) || returned.has(item.id)) continue;
        returned.add(item.id);
        results.push({ ...item, queued: response.queued === true });
      }
      for (const id of batch) {
        if (returned.has(id)) continue;
        results.push({
          id,
          ok: false,
          status: 'missing_result',
          error: 'نتیجهٔ ارسال مجدد این واریانت از سرور دریافت نشد.',
        });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'ارسال batch ناموفق بود';
      results.push(...batch.map((id) => ({ id, ok: false, status: 'error', error: message })));
    }
  }

  return { results, succeeded, queued };
}

export function summarizeBulkResults(results: BulkBatchResult[]): BulkSummary {
  return results.reduce<BulkSummary>(
    (summary, result) => ({
      succeeded: summary.succeeded + (result.succeeded ?? 0),
      partial: summary.partial + (result.partial ?? 0),
      failed: [...summary.failed, ...(result.failed ?? [])],
    }),
    { succeeded: 0, partial: 0, failed: [] as Array<{ id: string; error?: string }> },
  );
}

export async function executeBulkBatches(
  ids: string[],
  execute: (batch: string[]) => Promise<BulkBatchResult>,
  batchSize = 20,
  errorMessage = 'خطای ارسال batch',
): Promise<BulkSummary> {
  const results: BulkBatchResult[] = [];
  for (const batch of chunkVariantIds(ids, batchSize)) {
    try {
      results.push(await execute(batch));
    } catch (error) {
      results.push({
        failed: batch.map((id) => ({
          id,
          error: error instanceof Error ? error.message : errorMessage,
        })),
      });
    }
  }
  return summarizeBulkResults(results);
}

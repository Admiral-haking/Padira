import ProductModel from '@/models/catalog/Product';
import {
  computeSellableQuantity,
  getInventoryBaseQuantity,
  getInventoryReservations,
} from '@/lib/inventory-state';
import {
  syncLinkedVariantToServices,
  type SyncServiceSummary,
} from '@/services/sync/service-stock';

function emptySummary(): SyncServiceSummary {
  return { attempted: 0, succeeded: 0, failed: 0, errors: [], serviceResults: {} };
}

function mergeSummaries(...summaries: SyncServiceSummary[]): SyncServiceSummary {
  const merged = summaries.reduce<SyncServiceSummary>(
    (total, current) => ({
      attempted: total.attempted + current.attempted,
      succeeded: total.succeeded + current.succeeded,
      failed: total.failed + current.failed,
      errors: [...total.errors, ...current.errors],
      serviceResults: { ...total.serviceResults, ...current.serviceResults },
    }),
    emptySummary(),
  );
  return { ...merged, errors: Array.from(new Set(merged.errors)).slice(0, 8) };
}

export async function applyVariantsAssistantPlan(input: {
  variantIds: string[];
  apply: 'stock' | 'price' | 'both';
}) {
  const products = await ProductModel.find(
    { 'variants._id': { $in: input.variantIds } },
    {
      'variants._id': 1,
      'variants.barcode': 1,
      'variants.inventory.quantity': 1,
      'variants.inventory.baseQuantity': 1,
      'variants.inventory.reservations': 1,
      'variants.price.amount': 1,
    },
  ).lean();
  const requested = new Set(input.variantIds);
  const rows = products.flatMap((product) =>
    (product.variants ?? [])
      .filter((variant) => requested.has(String(variant._id)))
      .map((variant) => ({
        variantId: String(variant._id),
        barcode: variant.barcode,
        // Never send the raw/on-hand field from the assistant. Marketplace
        // stock is the sellable quantity after every reservation is applied.
        stock: computeSellableQuantity({
          baseQuantity: getInventoryBaseQuantity(variant.inventory),
          reservations: getInventoryReservations(variant.inventory),
        }),
        price: Number(variant.price?.amount ?? 0),
      })),
  );
  // Process the page as a durable ordered queue. One rejected variant is kept
  // in the result but never aborts the following variants.
  const results: PromiseSettledResult<Awaited<ReturnType<typeof syncLinkedVariantToServices>>>[] =
    [];
  for (const row of rows) {
    let summary = emptySummary();
    let failure: unknown;
    // Keep stock as its own operation so the durable stock outbox/job is used
    // even when the user also asks for a price update. Price must not bypass or
    // cancel the stock job, and a failure in one operation must remain local.
    if (input.apply === 'stock' || input.apply === 'both') {
      try {
        summary = mergeSummaries(
          summary,
          await syncLinkedVariantToServices(
            row.variantId,
            row.barcode,
            { stock: row.stock },
            { allowSnapp: true },
          ),
        );
      } catch (reason) {
        failure = reason;
      }
    }
    if (input.apply === 'price' || input.apply === 'both') {
      try {
        summary = mergeSummaries(
          summary,
          await syncLinkedVariantToServices(
            row.variantId,
            row.barcode,
            { price: row.price },
            { allowSnapp: true },
          ),
        );
      } catch (reason) {
        failure ??= reason;
      }
    }
    if (failure) {
      const message = failure instanceof Error ? failure.message : String(failure);
      results.push({
        status: 'fulfilled',
        value: {
          ...summary,
          failed: summary.failed + 1,
          errors: [...summary.errors, message].slice(0, 8),
        },
      });
    } else results.push({ status: 'fulfilled', value: summary });
  }
  return {
    requested: input.variantIds.length,
    found: rows.length,
    results: results.map((result, index) => ({
      variantId: rows[index]?.variantId,
      barcode: rows[index]?.barcode,
      // A transport-level promise can resolve with a partial summary. That is
      // still a failed variant when any linked marketplace failed or no
      // marketplace request was actually attempted.
      status:
        result.status === 'fulfilled' && result.value.failed === 0 && result.value.attempted > 0
          ? 'fulfilled'
          : 'rejected',
      ...(result.status === 'fulfilled'
        ? {
            ...result.value,
            ...(result.value.failed > 0 || result.value.attempted === 0
              ? { error: result.value.errors.join('، ') || 'هیچ اتصال قابل‌ارسالی موفق نشد' }
              : {}),
          }
        : { error: String(result.reason) }),
    })),
  };
}

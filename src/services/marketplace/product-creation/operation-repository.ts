import 'server-only';
import { connectMongoose } from '@/lib/mongoose';
import ProductCreationOperationModel from '@/models/marketplace/ProductCreationOperation';
import ProductCreationDestinationResultModel from '@/models/marketplace/ProductCreationDestinationResult';
import {
  summarizeProductCreationOperation,
  type ProductCreationOperationResult,
  type ProductCreationVariantResult,
} from '@/domain/product-creation/operation';

const TERMINAL_STATUSES = new Set([
  'verified',
  'partial',
  'pending_reconciliation',
  'timeout_unknown',
  'failed',
  'blocked',
]);
type ProductCreationDestinationAccumulator = Omit<
  ProductCreationOperationResult['destinations'][number],
  'status'
>;

export async function upsertProductCreationOperation(input: {
  operationId: string;
  requestKey: string;
  draftId?: string;
  sourceProductId: string;
  result?: ProductCreationOperationResult;
  status?: string;
}) {
  await connectMongoose();
  const result = input.result;
  await ProductCreationOperationModel.updateOne(
    { operationId: input.operationId },
    {
      $set: {
        requestKey: input.requestKey,
        draftId: input.draftId ?? null,
        sourceProductId: input.sourceProductId,
        status: result?.status ?? input.status ?? 'not_started',
        summary: result?.summary ?? {},
        reconciliationState: result && result.status !== 'verified' ? result.status : null,
      },
      $setOnInsert: {
        startedAt: new Date(),
        finishedAt: null,
        lastError: null,
        nextRetryAt: null,
      },
    },
    { upsert: true },
  ).exec();
  if (result && TERMINAL_STATUSES.has(result.status)) {
    await ProductCreationOperationModel.updateOne(
      { operationId: input.operationId },
      { $set: { finishedAt: new Date() } },
    ).exec();
  }
  if (!result) return;
  for (const destination of result.destinations) {
    for (const variant of destination.variants) {
      await ProductCreationDestinationResultModel.updateOne(
        {
          operationId: result.operationId,
          platform: destination.platform,
          vendorId: destination.vendorId,
          supplierCode: variant.supplierCode,
        },
        {
          $set: {
            categoryId: destination.categoryId,
            targetProductId: destination.targetProductId ?? null,
            targetVariantId: variant.targetVariantId ?? null,
            expected: variant.expected,
            observed: variant.observed ?? null,
            readbackVerified: variant.readbackVerified,
            status: variant.status,
            failureCategory: variant.failureCategory ?? null,
            retryCount: variant.retryCount ?? 0,
            reconciliationState: variant.readbackVerified ? null : variant.status,
            reconcileJobId: variant.reconcileJobId ?? null,
          },
        },
        { upsert: true },
      ).exec();
    }
  }
}

export async function getProductCreationOperation(
  operationId: string,
): Promise<ProductCreationOperationResult | null> {
  await connectMongoose();
  const operation = await ProductCreationOperationModel.findOne({ operationId }).lean();
  if (!operation) return null;
  const rows = await ProductCreationDestinationResultModel.find({ operationId })
    .sort({ createdAt: 1 })
    .lean();
  const grouped = new Map<string, ProductCreationDestinationAccumulator>();

  for (const row of rows) {
    const key = `${row.platform}:${row.vendorId}:${row.categoryId}`;
    const destination = grouped.get(key) ?? {
      platform: row.platform as ProductCreationOperationResult['destinations'][number]['platform'],
      vendorId: row.vendorId,
      categoryId: row.categoryId,
      variants: [],
    };
    if (row.targetProductId) destination.targetProductId = row.targetProductId;
    destination.variants.push({
      supplierCode: row.supplierCode,
      ...(row.targetVariantId ? { targetVariantId: row.targetVariantId } : {}),
      status: row.status as ProductCreationVariantResult['status'],
      expected: (row.expected ?? {}) as ProductCreationVariantResult['expected'],
      ...(row.observed
        ? { observed: row.observed as ProductCreationVariantResult['observed'] }
        : {}),
      readbackVerified: row.readbackVerified === true,
      ...(row.failureCategory ? { failureCategory: row.failureCategory } : {}),
      ...(row.reconcileJobId ? { reconcileJobId: row.reconcileJobId } : {}),
      ...(row.retryCount ? { retryCount: row.retryCount } : {}),
    });
    grouped.set(key, destination);
  }

  const destinations = [...grouped.values()].map((destination) => ({
    ...destination,
    status: summarizeProductCreationOperation([destination]).status,
  }));
  const storedSummary = (operation.summary ?? {}) as Record<string, unknown>;
  const summary = destinations.length
    ? summarizeProductCreationOperation(destinations)
    : {
        total: Number(storedSummary.total ?? 0),
        verified: Number(storedSummary.verified ?? 0),
        pending: Number(storedSummary.pending ?? 0),
        failed: Number(storedSummary.failed ?? 0),
        mismatched: Number(storedSummary.mismatched ?? 0),
        status: operation.status as ProductCreationOperationResult['status'],
      };

  return { operationId: operation.operationId, status: summary.status, summary, destinations };
}

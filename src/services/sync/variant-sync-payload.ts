import { connection, Types } from 'mongoose';

import { VariantSyncPayloadModel } from '@/models/inventory/VariantSyncPayload';
import { logErrorLater } from '@/observability/error-log';

export type SyncPayloadService = 'dgk' | 'bsl' | 'snp';
export type SyncOperationState =
  | 'queued'
  | 'pending_confirmation'
  | 'pending_reconciliation'
  | 'confirmed'
  | 'verified'
  | 'partial'
  | 'failed';

export type RecordOutboundInput = {
  variantId: unknown;
  service: SyncPayloadService;
  vendorId: string;
  barcode?: string;
  /** Value handed to the channel API, after reservation and rounding math. */
  stock?: number;
  /** Value actually observed from the marketplace read-back, when available. */
  observedStock?: number;
  price?: number;
  /** Price actually observed from the marketplace read-back, when available. */
  observedPrice?: number;
  /** Site sellable quantity at push time, for the before/after comparison. */
  siteQuantity?: number;
  status: 'succeeded' | 'pending' | 'failed';
  operationState?: SyncOperationState;
  error?: string;
};

export type VariantSyncPayloadRow = {
  service: SyncPayloadService;
  vendorId: string;
  barcode?: string;
  lastOutbound?: {
    at: string;
    stock?: number;
    price?: number;
    siteQuantity?: number;
    status: 'succeeded' | 'pending' | 'failed';
    operationState?: SyncOperationState;
    observedStock?: number;
    observedPrice?: number;
    error?: string;
  };
  lastSuccessAt?: string;
  lastFailureAt?: string;
  successCount: number;
  failureCount: number;
  verificationStatus: 'queued' | 'pending' | 'verified' | 'partial' | 'failed';
  operationState: SyncOperationState;
  expectedStock?: number;
  observedStock?: number;
  observedPrice?: number;
  lastVerifiedAt?: string;
};

function toObjectId(value: unknown): Types.ObjectId | undefined {
  if (value instanceof Types.ObjectId) return value;
  const raw = String(value ?? '');
  return Types.ObjectId.isValid(raw) ? new Types.ObjectId(raw) : undefined;
}

/**
 * Store the last push per (variant, service, vendor). Deliberately fire-and-forget
 * at the call site: a bookkeeping write must never turn a successful marketplace
 * push into a failed one.
 */
export async function recordVariantSyncOutbound(input: RecordOutboundInput): Promise<void> {
  const variantId = toObjectId(input.variantId);
  if (!variantId || !input.vendorId) return;

  const at = new Date();
  const succeeded = input.status === 'succeeded';
  const operationState =
    input.operationState ??
    (succeeded && (input.observedStock !== undefined || input.observedPrice !== undefined)
      ? 'verified'
      : succeeded
        ? 'confirmed'
        : 'failed');
  const readbackVerified =
    operationState === 'verified' ||
    (input.observedStock !== undefined &&
      input.stock !== undefined &&
      input.observedStock === input.stock) ||
    (input.observedPrice !== undefined &&
      input.price !== undefined &&
      input.observedPrice === input.price);
  const pendingConfirmation =
    operationState === 'pending_confirmation' ||
    operationState === 'pending_reconciliation' ||
    (succeeded && !readbackVerified);
  const pending = input.status === 'pending' || pendingConfirmation || operationState === 'partial';

  await VariantSyncPayloadModel.updateOne(
    { variantId, service: input.service, vendorId: input.vendorId },
    {
      $set: {
        barcode: input.barcode,
        operationState,
        verificationStatus:
          operationState === 'partial'
            ? 'partial'
            : readbackVerified
              ? 'verified'
              : pending
                ? 'pending'
                : 'failed',
        expectedStock: input.stock,
        ...(input.observedStock === undefined ? {} : { observedStock: input.observedStock }),
        ...(input.observedPrice === undefined ? {} : { observedPrice: input.observedPrice }),
        ...(readbackVerified ? { lastVerifiedAt: at } : {}),
        lastOutbound: {
          at,
          stock: input.stock,
          price: input.price,
          siteQuantity: input.siteQuantity,
          status: pending ? 'pending' : input.status,
          operationState,
          observedStock: input.observedStock,
          observedPrice: input.observedPrice,
          error: succeeded || pending ? undefined : input.error?.slice(0, 500),
        },
        ...(readbackVerified ? { lastSuccessAt: at } : pending ? {} : { lastFailureAt: at }),
      },
      $inc: readbackVerified ? { successCount: 1 } : pending ? {} : { failureCount: 1 },
    },
    { upsert: true },
  ).exec();
}

export function recordVariantSyncOutboundLater(input: RecordOutboundInput): void {
  void (async () => {
    let lastError: unknown;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        await recordVariantSyncOutbound(input);
        return;
      } catch (error) {
        lastError = error;
        await new Promise((resolve) => setTimeout(resolve, 150 * (attempt + 1)));
      }
    }
    logErrorLater({
      category: 'sync',
      source: 'sync.variant-outbound-log',
      error: lastError,
      metadata: {
        variantId: String(input.variantId),
        service: input.service,
        vendorId: input.vendorId,
      },
    });
  })();
}

/** Mark a fan-out row before the provider request starts. This keeps the UI
 * honest during slow provider calls and prevents an older success from looking
 * current while a newer write is still awaiting read-back. */
export function recordVariantSyncPendingLater(
  input: Omit<RecordOutboundInput, 'status'>,
): Promise<void> {
  return recordVariantSyncPending(input).catch(() => {
    // The legacy fire-and-forget contract must not create an unhandled
    // rejection; recordVariantSyncPending already persists the diagnostic.
  });
}

/** Persist the pending watermark before a provider request is started. */
export async function recordVariantSyncPending(
  input: Omit<RecordOutboundInput, 'status'>,
): Promise<void> {
  try {
    const variantId = toObjectId(input.variantId);
    if (!variantId || !input.vendorId) return;
    // Unit callers may exercise the fan-out resolver without opening Mongo.
    // Do not create a hanging database operation in that mode; production
    // callers connect before entering the sync path.
    if (connection.readyState !== 1) return;
    await VariantSyncPayloadModel.updateOne(
      { variantId, service: input.service, vendorId: input.vendorId },
      {
        $set: {
          barcode: input.barcode,
          operationState: 'pending_reconciliation',
          verificationStatus: 'pending',
          expectedStock: input.stock,
          ...(input.price === undefined ? {} : { 'lastOutbound.price': input.price }),
          ...(input.siteQuantity === undefined
            ? {}
            : { 'lastOutbound.siteQuantity': input.siteQuantity }),
        },
        $setOnInsert: {
          successCount: 0,
          failureCount: 0,
        },
      },
      { upsert: true },
    ).exec();
  } catch (error) {
    logErrorLater({
      category: 'sync',
      source: 'sync.variant-outbound-pending-log',
      error,
      metadata: {
        variantId: String(input.variantId),
        service: input.service,
        vendorId: input.vendorId,
      },
    });
    throw error;
  }
}

export async function getVariantSyncPayloads(variantId: unknown): Promise<VariantSyncPayloadRow[]> {
  const objectId = toObjectId(variantId);
  if (!objectId) return [];

  const rows = await VariantSyncPayloadModel.find({ variantId: objectId })
    .sort({ service: 1, vendorId: 1 })
    .lean()
    .exec();

  return rows.map((row) => ({
    service: row.service as SyncPayloadService,
    vendorId: row.vendorId,
    barcode: row.barcode ?? undefined,
    lastOutbound: row.lastOutbound
      ? {
          at: new Date(row.lastOutbound.at).toISOString(),
          stock: row.lastOutbound.stock ?? undefined,
          price: row.lastOutbound.price ?? undefined,
          siteQuantity: row.lastOutbound.siteQuantity ?? undefined,
          status: row.lastOutbound.status as 'succeeded' | 'pending' | 'failed',
          operationState: row.lastOutbound.operationState as SyncOperationState,
          observedStock: row.lastOutbound.observedStock ?? undefined,
          observedPrice: row.lastOutbound.observedPrice ?? undefined,
          error: row.lastOutbound.error ?? undefined,
        }
      : undefined,
    verificationStatus: (row.verificationStatus ??
      (row.lastOutbound?.status === 'failed' ? 'failed' : 'pending')) as
      | 'queued'
      | 'pending'
      | 'verified'
      | 'partial'
      | 'failed',
    operationState: (row.operationState ??
      (row.lastOutbound?.status === 'failed' ? 'failed' : 'pending_confirmation')) as
      | 'queued'
      | 'pending_confirmation'
      | 'pending_reconciliation'
      | 'confirmed'
      | 'verified'
      | 'partial'
      | 'failed',
    expectedStock: row.expectedStock ?? row.lastOutbound?.stock ?? undefined,
    observedStock: row.observedStock ?? undefined,
    observedPrice: row.observedPrice ?? undefined,
    lastVerifiedAt: row.lastVerifiedAt ? new Date(row.lastVerifiedAt).toISOString() : undefined,
    lastSuccessAt: row.lastSuccessAt ? new Date(row.lastSuccessAt).toISOString() : undefined,
    lastFailureAt: row.lastFailureAt ? new Date(row.lastFailureAt).toISOString() : undefined,
    successCount: Number(row.successCount ?? 0),
    failureCount: Number(row.failureCount ?? 0),
  }));
}

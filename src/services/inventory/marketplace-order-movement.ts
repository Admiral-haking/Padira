import mongoose, { Types, type ClientSession, type Model } from 'mongoose';
import ProductModel from '@/models/catalog/Product';
import MarketplaceInventoryMovementModel, {
  ensureMarketplaceInventoryMovementIndexes,
  type MarketplaceInventoryChannel,
  type MarketplaceInventoryOperation,
} from '@/models/inventory/MarketplaceInventoryMovement';
import {
  adjustVariantBaseQuantity,
  adjustVariantMarketplaceReservation,
} from '@/services/inventory/variant-inventory-state';
import {
  getInventoryBaseQuantity,
  hasSupportedInventoryPrecision,
  INVENTORY_DECIMAL_PLACES,
  normalizeInventoryQuantity,
  roundInventoryQuantity,
} from '@/lib/inventory-state';
import { logErrorLater } from '@/observability/error-log';
import { notifyAdminInventoryAlertLater } from '@/services/notifications/admin-inventory-alert';
import { consumeWmsStockForOrder, returnWmsStockForOrder } from '@/services/wms/orderStockBridge';
import { syncVariantStockById } from '@/services/sync/service-stock';
import { isMarketplaceInventorySyncEnabled } from '@/services/settings/settingsService';
import { WMS_ENABLED } from '@/lib/feature-flags';
import { logAuditLater } from '@/observability/audit-log';

type MarketplaceOrderModel = Model<any>;
export const MARKETPLACE_INVENTORY_LEDGER_VERSION = 1;

export type ApplyMarketplaceInventoryMovementInput = {
  channel: MarketplaceInventoryChannel;
  vendorId: string;
  externalOrderId: string | number;
  externalOrderItemId: string | number;
  /** Immutable per-channel line identity; defaults to an order/item composite. */
  inventoryLineKey?: string;
  operation: MarketplaceInventoryOperation;
  /** Stable business identity used for idempotency across provider retries. */
  movementType?: string;
  /**
   * Optional deterministic revision for channels that report cumulative line
   * quantities. For example, Snapp uses a persisted transition revision so a
   * later quantity cycle is distinct while a retry of the same change is not.
   */
  operationVersion?: string | number;
  orderModel: MarketplaceOrderModel;
  orderDocumentId: unknown;
  /** Extra optimistic concurrency predicates checked inside the transaction. */
  orderMatch?: Record<string, unknown>;
  orderSet: Record<string, unknown>;
  orderUnset?: string[];
  targetInventoryState: string;
  variantIds: unknown[];
  /** Signed delta applied once to every unique variant id. */
  quantityDelta: number;
  /** Optional reservation delta committed atomically with the base movement. */
  reservationDelta?: number;
  clampToZero?: boolean;
  metadata?: Record<string, unknown>;
  /** Preserve the original deduction summary when clearing a legacy hold. */
  preserveInventorySummary?: boolean;
  /** Atomic counters to update on the source order alongside the movement. */
  orderInc?: Record<string, number>;
  /** Increment an order counter by the movement's actual applied quantity. */
  orderIncAppliedField?: string;
  /** Reject a manual restore that exceeds the immutable deduction ledger. */
  rejectOverRestore?: boolean;
  /**
   * Narrow rollout bridge for pre-ledger orders already marked `applied`.
   * The synthetic historical deduction and its restore are committed together.
   */
  legacyBaseline?: {
    requestedDeduction: number;
    metadata?: Record<string, unknown>;
  };
};

export type ApplyMarketplaceInventoryMovementResult = {
  operationKey: string;
  movementId: string;
  duplicate: boolean;
  variantIds: string[];
  legacyBaselineCreated: boolean;
  requestedQuantity: number;
  appliedQuantity: number;
  shortfallQuantity: number;
  /**
   * Deprecated compatibility field. Variant locks are disabled and this is
   * intentionally always empty; callers should use `oversoldVariantIds` for
   * warning/reconciliation work.
   */
  frozenVariantIds: string[];
  /** Variants with a ledger shortfall that need a current-stock push. */
  oversoldVariantIds: string[];
  adjustments?: MarketplaceMovementAdjustment[];
};

export type MarketplaceMovementAdjustment = MarketplaceAppliedDelta & { variantId: string };

export type MarketplaceOutstandingDeduction = {
  variantId: string;
  appliedQuantity: number;
  requestedQuantity: number;
};

function requiredIdentity(value: string | number, field: string): string {
  const normalized = String(value).trim();
  if (!normalized) throw new Error(`marketplace_inventory_${field}_required`);
  return normalized;
}

function operationKeyPart(value: string | number): string {
  return encodeURIComponent(requiredIdentity(value, 'operation_identity'));
}

export function buildMarketplaceInventoryOperationKey(input: {
  channel: MarketplaceInventoryChannel;
  vendorId: string;
  externalOrderId: string | number;
  externalOrderItemId: string | number;
  inventoryLineKey?: string;
  operation: MarketplaceInventoryOperation;
  movementType?: string;
  operationVersion?: string | number;
}): string {
  const parts = [
    'marketplace-inventory-v1',
    input.channel,
    operationKeyPart(input.vendorId),
    operationKeyPart(input.externalOrderId),
    operationKeyPart(input.inventoryLineKey ?? input.externalOrderItemId),
    input.operation,
  ];
  if (input.movementType !== undefined) {
    parts.push(operationKeyPart(input.movementType));
  }
  if (input.operationVersion !== undefined) {
    parts.push(operationKeyPart(input.operationVersion));
  }
  return parts.join(':');
}

function asObjectId(value: unknown, field: string): Types.ObjectId {
  if (value instanceof Types.ObjectId) return value;
  if (!Types.ObjectId.isValid(String(value))) {
    throw new Error(`marketplace_inventory_invalid_${field}:${String(value)}`);
  }
  return new Types.ObjectId(String(value));
}

function normalizeVariantIds(values: unknown[]): Types.ObjectId[] {
  const unique = new Map<string, Types.ObjectId>();
  for (const value of values) {
    const id = asObjectId(value, 'variant_id');
    unique.set(id.toHexString(), id);
  }
  return Array.from(unique.entries())
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([, id]) => id);
}

function createFingerprint(input: {
  operationKey: string;
  inventoryLineKey: string;
  variantIds: Types.ObjectId[];
  quantityDelta: number;
  reservationDelta?: number;
  targetInventoryState: string;
}): string {
  return JSON.stringify({
    operationKey: input.operationKey,
    payload: createPayloadFingerprint(input),
  });
}

function createPayloadFingerprint(input: {
  inventoryLineKey: string;
  variantIds: Types.ObjectId[];
  quantityDelta: number;
  reservationDelta?: number;
  targetInventoryState: string;
}): string {
  return JSON.stringify({
    inventoryLineKey: input.inventoryLineKey,
    adjustments: input.variantIds.map((variantId) => ({
      variantId: variantId.toHexString(),
      requestedDelta: input.quantityDelta,
    })),
    reservationDelta: input.reservationDelta,
    targetInventoryState: input.targetInventoryState,
  });
}

export type MarketplaceAppliedDelta = {
  requestedDelta: number;
  appliedDelta: number;
  shortfall: number;
  baseQuantityBefore: number;
  baseQuantityAfter: number;
};

export type MarketplaceCompensationInput = {
  operation: MarketplaceInventoryOperation;
  operationKey: string;
  adjustments: Array<{ appliedDelta: number }>;
};

/** Build an exact inverse without touching stock; callers still execute it through the ledger. */
export function buildMarketplaceInventoryCompensation(input: MarketplaceCompensationInput) {
  const applied = input.adjustments.map((row) => roundInventoryQuantity(row.appliedDelta));
  const first = applied[0];
  if (!applied.length || first === undefined || applied.some((delta) => delta !== first)) {
    throw new Error('marketplace_inventory_compensation_requires_uniform_delta');
  }
  if (first === 0) throw new Error('marketplace_inventory_compensation_has_no_effect');
  return {
    operation: input.operation === 'deduct' ? ('restore' as const) : ('deduct' as const),
    quantityDelta: -first,
    operationVersion: `compensate:${input.operationKey}`,
  };
}

/** Pure arithmetic used by the transaction and regression tests. */
export function computeMarketplaceAppliedDelta(input: {
  operation: MarketplaceInventoryOperation;
  requestedDelta: number;
  baseQuantityBefore: number;
  clampToZero?: boolean;
  outstandingDeduction?: number;
  outstandingRequestedDeduction?: number;
}): MarketplaceAppliedDelta {
  const requestedDelta = roundInventoryQuantity(input.requestedDelta);
  const baseQuantityBefore = normalizeInventoryQuantity(input.baseQuantityBefore);
  let appliedDelta = requestedDelta;

  if (input.operation === 'deduct' && input.clampToZero) {
    appliedDelta = -Math.min(baseQuantityBefore, Math.abs(requestedDelta));
  } else if (input.operation === 'restore') {
    const outstandingApplied = normalizeInventoryQuantity(input.outstandingDeduction);
    const outstandingRequested = normalizeInventoryQuantity(input.outstandingRequestedDeduction);
    const requestedAfterRestore = normalizeInventoryQuantity(outstandingRequested - requestedDelta);
    // Consume any prior oversell shortfall before putting physical units back.
    // Example: requested -5 but only -3 could be applied. A partial restore of
    // +3 leaves two sold units, so only +1 is physically restored (not +3).
    appliedDelta = normalizeInventoryQuantity(
      outstandingApplied - Math.min(outstandingApplied, requestedAfterRestore),
    );
  }

  appliedDelta = roundInventoryQuantity(appliedDelta);
  return {
    requestedDelta,
    appliedDelta,
    shortfall: normalizeInventoryQuantity(Math.abs(requestedDelta) - Math.abs(appliedDelta)),
    baseQuantityBefore,
    baseQuantityAfter: normalizeInventoryQuantity(baseQuantityBefore + appliedDelta),
  };
}

/**
 * Read-only ledger projection used by admin return/reconciliation flows. Only
 * physical deductions and restores participate; reservation movements are a
 * separate hold ledger and must never make a return appear over- or under-sized.
 */
export async function getMarketplaceInventoryOutstandingDeduction(input: {
  channel: MarketplaceInventoryChannel;
  vendorId: string;
  externalOrderId: string | number;
  inventoryLineKey: string;
}): Promise<MarketplaceOutstandingDeduction[]> {
  const movements = await MarketplaceInventoryMovementModel.find({
    channel: input.channel,
    vendorId: String(input.vendorId),
    externalOrderId: String(input.externalOrderId),
    inventoryLineKey: input.inventoryLineKey,
    status: 'applied',
  })
    .lean()
    .exec();
  const byVariant = new Map<string, MarketplaceOutstandingDeduction>();
  for (const movement of movements) {
    if (movement.operation !== 'deduct' && movement.operation !== 'restore') continue;
    for (const adjustment of movement.adjustments ?? []) {
      const variantId = String(adjustment.variantId);
      const current = byVariant.get(variantId) ?? {
        variantId,
        appliedQuantity: 0,
        requestedQuantity: 0,
      };
      const applied = Math.abs(Number(adjustment.appliedDelta) || 0);
      const requested = Math.abs(Number(adjustment.requestedDelta) || 0);
      if (movement.operation === 'deduct') {
        current.appliedQuantity += applied;
        current.requestedQuantity += requested;
      } else {
        current.appliedQuantity -= applied;
        current.requestedQuantity -= requested;
      }
      current.appliedQuantity = normalizeInventoryQuantity(Math.max(0, current.appliedQuantity));
      current.requestedQuantity = normalizeInventoryQuantity(
        Math.max(0, current.requestedQuantity),
      );
      byVariant.set(variantId, current);
    }
  }
  return Array.from(byVariant.values()).filter((row) => row.appliedQuantity > 0);
}

export async function hasMarketplaceInventoryDeduction(input: {
  channel: MarketplaceInventoryChannel;
  vendorId: string;
  externalOrderId: string | number;
  inventoryLineKey: string;
}): Promise<boolean> {
  const movement = await MarketplaceInventoryMovementModel.findOne({
    channel: input.channel,
    vendorId: String(input.vendorId),
    externalOrderId: String(input.externalOrderId),
    inventoryLineKey: input.inventoryLineKey,
    operation: 'deduct',
    status: 'applied',
  })
    .lean()
    .exec();
  return Boolean(movement);
}

async function readVariantBaseQuantity(variantId: Types.ObjectId, session: ClientSession) {
  const product = await ProductModel.findOne({ 'variants._id': variantId }, { 'variants.$': 1 })
    .session(session)
    .lean()
    .exec();
  const inventory = product?.variants?.[0]?.inventory;
  if (!inventory) throw new Error(`variant_not_found:${variantId.toHexString()}`);
  return getInventoryBaseQuantity(inventory);
}

type RestoreBudget = {
  hasDeduction: boolean;
  outstanding: number;
  requestedOutstanding: number;
};

async function getRestoreBudgets(
  identity: {
    channel: MarketplaceInventoryChannel;
    vendorId: string;
    externalOrderId: string;
    inventoryLineKey: string;
  },
  session: ClientSession,
): Promise<{
  budgets: Map<string, RestoreBudget>;
  hasDeduction: boolean;
}> {
  const movements = await MarketplaceInventoryMovementModel.find({
    ...identity,
    status: 'applied',
  })
    .session(session)
    .lean()
    .exec();
  const budgets = new Map<string, RestoreBudget>();
  const hasDeduction = movements.some((movement) => movement.operation === 'deduct');

  for (const movement of movements) {
    for (const adjustment of movement.adjustments) {
      const key = adjustment.variantId.toString();
      const current = budgets.get(key) ?? {
        hasDeduction: false,
        outstanding: 0,
        requestedOutstanding: 0,
      };
      const appliedDelta = roundInventoryQuantity(adjustment.appliedDelta);
      const requestedDelta = roundInventoryQuantity(adjustment.requestedDelta);
      if (movement.operation === 'deduct') {
        current.hasDeduction = true;
      }
      current.outstanding = roundInventoryQuantity(current.outstanding - appliedDelta);
      current.requestedOutstanding = roundInventoryQuantity(
        current.requestedOutstanding - requestedDelta,
      );
      budgets.set(key, current);
    }
  }

  for (const budget of budgets.values()) {
    budget.outstanding = normalizeInventoryQuantity(budget.outstanding);
    budget.requestedOutstanding = normalizeInventoryQuantity(budget.requestedOutstanding);
  }
  return { budgets, hasDeduction };
}

export function isLegacyMarketplaceInventoryOrder(
  order: { inventoryState?: unknown; inventoryLedgerVersion?: unknown },
  baseline: ApplyMarketplaceInventoryMovementInput['legacyBaseline'],
): baseline is NonNullable<ApplyMarketplaceInventoryMovementInput['legacyBaseline']> {
  return (
    Boolean(baseline) &&
    order.inventoryState === 'applied' &&
    Number(order.inventoryLedgerVersion || 0) < MARKETPLACE_INVENTORY_LEDGER_VERSION
  );
}

async function createLegacyDeductionBaseline(input: {
  channel: MarketplaceInventoryChannel;
  vendorId: string;
  externalOrderId: string;
  externalOrderItemId: string;
  inventoryLineKey: string;
  orderDocumentId: Types.ObjectId;
  variantIds: Types.ObjectId[];
  requestedDeduction: number;
  session: ClientSession;
  metadata?: Record<string, unknown>;
}): Promise<Map<string, RestoreBudget>> {
  const requestedDeduction = normalizeInventoryQuantity(input.requestedDeduction);
  if (!requestedDeduction || !hasSupportedInventoryPrecision(input.requestedDeduction)) {
    throw new Error('marketplace_inventory_legacy_baseline_quantity_invalid');
  }
  const requestedDelta = -requestedDeduction;
  const operationVersion = 'legacy-baseline';
  const operationKey = buildMarketplaceInventoryOperationKey({
    channel: input.channel,
    vendorId: input.vendorId,
    externalOrderId: input.externalOrderId,
    externalOrderItemId: input.externalOrderItemId,
    inventoryLineKey: input.inventoryLineKey,
    operation: 'deduct',
    operationVersion,
  });
  const payloadFingerprint = createPayloadFingerprint({
    inventoryLineKey: input.inventoryLineKey,
    variantIds: input.variantIds,
    quantityDelta: requestedDelta,
    targetInventoryState: 'applied',
  });
  const fingerprint = createFingerprint({
    operationKey,
    inventoryLineKey: input.inventoryLineKey,
    variantIds: input.variantIds,
    quantityDelta: requestedDelta,
    targetInventoryState: 'applied',
  });
  const adjustments = [];
  const budgets = new Map<string, RestoreBudget>();

  for (const variantId of input.variantIds) {
    const currentBaseQuantity = await readVariantBaseQuantity(variantId, input.session);
    adjustments.push({
      variantId,
      requestedDelta,
      // The legacy path did not persist how much of an oversell clamp really
      // reached stock. Never invent units: record the unknown as a full
      // shortfall and settle with a zero physical restoration.
      appliedDelta: 0,
      shortfall: requestedDeduction,
      baseQuantityBefore: currentBaseQuantity,
      baseQuantityAfter: currentBaseQuantity,
    });
    budgets.set(variantId.toHexString(), {
      hasDeduction: true,
      outstanding: 0,
      requestedOutstanding: requestedDeduction,
    });
  }

  await MarketplaceInventoryMovementModel.create(
    [
      {
        operationKey,
        fingerprint,
        payloadFingerprint,
        channel: input.channel,
        vendorId: input.vendorId,
        externalOrderId: input.externalOrderId,
        externalOrderItemId: input.externalOrderItemId,
        inventoryLineKey: input.inventoryLineKey,
        operation: 'deduct',
        operationVersion,
        orderDocumentId: input.orderDocumentId,
        adjustments,
        status: 'applied',
        targetInventoryState: 'applied',
        appliedAt: new Date(),
        metadata: {
          ...input.metadata,
          legacyBackfill: true,
          manualReviewRequired: true,
          assumption: 'historical-applied-amount-unknown',
          ledgerVersion: MARKETPLACE_INVENTORY_LEDGER_VERSION,
        },
      },
    ],
    { session: input.session },
  );
  return budgets;
}

function duplicateKeyError(error: unknown): boolean {
  return Number((error as { code?: unknown })?.code) === 11000;
}

function assertMatchingMovement(
  existing: { fingerprint?: string },
  fingerprint: string,
  operationKey: string,
) {
  if (existing.fingerprint !== fingerprint) {
    throw new Error(`marketplace_inventory_operation_conflict:${operationKey}`);
  }
}

function assertMatchingMovementPayload(
  existing: { payloadFingerprint?: string },
  payloadFingerprint: string,
  operationKey: string,
) {
  if (existing.payloadFingerprint !== payloadFingerprint) {
    throw new Error(`marketplace_inventory_operation_conflict:${operationKey}`);
  }
}

function getMovementVariantIds(movement: {
  adjustments?: Array<{ variantId?: unknown }>;
}): string[] {
  return Array.from(
    new Set(
      (movement.adjustments ?? [])
        .map((adjustment) => adjustment.variantId)
        .filter(Boolean)
        .map(String),
    ),
  );
}

function getMovementAdjustments(movement: {
  adjustments?: Array<MarketplaceAppliedDelta & { variantId?: unknown }>;
}): MarketplaceMovementAdjustment[] {
  return (movement.adjustments ?? [])
    .filter((adjustment) => adjustment.variantId)
    .map((adjustment) => ({
      variantId: String(adjustment.variantId),
      requestedDelta: adjustment.requestedDelta,
      appliedDelta: adjustment.appliedDelta,
      shortfall: adjustment.shortfall,
      baseQuantityBefore: adjustment.baseQuantityBefore,
      baseQuantityAfter: adjustment.baseQuantityAfter,
    }));
}

function movementSummary(
  adjustments: Array<
    Pick<MarketplaceAppliedDelta, 'requestedDelta' | 'appliedDelta' | 'shortfall'>
  >,
) {
  return {
    requestedQuantity: normalizeInventoryQuantity(
      adjustments.reduce((sum, adjustment) => sum + Math.abs(adjustment.requestedDelta), 0),
    ),
    appliedQuantity: normalizeInventoryQuantity(
      adjustments.reduce((sum, adjustment) => sum + Math.abs(adjustment.appliedDelta), 0),
    ),
    shortfallQuantity: normalizeInventoryQuantity(
      adjustments.reduce((sum, adjustment) => sum + adjustment.shortfall, 0),
    ),
  };
}

function getMovementSummary(movement: {
  adjustments?: Array<
    Pick<MarketplaceAppliedDelta, 'requestedDelta' | 'appliedDelta' | 'shortfall'>
  >;
}) {
  return movementSummary(movement.adjustments ?? []);
}

function shortfallVariantIds(
  adjustments: Array<{ variantId: unknown; shortfall: number }>,
): string[] {
  return adjustments
    .filter((adjustment) => normalizeInventoryQuantity(adjustment.shortfall) > 0)
    .map((adjustment) => String(adjustment.variantId));
}

async function pushOversoldVariantsToCurrentStock(
  variantIds: string[],
  context: Record<string, unknown>,
): Promise<void> {
  await Promise.all(
    variantIds.map(async (variantId) => {
      try {
        await syncVariantStockById(variantId);
      } catch (error) {
        logErrorLater({
          level: 'error',
          category: 'inventory',
          source: 'marketplace.inventory.oversell-reconciliation-push',
          error,
          metadata: { ...context, variantId },
        });
      }
    }),
  );
}

function operationIdentityFilter(input: {
  channel: MarketplaceInventoryChannel;
  vendorId: string;
  externalOrderId: string;
  inventoryLineKey: string;
  operation: MarketplaceInventoryOperation;
  movementType?: string;
  operationVersion?: string | number;
}) {
  return {
    channel: input.channel,
    vendorId: input.vendorId,
    externalOrderId: input.externalOrderId,
    inventoryLineKey: input.inventoryLineKey,
    ...(input.movementType === undefined
      ? { movementType: { $exists: false } }
      : { movementType: String(input.movementType) }),
    operation: input.operation,
    operationVersion:
      input.operationVersion === undefined ? { $exists: false } : String(input.operationVersion),
  };
}

function orderUpdate(
  input: ApplyMarketplaceInventoryMovementInput,
  summary: ReturnType<typeof movementSummary>,
) {
  const unset = Object.fromEntries((input.orderUnset ?? []).map((field) => [field, 1]));
  const increment = { ...(input.orderInc ?? {}) };
  if (input.orderIncAppliedField) {
    increment[input.orderIncAppliedField] = summary.appliedQuantity;
  }
  const summaryFields = input.preserveInventorySummary
    ? {}
    : {
        inventoryRequestedQuantity: summary.requestedQuantity,
        inventoryAppliedQuantity: summary.appliedQuantity,
        inventoryShortfallQuantity: summary.shortfallQuantity,
        inventoryOversold: summary.shortfallQuantity > 0,
      };
  return {
    $set: {
      ...input.orderSet,
      inventoryState: input.targetInventoryState,
      inventoryLedgerVersion: MARKETPLACE_INVENTORY_LEDGER_VERSION,
      ...summaryFields,
    },
    ...(Object.keys(unset).length ? { $unset: unset } : {}),
    ...(Object.keys(increment).length ? { $inc: increment } : {}),
  };
}

function fmt(value: unknown) {
  return new Intl.NumberFormat('fa-IR').format(Number(value) || 0);
}

function alertMarketplaceInventoryShortfall(
  input: ApplyMarketplaceInventoryMovementInput,
  result: ApplyMarketplaceInventoryMovementResult,
  identity: {
    vendorId: string;
    externalOrderId: string;
    externalOrderItemId: string;
    operationKey: string;
  },
) {
  if (input.operation !== 'deduct' || result.duplicate || result.shortfallQuantity <= 0) return;

  const metadata = {
    channel: input.channel,
    vendorId: identity.vendorId,
    externalOrderId: identity.externalOrderId,
    externalOrderItemId: identity.externalOrderItemId,
    operationKey: identity.operationKey,
    movementId: result.movementId,
    orderDocumentId: String(input.orderDocumentId),
    variantIds: result.variantIds,
    requestedQuantity: result.requestedQuantity,
    appliedQuantity: result.appliedQuantity,
    shortfallQuantity: result.shortfallQuantity,
    metadata: input.metadata,
    reason: 'marketplace_order_quantity_exceeded_current_site_inventory',
  };
  const message =
    `هشدار بیش‌فروشی مارکت‌پلیس: سفارش ${input.channel} ${identity.externalOrderId} ` +
    `به اندازه ${fmt(result.shortfallQuantity)} واحد بیشتر از موجودی قابل کسر ثبت شد.`;

  if (process.env.NODE_ENV !== 'test') {
    logErrorLater({
      level: 'warning',
      category: 'inventory',
      source: 'marketplace.inventory.oversell',
      message,
      metadata,
    });
  }

  notifyAdminInventoryAlertLater({
    title: 'هشدار بیش‌فروشی مارکت‌پلیس',
    dedupeKey: [
      'inventory-oversell',
      input.channel,
      identity.vendorId,
      identity.externalOrderId,
      identity.externalOrderItemId,
      result.movementId,
    ].join(':'),
    payloadSummary: `${input.channel} ${identity.externalOrderId} shortfall=${result.shortfallQuantity}`,
    lines: [
      `کانال: ${input.channel}`,
      `شناسه سفارش: ${identity.externalOrderId}`,
      `شناسه آیتم: ${identity.externalOrderItemId}`,
      `درخواست کسر: ${fmt(result.requestedQuantity)}`,
      `کسر واقعی: ${fmt(result.appliedQuantity)}`,
      `کمبود/بیش‌فروش: ${fmt(result.shortfallQuantity)}`,
      `Variantها: ${result.variantIds.join(', ') || 'نامشخص'}`,
      'کمبود موجودی فقط به‌عنوان هشدار ثبت شد و برای همگام‌سازی مجدد ارسال می‌شود؛ قفل خودکار فروش انجام نمی‌شود.',
    ],
  });
}

/**
 * Atomically records one immutable marketplace movement, applies its stock
 * delta and marks the source order row. A committed movement therefore always
 * has both its product update and its marketplace-order state update; an
 * aborted/crashed transaction has none of them.
 */
export async function applyMarketplaceInventoryMovement(
  input: ApplyMarketplaceInventoryMovementInput,
): Promise<ApplyMarketplaceInventoryMovementResult> {
  if (input.channel === 'snapp' && input.operation === 'reserve') {
    throw new Error('snapp_inventory_reservations_disabled');
  }
  if (!(await isMarketplaceInventorySyncEnabled())) {
    // Keep reading and storing marketplace orders, but never let a read alter
    // the site ledger while the manager has frozen inventory synchronization.
    return {
      operationKey: 'inventory-sync-disabled',
      movementId: '',
      duplicate: false,
      variantIds: [],
      legacyBaselineCreated: false,
      requestedQuantity: 0,
      appliedQuantity: 0,
      shortfallQuantity: 0,
      frozenVariantIds: [],
      oversoldVariantIds: [],
    };
  }
  const vendorId = requiredIdentity(input.vendorId, 'vendor_id');
  const externalOrderId = requiredIdentity(input.externalOrderId, 'order_id');
  const externalOrderItemId = requiredIdentity(input.externalOrderItemId, 'order_item_id');
  const inventoryLineKey = requiredIdentity(
    input.inventoryLineKey ?? `order:${externalOrderId}:item:${externalOrderItemId}`,
    'inventory_line_key',
  );
  const rawQuantityDelta = Number(input.quantityDelta);
  if (!Number.isFinite(rawQuantityDelta) || rawQuantityDelta === 0) {
    throw new Error('marketplace_inventory_quantity_delta_invalid');
  }
  if (!hasSupportedInventoryPrecision(rawQuantityDelta)) {
    throw new Error(
      `marketplace_inventory_quantity_delta_precision_exceeded:${INVENTORY_DECIMAL_PLACES}`,
    );
  }
  const quantityDelta = roundInventoryQuantity(rawQuantityDelta);
  if (!quantityDelta) {
    throw new Error(
      `marketplace_inventory_quantity_delta_below_precision:${INVENTORY_DECIMAL_PLACES}`,
    );
  }
  const rawReservationDelta = input.reservationDelta ?? 0;
  if (!Number.isFinite(Number(rawReservationDelta))) {
    throw new Error('marketplace_inventory_reservation_delta_invalid');
  }
  const reservationDelta = roundInventoryQuantity(Number(rawReservationDelta));
  if (
    input.reservationDelta !== undefined &&
    !hasSupportedInventoryPrecision(Number(rawReservationDelta))
  ) {
    throw new Error(
      `marketplace_inventory_reservation_delta_precision_exceeded:${INVENTORY_DECIMAL_PLACES}`,
    );
  }
  if (reservationDelta && input.operation !== 'deduct') {
    throw new Error('marketplace_inventory_reservation_delta_operation_mismatch');
  }
  if (
    (input.operation === 'deduct' && quantityDelta >= 0) ||
    (input.operation === 'restore' && quantityDelta <= 0) ||
    (input.operation === 'reserve' && quantityDelta <= 0) ||
    (input.operation === 'release' && quantityDelta >= 0)
  ) {
    throw new Error(`marketplace_inventory_operation_delta_mismatch:${input.operation}`);
  }

  const orderDocumentId = asObjectId(input.orderDocumentId, 'order_document_id');
  const variantIds = normalizeVariantIds(input.variantIds);
  if (input.operation === 'deduct' && !variantIds.length) {
    throw new Error('marketplace_inventory_variant_required');
  }
  const operationKey = buildMarketplaceInventoryOperationKey({
    channel: input.channel,
    vendorId,
    externalOrderId,
    externalOrderItemId,
    inventoryLineKey,
    operation: input.operation,
    movementType: input.movementType,
    operationVersion: input.operationVersion,
  });
  const fingerprint = createFingerprint({
    operationKey,
    inventoryLineKey,
    variantIds,
    quantityDelta,
    reservationDelta,
    targetInventoryState: input.targetInventoryState,
  });
  const payloadFingerprint = createPayloadFingerprint({
    inventoryLineKey,
    variantIds,
    quantityDelta,
    reservationDelta,
    targetInventoryState: input.targetInventoryState,
  });

  await ensureMarketplaceInventoryMovementIndexes();
  const session = await mongoose.startSession();

  try {
    const result = await session.withTransaction(
      async (): Promise<ApplyMarketplaceInventoryMovementResult> => {
        const existing = await MarketplaceInventoryMovementModel.findOne({ operationKey })
          .session(session)
          .lean()
          .exec();
        if (existing) {
          assertMatchingMovement(existing, fingerprint, operationKey);
          return {
            operationKey,
            movementId: existing._id.toString(),
            duplicate: true,
            variantIds: getMovementVariantIds(existing),
            legacyBaselineCreated: false,
            frozenVariantIds: [],
            oversoldVariantIds: shortfallVariantIds(existing.adjustments ?? []),
            adjustments: getMovementAdjustments(existing),
            ...getMovementSummary(existing),
          };
        }

        // Upstream APIs can expose the same line through different endpoint-
        // specific identifiers. The immutable line key prevents that aliasing
        // from creating a second logical deduction/restoration.
        const sameLogicalOperation = await MarketplaceInventoryMovementModel.findOne(
          operationIdentityFilter({
            channel: input.channel,
            vendorId,
            externalOrderId,
            inventoryLineKey,
            operation: input.operation,
            movementType: input.movementType,
            operationVersion: input.operationVersion,
          }),
        )
          .session(session)
          .lean()
          .exec();
        if (sameLogicalOperation) {
          assertMatchingMovementPayload(sameLogicalOperation, payloadFingerprint, operationKey);
          return {
            operationKey,
            movementId: sameLogicalOperation._id.toString(),
            duplicate: true,
            variantIds: getMovementVariantIds(sameLogicalOperation),
            legacyBaselineCreated: false,
            frozenVariantIds: [],
            oversoldVariantIds: shortfallVariantIds(sameLogicalOperation.adjustments ?? []),
            adjustments: getMovementAdjustments(sameLogicalOperation),
            ...getMovementSummary(sameLogicalOperation),
          };
        }

        const orderFilter = {
          _id: orderDocumentId,
          ...(input.orderMatch ?? {}),
        };
        const eligibleOrderResult = await input.orderModel
          .findOne(orderFilter, { _id: 1, inventoryState: 1, inventoryLedgerVersion: 1 })
          .session(session)
          .lean()
          .exec();
        const eligibleOrder = eligibleOrderResult as {
          _id?: unknown;
          inventoryState?: unknown;
          inventoryLedgerVersion?: unknown;
        } | null;
        if (!eligibleOrder) {
          throw new Error(`marketplace_inventory_order_state_conflict:${operationKey}`);
        }

        const reservationOperation = input.operation === 'reserve' || input.operation === 'release';
        if (reservationOperation && !variantIds.length) {
          throw new Error('marketplace_inventory_variant_required');
        }
        const restoreLedger =
          input.operation === 'restore'
            ? await getRestoreBudgets(
                { channel: input.channel, vendorId, externalOrderId, inventoryLineKey },
                session,
              )
            : undefined;
        let restoreBudgets = restoreLedger?.budgets;
        let legacyBaselineCreated = false;
        if (
          input.operation === 'restore' &&
          !restoreLedger?.hasDeduction &&
          isLegacyMarketplaceInventoryOrder(eligibleOrder, input.legacyBaseline)
        ) {
          restoreBudgets = await createLegacyDeductionBaseline({
            channel: input.channel,
            vendorId,
            externalOrderId,
            externalOrderItemId,
            inventoryLineKey,
            orderDocumentId,
            variantIds,
            requestedDeduction: input.legacyBaseline.requestedDeduction,
            session,
            metadata: input.legacyBaseline.metadata,
          });
          legacyBaselineCreated = true;
        }
        if (
          input.operation === 'restore' &&
          !restoreLedger?.hasDeduction &&
          !legacyBaselineCreated
        ) {
          throw new Error(`marketplace_inventory_restore_without_deduction:${operationKey}`);
        }
        const appliedVariantIds =
          input.operation === 'restore'
            ? Array.from(restoreBudgets?.entries() ?? [])
                .filter(([, budget]) => budget.hasDeduction)
                .map(([variantId]) => asObjectId(variantId, 'ledger_variant_id'))
                .sort((left, right) => left.toHexString().localeCompare(right.toHexString()))
            : variantIds;
        if (input.operation === 'restore' && input.rejectOverRestore) {
          const outstandingQuantity = Array.from(restoreBudgets?.values() ?? []).reduce(
            (sum, budget) => sum + budget.outstanding,
            0,
          );
          if (Math.abs(quantityDelta) > outstandingQuantity) {
            throw new Error('marketplace_inventory_restore_exceeds_outstanding');
          }
        }
        const adjustments: Array<MarketplaceAppliedDelta & { variantId: Types.ObjectId }> = [];
        for (const variantId of appliedVariantIds) {
          if (reservationOperation) {
            const baseQuantityBefore = await readVariantBaseQuantity(variantId, session);
            await adjustVariantMarketplaceReservation(variantId, input.channel, quantityDelta, {
              session,
              reason: `marketplace:${input.channel}:${input.operation}`,
            });
            adjustments.push({
              variantId,
              requestedDelta: quantityDelta,
              appliedDelta: quantityDelta,
              shortfall: 0,
              baseQuantityBefore,
              baseQuantityAfter: baseQuantityBefore,
            });
            continue;
          }
          const restoreBudget = restoreBudgets?.get(variantId.toHexString());
          if (input.operation === 'restore' && !restoreBudget?.hasDeduction) {
            throw new Error(
              `marketplace_inventory_restore_without_deduction:${operationKey}:${variantId.toHexString()}`,
            );
          }
          const baseQuantityBefore = await readVariantBaseQuantity(variantId, session);
          const applied = computeMarketplaceAppliedDelta({
            operation: input.operation,
            requestedDelta: quantityDelta,
            baseQuantityBefore,
            clampToZero: input.clampToZero,
            outstandingDeduction: restoreBudget?.outstanding,
            outstandingRequestedDeduction: restoreBudget?.requestedOutstanding,
          });
          if (applied.appliedDelta !== 0) {
            await adjustVariantBaseQuantity(variantId, applied.appliedDelta, {
              session,
              clampToZero: false,
              reason: `marketplace:${input.channel}:${input.operation}`,
            });
            // Move the physical bin in the same transaction. Without this the
            // catalog and the warehouse drift apart on every marketplace sale
            // and the WMS parity guard locks the variant out of the floor.
            if (WMS_ENABLED) {
              const bridge =
                applied.appliedDelta < 0 ? consumeWmsStockForOrder : returnWmsStockForOrder;
              await bridge({
                variantId,
                quantity: Math.abs(applied.appliedDelta),
                channel: input.channel,
                orderKey: `${vendorId}:${externalOrderId}:${inventoryLineKey}`,
                idempotencyKeyPrefix: `wms-order:${operationKey}`,
                note: `${input.channel} ${externalOrderId}`,
                session,
              });
            }
          }
          if (reservationDelta) {
            await adjustVariantMarketplaceReservation(variantId, input.channel, reservationDelta, {
              session,
              reason: `marketplace:${input.channel}:legacy-reservation-clear`,
            });
          }
          adjustments.push({ variantId, ...applied });
        }

        const summary = movementSummary(adjustments);
        // A shortfall is a risk signal for reconciliation. It must not mutate
        // the catalog's sellability or create a local variant lock.
        const oversoldVariantIds =
          input.operation === 'deduct' && summary.shortfallQuantity > 0
            ? shortfallVariantIds(adjustments)
            : [];
        const [movement] = await MarketplaceInventoryMovementModel.create(
          [
            {
              operationKey,
              fingerprint,
              payloadFingerprint,
              channel: input.channel,
              vendorId,
              externalOrderId,
              externalOrderItemId,
              inventoryLineKey,
              operation: input.operation,
              movementType: input.movementType,
              operationVersion:
                input.operationVersion === undefined ? undefined : String(input.operationVersion),
              orderDocumentId,
              adjustments,
              status: 'applied',
              targetInventoryState: input.targetInventoryState,
              appliedAt: new Date(),
              metadata: input.metadata,
            },
          ],
          { session },
        );

        const marked = await input.orderModel.updateOne(orderFilter, orderUpdate(input, summary), {
          session,
        });
        if (marked.matchedCount !== 1) {
          throw new Error(`marketplace_inventory_order_state_conflict:${operationKey}`);
        }

        return {
          operationKey,
          movementId: movement._id.toString(),
          duplicate: false,
          variantIds: appliedVariantIds.map(String),
          legacyBaselineCreated,
          frozenVariantIds: [],
          oversoldVariantIds,
          adjustments: adjustments.map((adjustment) => ({
            variantId: adjustment.variantId.toHexString(),
            requestedDelta: adjustment.requestedDelta,
            appliedDelta: adjustment.appliedDelta,
            shortfall: adjustment.shortfall,
            baseQuantityBefore: adjustment.baseQuantityBefore,
            baseQuantityAfter: adjustment.baseQuantityAfter,
          })),
          ...summary,
        };
      },
      {
        readConcern: { level: 'snapshot' },
        writeConcern: { w: 'majority' },
        readPreference: 'primary',
      },
    );

    if (!result) throw new Error(`marketplace_inventory_transaction_aborted:${operationKey}`);
    if (result.legacyBaselineCreated) {
      console.warn('marketplace inventory legacy amount unknown; stock was not restored', {
        channel: input.channel,
        vendorId,
        externalOrderId,
        externalOrderItemId,
        orderDocumentId: orderDocumentId.toHexString(),
        requestedDeduction: input.legacyBaseline?.requestedDeduction,
        manualReviewRequired: true,
        assumedAppliedDelta: 0,
      });
    }
    if (!result.duplicate) {
      logAuditLater({
        action: 'update',
        entity: 'marketplace-inventory',
        entityId: result.movementId,
        summary: `تغییر موجودی ${input.channel} برای سفارش ${externalOrderId}`,
        metadata: {
          operation: input.operation,
          platform: input.channel,
          account: vendorId,
          orderId: String(externalOrderId),
          orderItemId: String(externalOrderItemId),
          variantIds: result.variantIds,
          requestedQuantity: result.requestedQuantity,
          appliedQuantity: result.appliedQuantity,
          shortfallQuantity: result.shortfallQuantity,
          classification: result.shortfallQuantity > 0 ? 'data_error' : 'none',
          reason: input.metadata?.reason ?? `marketplace:${input.channel}:${input.operation}`,
        },
        severity: result.shortfallQuantity > 0 ? 'high' : 'medium',
      });
    }
    alertMarketplaceInventoryShortfall(input, result, {
      vendorId,
      externalOrderId,
      externalOrderItemId,
      operationKey,
    });
    if (!result.duplicate && result.oversoldVariantIds.length > 0) {
      await pushOversoldVariantsToCurrentStock(result.oversoldVariantIds, {
        channel: input.channel,
        vendorId,
        externalOrderId,
        externalOrderItemId,
        operationKey,
      });
    }
    return result;
  } catch (error) {
    // Two concurrent workers can both observe no movement. The unique index
    // lets only one transaction commit; adopt that winner after the loser gets
    // E11000, but only when its immutable payload is exactly the same.
    if (duplicateKeyError(error)) {
      const existing =
        (await MarketplaceInventoryMovementModel.findOne({ operationKey }).lean()) ||
        (await MarketplaceInventoryMovementModel.findOne(
          operationIdentityFilter({
            channel: input.channel,
            vendorId,
            externalOrderId,
            inventoryLineKey,
            operation: input.operation,
            movementType: input.movementType,
            operationVersion: input.operationVersion,
          }),
        ).lean());
      if (existing) {
        if (existing.operationKey === operationKey) {
          assertMatchingMovement(existing, fingerprint, operationKey);
        } else {
          assertMatchingMovementPayload(existing, payloadFingerprint, operationKey);
        }
        return {
          operationKey,
          movementId: existing._id.toString(),
          duplicate: true,
          variantIds: getMovementVariantIds(existing),
          legacyBaselineCreated: false,
          frozenVariantIds: [],
          oversoldVariantIds: shortfallVariantIds(existing.adjustments ?? []),
          adjustments: getMovementAdjustments(existing),
          ...getMovementSummary(existing),
        };
      }
    }
    if (Number((error as { code?: unknown })?.code) === 20) {
      throw new Error('marketplace_inventory_transactions_required', { cause: error });
    }
    throw error;
  } finally {
    await session.endSession();
  }
}

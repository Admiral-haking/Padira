import SnpOrder from '@/models/snapp/orders';
import SnapVariantModel from '@/models/snapp/variants';
import {
  applyMarketplaceInventoryMovement,
  hasMarketplaceInventoryDeduction,
} from '@/services/inventory/marketplace-order-movement';
import {
  buildSnappReservationReconciliationPlan,
  SNAPP_CONFIRMED_DEDUCTION_MOVEMENT,
  SNAPP_LEGACY_RESERVATION_CLEAR_MOVEMENT,
} from './inventory-policy';

type ReservedOrderLine = {
  _id: unknown;
  vendorId?: string;
  snpOrderId: number;
  snpVariantId: string;
  barcode?: string;
  quantity: number;
  inventoryState?: string;
};

export type SnappReservationReconciliationOptions = {
  dryRun?: boolean;
  batchSize?: number;
  vendorId?: string;
};

export type SnappReservationReconciliationResult = {
  dryRun: boolean;
  scanned: number;
  wouldDeduct: number;
  wouldClear: number;
  deducted: number;
  cleared: number;
  blocked: Array<{ orderId: number; snpVariantId: string; reason: string }>;
  remainingReserved: number;
};

function positiveInteger(value: unknown, fallback: number, max: number): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.min(Math.trunc(parsed), max);
}

function inventoryLineKey(orderId: number, snpVariantId: string): string {
  return `order:${orderId}:item:${snpVariantId}`;
}

async function resolveVariantId(line: ReservedOrderLine): Promise<string | undefined> {
  const candidates = [
    { vendorId: String(line.vendorId ?? ''), snpProductId: String(line.snpVariantId) },
    ...(line.barcode?.trim()
      ? [{ vendorId: String(line.vendorId ?? ''), barcode: line.barcode.trim() }]
      : []),
  ];
  const rows = await SnapVariantModel.find({ $or: candidates }).select({ variantId: 1 }).lean();
  const ids = Array.from(
    new Set(
      rows
        .map((row) => row.variantId)
        .filter(Boolean)
        .map((variantId) => String(variantId)),
    ),
  );
  return ids.length === 1 ? ids[0] : undefined;
}

/**
 * Reconciles only historical SnapShop reservations. New SnapShop orders never
 * enter this flow: confirmation deducts immediately and does not create a
 * reservation. The default is intentionally dry-run so an operator must make
 * the write explicit with `--apply`.
 */
export async function reconcileSnappReservations(
  options: SnappReservationReconciliationOptions = {},
): Promise<SnappReservationReconciliationResult> {
  const dryRun = options.dryRun !== false;
  const batchSize = positiveInteger(options.batchSize, 100, 1000);
  const vendorId = options.vendorId?.trim();
  const query = {
    inventoryState: 'reserved',
    ...(vendorId ? { vendorId } : {}),
  };
  const rows = (await SnpOrder.find(query)
    .sort({ _id: 1 })
    .limit(batchSize)
    .lean()) as unknown as ReservedOrderLine[];

  const result: SnappReservationReconciliationResult = {
    dryRun,
    scanned: 0,
    wouldDeduct: 0,
    wouldClear: 0,
    deducted: 0,
    cleared: 0,
    blocked: [],
    remainingReserved: 0,
  };

  for (const line of rows) {
    result.scanned += 1;
    const orderId = Number(line.snpOrderId);
    const quantity = Number(line.quantity);
    const variantId = await resolveVariantId(line);
    const lineKey = inventoryLineKey(orderId, String(line.snpVariantId));
    const hasDeduction = await hasMarketplaceInventoryDeduction({
      channel: 'snapp',
      vendorId: String(line.vendorId ?? ''),
      externalOrderId: orderId,
      inventoryLineKey: lineKey,
    });
    const plan = buildSnappReservationReconciliationPlan({
      inventoryState: line.inventoryState,
      quantity,
      hasDeduction,
      hasVariantMapping: Boolean(variantId),
    });

    if (plan.action === 'blocked') {
      result.blocked.push({
        orderId,
        snpVariantId: String(line.snpVariantId),
        reason: plan.reason,
      });
      continue;
    }

    if (plan.action === 'deduct_and_clear') result.wouldDeduct += 1;
    if (plan.action === 'clear_only') result.wouldClear += 1;
    if (dryRun) continue;
    if (!variantId) {
      result.blocked.push({
        orderId,
        snpVariantId: String(line.snpVariantId),
        reason: 'missing_variant_mapping',
      });
      continue;
    }

    if (plan.action === 'deduct_and_clear') {
      await applyMarketplaceInventoryMovement({
        channel: 'snapp',
        vendorId: String(line.vendorId ?? ''),
        externalOrderId: orderId,
        externalOrderItemId: String(line.snpVariantId),
        inventoryLineKey: lineKey,
        operation: 'deduct',
        movementType: SNAPP_CONFIRMED_DEDUCTION_MOVEMENT,
        operationVersion: 'legacy-reconciliation',
        orderModel: SnpOrder,
        orderDocumentId: line._id,
        orderMatch: { inventoryState: 'reserved', quantity: line.quantity },
        orderSet: {},
        orderUnset: ['inventoryProcessingAt', 'inventoryProcessingOp'],
        targetInventoryState: 'applied',
        variantIds: [variantId],
        quantityDelta: -plan.quantity,
        reservationDelta: -plan.quantity,
        clampToZero: true,
        metadata: {
          movementType: SNAPP_CONFIRMED_DEDUCTION_MOVEMENT,
          reason: 'legacy-reservation-reconciliation',
        },
      });
      result.deducted += 1;
    } else {
      await applyMarketplaceInventoryMovement({
        channel: 'snapp',
        vendorId: String(line.vendorId ?? ''),
        externalOrderId: orderId,
        externalOrderItemId: String(line.snpVariantId),
        inventoryLineKey: lineKey,
        operation: 'release',
        movementType: SNAPP_LEGACY_RESERVATION_CLEAR_MOVEMENT,
        operationVersion: 'legacy-reservation-clear',
        orderModel: SnpOrder,
        orderDocumentId: line._id,
        orderMatch: { inventoryState: 'reserved', quantity: line.quantity },
        orderSet: {},
        orderUnset: ['inventoryProcessingAt', 'inventoryProcessingOp'],
        preserveInventorySummary: true,
        targetInventoryState: 'applied',
        variantIds: [variantId],
        quantityDelta: -plan.quantity,
        metadata: {
          movementType: SNAPP_LEGACY_RESERVATION_CLEAR_MOVEMENT,
          reason: 'legacy-reservation-reconciliation',
        },
      });
      result.cleared += 1;
    }
  }

  result.remainingReserved = await SnpOrder.countDocuments(query);
  return result;
}

import SnpOrder from '@/models/snapp/orders';
import {
  applyMarketplaceInventoryMovement,
  getMarketplaceInventoryOutstandingDeduction,
} from '@/services/inventory/marketplace-order-movement';
import { syncVariantStockById } from '@/services/sync/service-stock';
import { logAuditLater } from '@/observability/audit-log';
import {
  SNAPP_MANUAL_RETURN_MOVEMENT,
  validateSnappManualReturnQuantity,
} from './inventory-policy';

export type SnappManualReturnLineInput = {
  snpVariantId: string;
  quantity?: number;
};

export type SnappManualReturnResult = {
  ok: true;
  orderId: number;
  reason: string;
  results: Array<{
    lineId: string;
    snpVariantId: string;
    status: 'restored' | 'already_returned';
    requestedQuantity: number;
    appliedQuantity: number;
    movementId?: string;
  }>;
};

function lineKey(orderId: number, snpVariantId: string): string {
  return `order:${orderId}:item:${snpVariantId}`;
}

export async function manuallyReturnSnappOrderInventory(input: {
  vendorId: string;
  orderId: number;
  adminId: string;
  reason: string;
  lines?: SnappManualReturnLineInput[];
}): Promise<SnappManualReturnResult> {
  const reason = String(input.reason ?? '').trim();
  if (reason.length < 3) throw new Error('snapp_manual_return_reason_required');
  if (reason.length > 500) throw new Error('snapp_manual_return_reason_too_long');

  const orderLines = await SnpOrder.find({
    vendorId: input.vendorId,
    snpOrderId: input.orderId,
  }).lean();
  if (!orderLines.length)
    throw Object.assign(new Error('سفارش در سیستم پیدا نشد'), { status: 404 });

  const requestedByLine = new Map(
    (input.lines ?? []).map((line) => [String(line.snpVariantId).trim(), line.quantity]),
  );
  if (requestedByLine.size && requestedByLine.size !== (input.lines ?? []).length) {
    throw new Error('snapp_manual_return_duplicate_line');
  }
  const selectedLines = requestedByLine.size
    ? orderLines.filter((line) => requestedByLine.has(String(line.snpVariantId)))
    : orderLines;
  if (!selectedLines.length) throw new Error('snapp_manual_return_line_not_found');

  const results: SnappManualReturnResult['results'] = [];
  for (const line of selectedLines) {
    const snpVariantId = String(line.snpVariantId);
    const outstanding = await getMarketplaceInventoryOutstandingDeduction({
      channel: 'snapp',
      vendorId: input.vendorId,
      externalOrderId: input.orderId,
      inventoryLineKey: lineKey(input.orderId, snpVariantId),
    });
    if (outstanding.length > 1) {
      throw new Error(`snapp_manual_return_ambiguous_ledger:${snpVariantId}`);
    }
    const outstandingQuantity = outstanding[0]?.appliedQuantity ?? 0;
    if (!outstandingQuantity) {
      results.push({
        lineId: String(line._id),
        snpVariantId,
        status: 'already_returned',
        requestedQuantity: 0,
        appliedQuantity: 0,
      });
      continue;
    }
    const requestedQuantity = validateSnappManualReturnQuantity({
      requestedQuantity: requestedByLine.get(snpVariantId),
      outstandingQuantity,
    });
    const operation = await applyMarketplaceInventoryMovement({
      channel: 'snapp',
      vendorId: input.vendorId,
      externalOrderId: input.orderId,
      externalOrderItemId: snpVariantId,
      inventoryLineKey: lineKey(input.orderId, snpVariantId),
      operation: 'restore',
      movementType: SNAPP_MANUAL_RETURN_MOVEMENT,
      operationVersion: `admin:${input.adminId}:line:${String(line._id)}:quantity:${requestedQuantity}`,
      orderModel: SnpOrder,
      orderDocumentId: line._id,
      orderMatch: { _id: line._id, inventoryState: { $in: ['applied', 'canceled'] } },
      orderSet: {},
      orderUnset: [],
      orderIncAppliedField: 'inventoryReturnedQuantity',
      preserveInventorySummary: true,
      targetInventoryState: 'canceled',
      variantIds: [],
      quantityDelta: requestedQuantity,
      rejectOverRestore: true,
      metadata: {
        movementType: SNAPP_MANUAL_RETURN_MOVEMENT,
        adminId: input.adminId,
        reason,
      },
    });

    for (const variantId of operation.variantIds) {
      await syncVariantStockById(variantId);
    }
    logAuditLater({
      action: 'update',
      entity: 'snapp-order-inventory-return',
      entityId: String(line._id),
      summary: `بازگشت دستی موجودی سفارش اسنپ‌شاپ ${input.orderId}`,
      metadata: {
        adminId: input.adminId,
        vendorId: input.vendorId,
        orderId: input.orderId,
        snpVariantId,
        reason,
        movementType: SNAPP_MANUAL_RETURN_MOVEMENT,
        movementId: operation.movementId,
        requestedQuantity,
        appliedQuantity: operation.appliedQuantity,
        adjustments: operation.adjustments,
      },
      severity: 'high',
    });
    results.push({
      lineId: String(line._id),
      snpVariantId,
      status: 'restored',
      requestedQuantity,
      appliedQuantity: operation.appliedQuantity,
      movementId: operation.movementId,
    });
  }

  return { ok: true, orderId: input.orderId, reason, results };
}

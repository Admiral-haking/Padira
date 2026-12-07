import DgkOrder from '@/models/digikala/orders';
import { markSbsLineResolved } from './sbs-reconciliation';

export function dgkActiveInventoryLineKey(orderId: number, orderItemId: number): string {
  return `order:${orderId}:item:${orderItemId}`;
}

export function dgkShipmentInventoryLineKey(
  orderId: number,
  shipmentId: number,
  variantId: number,
): string {
  return `order:${orderId}:shipment:${shipmentId}:variant:${variantId}`;
}

async function quarantineAmbiguousRows(rows: Array<{ _id: unknown }>, reason: string) {
  await DgkOrder.updateMany(
    { _id: { $in: rows.map((row) => row._id) } },
    {
      $set: {
        inventoryQuarantineReason: reason,
        inventoryQuarantinedAt: new Date(),
      },
    },
  );
  throw new Error(reason);
}

async function assignIdentity(row: any, set: Record<string, unknown>, preferredLineKey: string) {
  const inventoryLineKey = row.inventoryLineKey || preferredLineKey;
  await DgkOrder.updateOne(
    { _id: row._id },
    {
      $set: {
        ...set,
        inventoryLineKey,
      },
      $unset: {
        inventoryQuarantineReason: 1,
        inventoryQuarantinedAt: 1,
      },
    },
  );
  row.inventoryLineKey = inventoryLineKey;
  Object.assign(row, set);
  return row;
}

export async function resolveDgkActiveOrderLine(input: {
  vendorId: string;
  orderId: number;
  variantId: number;
  activeOrderItemId: number;
}) {
  const identity = {
    vendorId: input.vendorId,
    dgkOrderId: input.orderId,
    dgkVariantId: input.variantId,
  };
  const exact = await DgkOrder.find({
    ...identity,
    $or: [
      { dgkActiveOrderItemId: input.activeOrderItemId },
      {
        dgkActiveOrderItemId: { $exists: false },
        dgkOrderItemId: input.activeOrderItemId,
      },
    ],
  }).limit(2);
  if (exact.length > 1) {
    await quarantineAmbiguousRows(
      exact,
      `dgk_order_line_ambiguous:active:${input.vendorId}:${input.orderId}:${input.activeOrderItemId}`,
    );
  }
  if (exact[0]) {
    return assignIdentity(
      exact[0],
      { dgkActiveOrderItemId: input.activeOrderItemId },
      dgkActiveInventoryLineKey(input.orderId, input.activeOrderItemId),
    );
  }

  const unlinked = await DgkOrder.find({
    ...identity,
    $or: [{ dgkActiveOrderItemId: { $exists: false } }, { dgkActiveOrderItemId: null }],
  }).limit(2);
  if (unlinked.length > 1) {
    await quarantineAmbiguousRows(
      unlinked,
      `dgk_order_line_ambiguous:active-fallback:${input.vendorId}:${input.orderId}:${input.variantId}`,
    );
  }
  if (!unlinked[0]) return null;
  return assignIdentity(
    unlinked[0],
    { dgkActiveOrderItemId: input.activeOrderItemId },
    unlinked[0].inventoryLineKey ||
      dgkActiveInventoryLineKey(input.orderId, input.activeOrderItemId),
  );
}

export async function resolveDgkHistoryOrderLine(input: {
  vendorId: string;
  orderId: number;
  variantId: number;
  shipmentId: number;
}) {
  const identity = {
    vendorId: input.vendorId,
    dgkOrderId: input.orderId,
    dgkVariantId: input.variantId,
  };
  const exact = await DgkOrder.find({
    ...identity,
    $or: [
      { dgkShipmentId: input.shipmentId },
      {
        dgkShipmentId: { $exists: false },
        dgkOrderItemId: input.shipmentId,
      },
    ],
  }).limit(2);
  if (exact.length > 1) {
    await quarantineAmbiguousRows(
      exact,
      `dgk_order_line_ambiguous:history:${input.vendorId}:${input.orderId}:${input.shipmentId}:${input.variantId}`,
    );
  }
  if (exact[0]) {
    return assignIdentity(
      exact[0],
      { dgkShipmentId: input.shipmentId },
      exact[0].inventoryLineKey ||
        dgkShipmentInventoryLineKey(input.orderId, input.shipmentId, input.variantId),
    );
  }

  const unlinked = await DgkOrder.find({
    ...identity,
    $or: [{ dgkShipmentId: { $exists: false } }, { dgkShipmentId: null }],
  }).limit(2);
  if (unlinked.length > 1) {
    await quarantineAmbiguousRows(
      unlinked,
      `dgk_order_line_ambiguous:history-fallback:${input.vendorId}:${input.orderId}:${input.variantId}`,
    );
  }
  if (!unlinked[0]) return null;
  return assignIdentity(
    unlinked[0],
    { dgkShipmentId: input.shipmentId },
    unlinked[0].inventoryLineKey ||
      (unlinked[0].dgkActiveOrderItemId
        ? dgkActiveInventoryLineKey(input.orderId, unlinked[0].dgkActiveOrderItemId)
        : dgkShipmentInventoryLineKey(input.orderId, input.shipmentId, input.variantId)),
  );
}

export async function linkDgkSbsOrderLine(input: {
  vendorId: string;
  orderId: number;
  activeOrderItemId: number;
  variantId?: number;
  shipmentId?: number;
  status: 'pending' | 'processed' | 'returned' | 'canceled';
}) {
  const matches = await DgkOrder.find({
    vendorId: input.vendorId,
    dgkOrderId: input.orderId,
    ...(input.variantId !== undefined ? { dgkVariantId: input.variantId } : {}),
    $or: [
      { dgkActiveOrderItemId: input.activeOrderItemId },
      {
        dgkActiveOrderItemId: { $exists: false },
        dgkOrderItemId: input.activeOrderItemId,
      },
    ],
  }).limit(2);
  if (matches.length > 1) {
    await quarantineAmbiguousRows(
      matches,
      `dgk_order_line_ambiguous:sbs:${input.vendorId}:${input.orderId}:${input.activeOrderItemId}`,
    );
  }
  if (!matches[0]) return null;
  return assignIdentity(
    matches[0],
    {
      dgkActiveOrderItemId: input.activeOrderItemId,
      ...(input.shipmentId ? { dgkShipmentId: input.shipmentId } : {}),
      status: input.status,
    },
    matches[0].inventoryLineKey ||
      dgkActiveInventoryLineKey(input.orderId, input.activeOrderItemId),
  ).then(async (row) => {
    await markSbsLineResolved(input);
    return row;
  });
}

import ProductModel from '@/models/catalog/Product';
import { logErrorLater } from '@/observability/error-log';
import { syncVariantStockById } from '@/services/sync/service-stock';
import DgkVariantModel from '@/models/digikala/variants';
import DgkOrder from '@/models/digikala/orders';
import { applyMarketplaceInventoryMovement } from '@/services/inventory/marketplace-order-movement';
import { resolveSingleMarketplaceVariantId } from '@/services/inventory/marketplace-variant-mapping';

type AdjustDgkOrderStockInput = {
  orderDocId: unknown;
  vendorId: string;
  barcode?: string;
  dgkVariantId: number;
  quantity: number;
  direction: 'decrement' | 'increment';
  operationVersion?: string | number;
  targetInventoryState?: 'applied' | 'reverted';
  orderSet?: Record<string, unknown>;
};

type DgkOrderStockMappingInput = Pick<
  AdjustDgkOrderStockInput,
  'vendorId' | 'barcode' | 'dgkVariantId'
>;

async function resolveSiteVariantIdByBarcode(barcode: string) {
  const matches = await ProductModel.aggregate<{ variantId: unknown }>([
    { $unwind: '$variants' },
    { $match: { 'variants.barcode': barcode } },
    { $project: { _id: 0, variantId: '$variants._id' } },
    { $limit: 2 },
  ]);

  if (matches.length !== 1 || !matches[0]?.variantId) return null;
  return matches[0].variantId;
}

export function isDgkOrderStockMappingMessage(message: unknown): boolean {
  if (typeof message !== 'string') return false;
  return (
    message.startsWith('dgk_inventory_mapping_missing:') ||
    message.startsWith('dgk_site_variant_mapping_missing:') ||
    message.startsWith('marketplace_inventory_mapping_ambiguous:digikala:')
  );
}

export function isDgkOrderStockMappingError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return isDgkOrderStockMappingMessage(error.message);
}

export async function canResolveDgkOrderStockMapping({
  vendorId,
  barcode,
  dgkVariantId,
}: DgkOrderStockMappingInput): Promise<boolean> {
  const trimmedBarcode = barcode?.trim();
  let inventory = await DgkVariantModel.find(
    { vendorId, dgkVariantId },
    { variantId: 1, barcode: 1 },
  ).lean();

  if (!inventory.length && trimmedBarcode) {
    inventory = await DgkVariantModel.find(
      { vendorId, barcode: trimmedBarcode },
      { variantId: 1, barcode: 1 },
    ).lean();
  }

  if (inventory.some((row) => row.variantId)) return true;
  if (!trimmedBarcode) return false;
  return Boolean(await resolveSiteVariantIdByBarcode(trimmedBarcode));
}

export async function adjustDgkOrderStock({
  orderDocId,
  vendorId,
  barcode,
  dgkVariantId,
  quantity,
  direction,
  operationVersion,
  targetInventoryState: requestedTargetInventoryState,
  orderSet,
}: AdjustDgkOrderStockInput): Promise<number> {
  const trimmedBarcode = barcode?.trim();
  const order = await DgkOrder.findById(orderDocId, {
    dgkOrderId: 1,
    dgkOrderItemId: 1,
    dgkActiveOrderItemId: 1,
    dgkShipmentId: 1,
    inventoryLineKey: 1,
    quantity: 1,
  }).lean();
  if (!order) throw new Error(`dgk_order_missing:${String(orderDocId)}`);
  if (!order.inventoryLineKey) {
    throw new Error(`dgk_inventory_line_key_missing:${String(orderDocId)}`);
  }

  let objectIds: unknown[] = [];
  if (direction === 'decrement') {
    let inventory = await DgkVariantModel.find({
      vendorId,
      dgkVariantId,
    });

    if (!inventory.length && trimmedBarcode) {
      inventory = await DgkVariantModel.find({
        vendorId,
        barcode: trimmedBarcode,
      });
    }
    if (!inventory.length) {
      throw new Error(
        `dgk_inventory_mapping_missing:${vendorId}:${dgkVariantId}:${trimmedBarcode || '-'}`,
      );
    }

    const variantIds = Array.from(
      new Set(inventory.map((x) => x.variantId?.toString()).filter(Boolean)),
    );
    resolveSingleMarketplaceVariantId(variantIds, `digikala:${vendorId}:${dgkVariantId}`);
    if (!variantIds.length && trimmedBarcode) {
      const resolvedVariantId = await resolveSiteVariantIdByBarcode(trimmedBarcode);
      if (resolvedVariantId) {
        await DgkVariantModel.updateMany(
          {
            vendorId,
            $and: [
              { $or: [{ dgkVariantId }, { barcode: trimmedBarcode }] },
              { $or: [{ variantId: { $exists: false } }, { variantId: null }] },
            ],
          },
          { $set: { variantId: resolvedVariantId } },
        );
        inventory = inventory.map((row) => {
          row.variantId = resolvedVariantId as typeof row.variantId;
          return row;
        });
        variantIds.push(String(resolvedVariantId));
      }
    }

    if (!variantIds.length) {
      throw new Error(
        `dgk_site_variant_mapping_missing:${vendorId}:${dgkVariantId}:${trimmedBarcode || '-'}`,
      );
    }
    resolveSingleMarketplaceVariantId(variantIds, `digikala:${vendorId}:${dgkVariantId}`);
    objectIds = Array.from(
      new Map(
        inventory
          .map((x) => x.variantId)
          .filter((id): id is NonNullable<typeof id> => Boolean(id))
          .map((id) => [String(id), id] as const),
      ).values(),
    );
  }

  const signedDelta = direction === 'decrement' ? -quantity : quantity;
  const operation = direction === 'decrement' ? 'deduct' : 'restore';
  const targetInventoryState =
    requestedTargetInventoryState ?? (direction === 'decrement' ? 'applied' : 'reverted');
  const movement = await applyMarketplaceInventoryMovement({
    channel: 'digikala',
    vendorId,
    externalOrderId: order.dgkOrderId,
    externalOrderItemId: order.dgkActiveOrderItemId ?? order.dgkShipmentId ?? order.dgkOrderItemId,
    inventoryLineKey: order.inventoryLineKey,
    operation,
    operationVersion,
    orderModel: DgkOrder,
    orderDocumentId: orderDocId,
    orderMatch: {
      inventoryState:
        direction === 'decrement'
          ? { $in: ['pending', 'processing', 'failed', 'reverted'] }
          : { $in: ['applied', 'processing', 'failed'] },
    },
    orderSet: orderSet ?? {},
    orderUnset: [
      'inventoryProcessingAt',
      'inventoryProcessingOp',
      'inventoryError',
      'inventoryErrorAt',
    ],
    targetInventoryState,
    variantIds: objectIds,
    quantityDelta: signedDelta,
    // The marketplace sale is already final. Record it even when the local
    // physical quantity is lower and floor the local value at zero.
    clampToZero: direction === 'decrement',
    metadata: {
      dgkVariantId,
      barcode: trimmedBarcode,
    },
    legacyBaseline:
      direction === 'increment'
        ? {
            requestedDeduction: order.quantity,
            metadata: {
              dgkVariantId,
              barcode: trimmedBarcode,
            },
          }
        : undefined,
  });

  const pushResults = await Promise.allSettled(
    movement.variantIds.map((variantId) => syncVariantStockById(variantId)),
  );
  pushResults.forEach((result, index) => {
    if (result.status === 'rejected') {
      logErrorLater({
        category: 'sync',
        source: 'digikala.order-stock.push',
        error: result.reason,
        metadata: {
          vendorId,
          dgkVariantId,
          barcode: trimmedBarcode,
          variantId: movement.variantIds[index],
          direction,
          quantity,
        },
      });
    }
  });

  return movement.variantIds.length;
}

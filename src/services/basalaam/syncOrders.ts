import { Types } from 'mongoose';
import BslOrder from '@/models/basalaam/orders';
import { type BslOrder as IBslOrder, bslOrders } from './orders';
import BslVariantModel from '@/models/basalaam/variants';
import { bslOrderToTrack } from './create-tracker-record';
import { syncVariantStockById } from '@/services/sync/service-stock';
import { logErrorLater } from '@/observability/error-log';
import { notifyAdminInventoryAlertLater } from '@/services/notifications/admin-inventory-alert';
import {
  applyMarketplaceInventoryMovement,
  MARKETPLACE_INVENTORY_LEDGER_VERSION,
} from '@/services/inventory/marketplace-order-movement';
import { resolveSingleMarketplaceVariantId } from '@/services/inventory/marketplace-variant-mapping';

// Stop paging once this many consecutive orders are BOTH unchanged and older
// than the 7-day settle window: everything deeper in the (newest-first) cursor
// is already settled, so a full-history rescan every run is pure rate-limit
// burn. An old order whose status DID change resets the streak and still syncs.
export const BSL_ORDER_SETTLED_STOP_STREAK = 30;
const BSL_ORDER_SETTLED_AGE_MS = 1e3 * 60 * 60 * 24 * 7;

/** Basalam statuses that mean the order was canceled or returned. */
export const BSL_CANCELED_STATUS_IDS = [3067, 3233, 6440] as const;

export function isBslCanceledStatus(statusId: unknown): boolean {
  return (BSL_CANCELED_STATUS_IDS as readonly number[]).includes(Number(statusId));
}

/** Reject an invalid cursor chain instead of reporting a partial order scan as successful. */
export function resolveBslNextOrdersCursor(input: {
  requestedCursor: string;
  nextCursor?: string | null;
}): string | null {
  const next = String(input.nextCursor ?? '').trim();
  if (!next) return null;
  if (next === input.requestedCursor) {
    throw new Error('basalaam_orders_pagination_cursor_repeated');
  }
  return next;
}

export type BslInventoryDecision =
  | 'reserve'
  | 'deduct'
  | 'restore'
  | 'release'
  | 'settled'
  | 'backlog';

export function hasBslShipmentEvidence(order: Pick<IBslOrder, 'post_receipt'>): boolean {
  return Boolean(String(order.post_receipt?.tracking_code ?? '').trim());
}

function bslShipmentFields(order: IBslOrder) {
  const receipt = order.post_receipt;
  const trackingCode = String(receipt?.tracking_code ?? '').trim();
  return {
    trackingCode: trackingCode || undefined,
    shipmentNumber: receipt?.id ? String(receipt.id) : undefined,
    trackingLink: String(receipt?.tracking_link ?? '').trim() || undefined,
    shippingMethod: order.shipping_method?.current?.title || undefined,
    ...(trackingCode
      ? { shippedAt: receipt?.updated_at || receipt?.created_at || new Date() }
      : {}),
  };
}

/** A shipment can appear after the order status has already settled. */
export function hasBslShipmentChange(
  order: Pick<IBslOrder, 'post_receipt' | 'shipping_method'>,
  existing: {
    trackingCode?: string;
    shipmentNumber?: string;
    trackingLink?: string;
    shippingMethod?: string;
    shippedAt?: Date | string;
  },
): boolean {
  const next = bslShipmentFields(order as IBslOrder);
  const nextShippedAt = next.shippedAt ? new Date(next.shippedAt).getTime() : null;
  const existingShippedAt = existing.shippedAt ? new Date(existing.shippedAt).getTime() : null;
  return Boolean(
    (next.trackingCode && next.trackingCode !== existing.trackingCode) ||
    (next.shipmentNumber && next.shipmentNumber !== existing.shipmentNumber) ||
    (next.trackingLink && next.trackingLink !== existing.trackingLink) ||
    (next.shippingMethod && next.shippingMethod !== existing.shippingMethod) ||
    (nextShippedAt !== null && nextShippedAt !== existingShippedAt),
  );
}

/**
 * What an order line still owes the site inventory ledger.
 *
 * Deduction used to fire only while the order sat in «جدید» (3739). An order
 * that Basalam already showed as confirmed/shipped the first time this sync saw
 * it therefore missed its only deduction window and was then treated as settled
 * forever — it sold on Basalam and never left site stock. Every live status now
 * deducts; the movement ledger's unique operation key keeps that to exactly one
 * deduction per line no matter how many statuses the order walks through.
 */
export function decideBslInventoryAction(input: {
  statusId: unknown;
  inventoryState?: string | null;
  inventoryProcessingOp?: string | null;
  hasShipmentEvidence?: boolean;
  updatedAt: string | Date;
  now?: number;
}): BslInventoryDecision {
  const { inventoryState, inventoryProcessingOp } = input;
  const restoreInFlight =
    (inventoryState === 'processing' || inventoryState === 'failed') &&
    inventoryProcessingOp === 'restore';
  const reservationInFlight =
    (inventoryState === 'processing' || inventoryState === 'failed') &&
    (inventoryProcessingOp === 'reserve' || inventoryProcessingOp === 'release');

  if (isBslCanceledStatus(input.statusId)) {
    // Only stock that actually left can come back; a line that never deducted
    // has nothing to return.
    if (inventoryState === 'reserved') return 'release';
    if (reservationInFlight && inventoryProcessingOp === 'release') return 'release';
    return inventoryState === 'applied' || restoreInFlight ? 'restore' : 'settled';
  }

  if (inventoryState === 'applied') return 'settled';
  if (inventoryState === 'reserved') return input.hasShipmentEvidence ? 'deduct' : 'settled';
  if (reservationInFlight) return inventoryProcessingOp as 'reserve' | 'release';
  // A restore that is mid-flight must be allowed to finish as a restore.
  if (restoreInFlight) return 'settled';

  // A ledger-marked failed/applying deduction is not ambiguous historical
  // stock: we know no deduction committed. Retry it after the product mapping
  // is repaired even when the order is now older than the settle window.
  if (
    (inventoryState === 'failed' || inventoryState === 'processing') &&
    inventoryProcessingOp === 'apply'
  ) {
    return 'deduct';
  }

  // Live order that never left site stock. Deduct it — but only inside the
  // settle window: silently re-deducting months of history would double-count
  // against quantities an operator has long since corrected by hand.
  const updatedAtMs = new Date(input.updatedAt).getTime();
  const isStale =
    Number.isFinite(updatedAtMs) &&
    updatedAtMs < (input.now ?? Date.now()) - BSL_ORDER_SETTLED_AGE_MS;
  if (isStale) return 'backlog';
  return input.hasShipmentEvidence ? 'deduct' : 'reserve';
}

export async function bslSyncOrders(vendorId: string) {
  let nextCursor: string | null = '';

  let stopped = false;
  let settledStreak = 0;
  let failedOrders = 0;

  while (nextCursor !== null && !stopped) {
    const requestedCursor = nextCursor;
    let res;
    try {
      res = await bslOrders(vendorId, requestedCursor);
    } catch (err: any) {
      console.error('bsl order page fetch failed', vendorId, err?.status, err?.message);
      throw err;
    }

    console.log(`bsl order sync cursor=${requestedCursor || 'start'}`);

    nextCursor = resolveBslNextOrdersCursor({
      requestedCursor,
      nextCursor: res.next_cursor,
    });

    for (let index = 0; index < res.data.length; index++) {
      if (stopped) break;

      // Isolate each order: one bad order must not abort the whole vendor run
      // and silently drop every later order.
      try {
        const order = res.data[index];
        const decided = await bslOrderCreateDecide(order, vendorId);

        await bslOrderToTrack(order, vendorId);

        const isSettledAge =
          new Date(order.updated_at).getTime() < Date.now() - BSL_ORDER_SETTLED_AGE_MS;
        if (decided.unchanged && isSettledAge) {
          settledStreak += 1;
          if (settledStreak >= BSL_ORDER_SETTLED_STOP_STREAK) {
            stopped = true;
            break;
          }
        } else {
          settledStreak = 0;
        }

        for (const product of decided.products) {
          const {
            quantity,
            variantIds,
            orderDocId,
            targetInventoryState,
            operation,
            bslOrderId,
            bslOrderItemId,
          } = product;
          const validVariantIds = variantIds.filter(Boolean);
          if (operation !== 'restore' && !validVariantIds.length) continue;

          if (operation === 'reserve' || operation === 'release') {
            const movement = await applyMarketplaceInventoryMovement({
              channel: 'basalaam',
              vendorId,
              externalOrderId: bslOrderId,
              externalOrderItemId: bslOrderItemId,
              inventoryLineKey: `order:${bslOrderId}:item:${bslOrderItemId}`,
              operation,
              orderModel: BslOrder,
              orderDocumentId: orderDocId,
              orderMatch:
                operation === 'reserve'
                  ? {
                      $or: [
                        { inventoryState: 'pending' },
                        { inventoryState: 'processing', inventoryProcessingOp: 'reserve' },
                        { inventoryState: 'failed', inventoryProcessingOp: 'reserve' },
                      ],
                    }
                  : {
                      $or: [
                        { inventoryState: 'reserved' },
                        { inventoryState: 'processing', inventoryProcessingOp: 'release' },
                        { inventoryState: 'failed', inventoryProcessingOp: 'release' },
                      ],
                    },
              orderSet: {},
              orderUnset: ['inventoryProcessingAt', 'inventoryProcessingOp'],
              targetInventoryState: operation === 'reserve' ? 'reserved' : 'pending',
              variantIds: validVariantIds,
              quantityDelta: operation === 'reserve' ? -quantity : -quantity,
              metadata: { bslOrderId, bslOrderItemId },
            });
            await Promise.allSettled(
              movement.variantIds.map((variantId) => syncVariantStockById(variantId)),
            );
            continue;
          }

          try {
            const movement = await applyMarketplaceInventoryMovement({
              channel: 'basalaam',
              vendorId,
              externalOrderId: bslOrderId,
              externalOrderItemId: bslOrderItemId,
              inventoryLineKey: `order:${bslOrderId}:item:${bslOrderItemId}`,
              operation,
              orderModel: BslOrder,
              orderDocumentId: orderDocId,
              orderMatch:
                operation === 'deduct'
                  ? {
                      $or: [
                        { inventoryState: 'pending' },
                        { inventoryState: 'reserved' },
                        { inventoryState: 'processing', inventoryProcessingOp: { $ne: 'restore' } },
                        { inventoryState: 'failed', inventoryProcessingOp: { $ne: 'restore' } },
                      ],
                    }
                  : {
                      $or: [
                        { inventoryState: 'applied' },
                        { inventoryState: 'processing', inventoryProcessingOp: 'restore' },
                        { inventoryState: 'failed', inventoryProcessingOp: 'restore' },
                      ],
                    },
              orderSet: {},
              orderUnset: ['inventoryProcessingAt', 'inventoryProcessingOp'],
              targetInventoryState,
              variantIds: validVariantIds,
              quantityDelta: quantity,
              clampToZero: operation === 'deduct',
              metadata: {
                bslOrderId,
                bslOrderItemId,
              },
              legacyBaseline:
                operation === 'restore'
                  ? {
                      requestedDeduction: Math.abs(quantity),
                      metadata: { bslOrderId, bslOrderItemId },
                    }
                  : undefined,
            });
            if (operation === 'deduct' && product.releaseReservationAfterDeduct) {
              await applyMarketplaceInventoryMovement({
                channel: 'basalaam',
                vendorId,
                externalOrderId: bslOrderId,
                externalOrderItemId: bslOrderItemId,
                inventoryLineKey: `order:${bslOrderId}:item:${bslOrderItemId}`,
                operation: 'release',
                orderModel: BslOrder,
                orderDocumentId: orderDocId,
                orderMatch: { inventoryState: 'applied' },
                orderSet: {},
                orderUnset: [],
                targetInventoryState: 'applied',
                variantIds: movement.variantIds,
                quantityDelta: quantity,
                metadata: { bslOrderId, bslOrderItemId, reason: 'ship-release' },
              });
            }
            const pushResults = await Promise.allSettled(
              movement.variantIds.map((variantId) => syncVariantStockById(variantId)),
            );
            pushResults.forEach((result, pushIndex) => {
              if (result.status === 'rejected') {
                logErrorLater({
                  category: 'sync',
                  source: 'basalaam.order-stock.push',
                  error: result.reason,
                  metadata: {
                    vendorId,
                    orderDocId: String(orderDocId),
                    variantId: movement.variantIds[pushIndex],
                    quantityDelta: quantity,
                  },
                });
              }
            });
          } catch (error) {
            await BslOrder.updateOne(
              { _id: orderDocId, inventoryState: { $ne: targetInventoryState } },
              {
                $set: {
                  ...(operation === 'deduct' ? { inventoryState: 'failed' } : {}),
                  inventoryProcessingOp: operation === 'deduct' ? 'apply' : 'restore',
                },
              },
            );
            throw error;
          }
        }
      } catch (orderError) {
        failedOrders += 1;
        console.error('bsl order sync failed', {
          vendorId,
          order: res.data[index]?.id,
          error: orderError instanceof Error ? orderError.message : orderError,
        });
      }
    }

    await new Promise((res) => setTimeout(res, 1e3));
  }

  if (failedOrders > 0) {
    throw new Error(`bsl_${failedOrders}_orders_failed`);
  }
}

/**
 * A Basalam sale whose product is not linked to a site variant cannot deduct.
 * Park the line in `failed` so it shows up as a real problem and is retried by
 * the next run as soon as the linkage exists, and alert once per transition.
 */
async function flagBslUnlinkedDeduction(input: {
  orderDocId: Types.ObjectId;
  vendorId: string;
  bslOrderId: number;
  bslOrderItemId: number;
  bslProductId: number;
  bslVariantId: number | null;
}) {
  const marked = await BslOrder.updateOne(
    { _id: input.orderDocId, inventoryState: { $nin: ['applied', 'failed'] } },
    { $set: { inventoryState: 'failed', inventoryProcessingOp: 'apply' } },
  );
  if (marked.modifiedCount !== 1) return;

  logErrorLater({
    level: 'warning',
    category: 'inventory',
    source: 'basalaam.order-stock.unlinked',
    message: 'bsl_order_variant_mapping_missing',
    metadata: { ...input, orderDocId: String(input.orderDocId) },
  });
  notifyAdminInventoryAlertLater({
    title: 'سفارش باسلام بدون اتصال به کالای سایت',
    dedupeKey: `bsl-unlinked:${input.vendorId}:${input.bslOrderId}:${input.bslOrderItemId}`,
    payloadSummary: `bsl ${input.bslOrderId} product=${input.bslProductId}`,
    lines: [
      `شناسه سفارش باسلام: ${input.bslOrderId}`,
      `شناسه آیتم: ${input.bslOrderItemId}`,
      `کالای باسلام: ${input.bslProductId} / تنوع: ${input.bslVariantId ?? '-'}`,
      'این کالا به هیچ تنوعی در سایت متصل نیست، بنابراین موجودی سایت کسر نشد.',
      'اقدام پیشنهادی: اتصال کالا را در بخش باسلام برقرار کنید؛ کسر موجودی به‌صورت خودکار در اجرای بعدی انجام می‌شود.',
    ],
  });
}

/**
 * A live order older than the settle window that never deducted is historical
 * backlog. Deducting it now would double-count against stock an operator has
 * already corrected by hand, so record it for review instead of guessing.
 */
async function flagBslInventoryBacklog(input: {
  orderDocId: Types.ObjectId;
  vendorId: string;
  bslOrderId: number;
  bslOrderItemId: number;
  quantity: number;
  updatedAt: string;
}) {
  const marked = await BslOrder.updateOne(
    { _id: input.orderDocId, inventoryBacklogAt: { $exists: false } },
    { $set: { inventoryBacklogAt: new Date() } },
  );
  if (marked.modifiedCount !== 1) return;

  logErrorLater({
    level: 'warning',
    category: 'inventory',
    source: 'basalaam.order-stock.backlog',
    message: 'bsl_order_inventory_never_deducted',
    metadata: { ...input, orderDocId: String(input.orderDocId) },
  });
}

type Pro = {
  variantIds: Types.ObjectId[];
  quantity: number;
  orderDocId: Types.ObjectId;
  targetInventoryState: 'pending' | 'reserved' | 'applied';
  operation: 'reserve' | 'deduct' | 'restore' | 'release';
  releaseReservationAfterDeduct?: boolean;
  bslOrderId: number;
  bslOrderItemId: number;
};
type DecideResult = {
  products: Pro[];
  /** No item was new, status-changed, or claimed — the order is settled. */
  unchanged: boolean;
};
async function bslOrderCreateDecide(order: IBslOrder, vendorId: string): Promise<DecideResult> {
  const { status, items, id, updated_at } = order;

  const products: Pro[] = [];
  let sawChange = false;

  for (const item of items) {
    const exists = await BslOrder.findOne({ vendorId, bslOrderId: id, bslOrderItemId: item.id });
    const decision = decideBslInventoryAction({
      statusId: status.id,
      inventoryState: exists?.inventoryState,
      inventoryProcessingOp: exists?.inventoryProcessingOp,
      hasShipmentEvidence: hasBslShipmentEvidence(order),
      updatedAt: updated_at,
    });
    const shipmentChanged = exists ? hasBslShipmentChange(order, exists) : true;
    if (!exists || exists.bslOrderStatus !== status.id) {
      sawChange = true;
    }

    // Nothing left to do: the status is unchanged and the ledger already
    // matches it. An already-flagged stale line counts as settled for paging
    // too — otherwise the stop-streak never trips and every run rescans the
    // whole order history.
    if (
      exists?.bslOrderStatus === status.id &&
      (decision === 'settled' || (decision === 'backlog' && exists.inventoryBacklogAt)) &&
      !shipmentChanged
    ) {
      continue;
    }

    const inventory = await BslVariantModel.findOne({
      vendorId,
      bslProductId: item.product.id,
      bslVariantId: item.variation?.id || null,
    });

    if (!inventory && !exists) continue;

    const bslOrder = {
      amount: item.price,
      title: item.title,
      vendorId,
      bslProductId: inventory?.bslProductId ?? exists?.bslProductId ?? item.product.id,
      bslVariantId: inventory?.bslVariantId ?? exists?.bslVariantId ?? item.variation?.id ?? null,
      bslOrderId: id,
      bslOrderItemId: item.id,
      bslOrderStatus: status.id,
      bslImageUrl: item.product.photos?.[0]?.original,
      quantity: item.quantity,
      barcode: inventory?.barcode ?? exists?.barcode,
      paymentType: 'cache',
      ...bslShipmentFields(order),
    };

    let orderDoc = exists;
    if (!orderDoc) {
      try {
        orderDoc = await BslOrder.create({
          ...bslOrder,
          inventoryState: 'pending',
          inventoryLedgerVersion: MARKETPLACE_INVENTORY_LEDGER_VERSION,
        });
      } catch (error) {
        // Two overlapping runs raced on the unique (vendorId, order, item)
        // index; adopt the winner's doc instead of aborting the order.
        if ((error as { code?: number })?.code !== 11000) throw error;
        orderDoc = await BslOrder.findOne({ vendorId, bslOrderId: id, bslOrderItemId: item.id });
        if (!orderDoc) throw error;
      }
    } else {
      await BslOrder.updateOne({ _id: orderDoc._id }, { $set: bslOrder });
    }

    const inventories = inventory
      ? await BslVariantModel.find(
          { vendorId, bslProductId: item.product.id, bslVariantId: item.variation?.id || null },
          { variantId: 1 },
        )
      : [];

    if (decision === 'reserve' || decision === 'deduct') {
      const variantIds = inventories.map((x) => x.variantId).filter((x) => !!x);
      if (!inventory?.productId || !variantIds.length) {
        // An unmapped Basalam product used to skip its deduction with no trace:
        // the item kept selling while site stock never moved and nobody knew.
        // Record the failure so it is visible and retried once linked.
        await flagBslUnlinkedDeduction({
          orderDocId: orderDoc._id as Types.ObjectId,
          vendorId,
          bslOrderId: id,
          bslOrderItemId: item.id,
          bslProductId: item.product.id,
          bslVariantId: item.variation?.id ?? null,
        });
        continue;
      }
      const variantId = resolveSingleMarketplaceVariantId(
        variantIds,
        `basalaam:${vendorId}:${id}:${item.id}`,
      );
      sawChange = true;
      products.push({
        variantIds: variantId ? [new Types.ObjectId(variantId)] : [],
        quantity: -item.quantity,
        orderDocId: orderDoc._id as Types.ObjectId,
        targetInventoryState: decision === 'reserve' ? 'reserved' : 'applied',
        operation: decision,
        releaseReservationAfterDeduct:
          decision === 'deduct' && exists?.inventoryState === 'reserved',
        bslOrderId: id,
        bslOrderItemId: item.id,
      });
    }

    if (decision === 'release') {
      sawChange = true;
      products.push({
        variantIds: inventories.map((x) => x.variantId).filter((x) => !!x),
        quantity: item.quantity,
        orderDocId: orderDoc._id as Types.ObjectId,
        targetInventoryState: 'pending',
        operation: 'release',
        bslOrderId: id,
        bslOrderItemId: item.id,
      });
    }

    if (decision === 'restore') {
      sawChange = true;
      products.push({
        variantIds: inventories.map((x) => x.variantId).filter((x) => !!x),
        quantity: item.quantity,
        orderDocId: orderDoc._id as Types.ObjectId,
        targetInventoryState: 'pending',
        operation: 'restore',
        bslOrderId: id,
        bslOrderItemId: item.id,
      });
    }

    if (decision === 'backlog' && !orderDoc.inventoryBacklogAt) {
      await flagBslInventoryBacklog({
        orderDocId: orderDoc._id as Types.ObjectId,
        vendorId,
        bslOrderId: id,
        bslOrderItemId: item.id,
        quantity: item.quantity,
        updatedAt: updated_at,
      });
      sawChange = true;
    }
  }

  return {
    products,
    unchanged: !sawChange,
  };
}

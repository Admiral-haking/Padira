import { snpGetOrders, snpGetVendors } from '@/snapp/api';
import SnpOrder from '@/models/snapp/orders';
import SnapVariantModel from '@/models/snapp/variants';
import { snpOrderToTrack } from './order-to-track';
import { syncVariantStockById } from '@/services/sync/service-stock';
import { snappLineFinal } from '@/snapp/utils/price';
import { logErrorLater } from '@/observability/error-log';
import { notifyAdminInventoryAlertLater } from '@/services/notifications/admin-inventory-alert';
import {
  applyMarketplaceInventoryMovement,
  MARKETPLACE_INVENTORY_LEDGER_VERSION,
} from '@/services/inventory/marketplace-order-movement';
import {
  planSnappInventoryTransition,
  SNAPP_CONFIRMED_DEDUCTION_MOVEMENT,
  SNAPP_LEGACY_RESERVATION_CLEAR_MOVEMENT,
} from './inventory-policy';

export const SNP_LIVE_ITEM_STATUS = 'CONFIRMED';
export const SNP_CANCELED_ITEM_STATUS = 'CANCELED';
export const SNP_FINAL_LIVE_ORDER_STATUS = 'DELIVERED';

export function hasSnpShipmentEvidence(item: Record<string, unknown>): boolean {
  for (const key of ['tracking_code', 'shipment_id', 'shipped_at', 'delivered_at']) {
    const value = item[key];
    if (value !== undefined && value !== null && String(value).trim() !== '') return true;
  }
  const status = String(item.shipment_status ?? '')
    .trim()
    .toUpperCase();
  return ['SHIPPED', 'SENT', 'IN_TRANSIT', 'DELIVERED', 'FULFILLED'].includes(status);
}

/**
 * How many units of this line are still sold, or `undefined` when Snapp reports
 * a status we do not model.
 *
 * An unrecognised status used to collapse to 0, which reads as "everything was
 * canceled" and hands stock back for a line that may well have shipped. Return
 * nothing instead so the caller can leave stock alone and report the status.
 */
export function resolveSnpEffectiveQuantity(item: {
  item_status: string;
  quantity: number;
  canceled_quantity?: number;
  order_status?: string;
}): number | undefined {
  const status = String(item.item_status ?? '')
    .trim()
    .toUpperCase();
  const orderStatus = String(item.order_status ?? '')
    .trim()
    .toUpperCase();
  if (status === SNP_CANCELED_ITEM_STATUS || orderStatus === SNP_CANCELED_ITEM_STATUS) return 0;
  if (status === SNP_LIVE_ITEM_STATUS || orderStatus === SNP_FINAL_LIVE_ORDER_STATUS) {
    return Math.max(Number(item.quantity) - (Number(item.canceled_quantity) || 0), 0);
  }
  return undefined;
}

export function buildSnpInventoryTransition(input: {
  currentRevision?: number;
  fromQuantity: number;
  toQuantity: number;
}) {
  const currentRevision = Math.max(0, Math.trunc(Number(input.currentRevision) || 0));
  const nextRevision = currentRevision + 1;
  return {
    currentRevision,
    nextRevision,
    operationVersion: `revision-${nextRevision}:from-${input.fromQuantity}-to-${input.toQuantity}`,
  };
}

/** Reject an incomplete or looping cursor chain instead of silently skipping orders. */
export function resolveSnpNextOrdersCursor(input: {
  requestedCursor: string;
  nextCursor?: string | null;
  hasMore: boolean;
}): string | null {
  if (!input.hasMore) return null;
  const next = String(input.nextCursor ?? '').trim();
  if (!next) throw new Error('snapp_orders_pagination_cursor_missing');
  if (next === input.requestedCursor) {
    throw new Error('snapp_orders_pagination_cursor_repeated');
  }
  return next;
}

export function shouldParkSnpInventoryRetry(input: {
  inventoryState?: string;
  inventoryError?: string;
  previousQuantity: number;
  nextQuantity: number;
}): boolean {
  return (
    input.inventoryState === 'failed' &&
    input.previousQuantity === input.nextQuantity &&
    input.inventoryError?.startsWith('insufficient_sellable_inventory:') === true
  );
}

/**
 * Park a line that cannot deduct in `failed` so it is visible instead of being
 * retried forever in silence, and alert once per transition into that state.
 */
async function flagSnpUnlinkedDeduction(input: {
  orderDocId: unknown;
  vendorId: string;
  snpOrderId: number;
  snpVariantId: string;
  barcode?: string;
  quantity: number;
}) {
  const marked = await SnpOrder.updateOne(
    { _id: input.orderDocId, inventoryState: { $nin: ['applied', 'failed'] } },
    { $set: { inventoryState: 'failed' } },
  );
  if (marked.modifiedCount !== 1) return;

  logErrorLater({
    level: 'warning',
    category: 'inventory',
    source: 'snapp.order-stock.unlinked',
    message: 'snp_order_variant_mapping_missing',
    metadata: { ...input, orderDocId: String(input.orderDocId) },
  });
  notifyAdminInventoryAlertLater({
    title: 'سفارش اسنپ‌شاپ بدون اتصال به کالای سایت',
    dedupeKey: `snp-unlinked:${input.vendorId}:${input.snpOrderId}:${input.snpVariantId}`,
    payloadSummary: `snapp ${input.snpOrderId} variant=${input.snpVariantId}`,
    lines: [
      `شناسه سفارش اسنپ: ${input.snpOrderId}`,
      `شناسه کالای اسنپ: ${input.snpVariantId}`,
      `بارکد: ${input.barcode || '-'}`,
      `تعداد فروخته‌شده: ${input.quantity}`,
      'این کالا به هیچ تنوعی در سایت متصل نیست، بنابراین موجودی سایت کسر نشد.',
      'اقدام پیشنهادی: اتصال کالا را در بخش اسنپ برقرار کنید؛ کسر موجودی در اجرای بعدی انجام می‌شود.',
    ],
  });
}

/** Surface a Snapp item status this sync does not model yet. */
async function flagSnpUnknownItemStatus(input: {
  orderDocId: unknown;
  vendorId: string;
  snpOrderId: number;
  snpVariantId: string;
  itemStatus: string;
}) {
  logErrorLater({
    level: 'warning',
    category: 'inventory',
    source: 'snapp.order-stock.unknown-status',
    message: 'snp_order_item_status_unmodelled',
    metadata: { ...input, orderDocId: String(input.orderDocId) },
  });
  notifyAdminInventoryAlertLater({
    title: 'وضعیت ناشناخته آیتم سفارش اسنپ‌شاپ',
    dedupeKey: `snp-unknown-status:${input.vendorId}:${input.itemStatus}`,
    payloadSummary: `snapp status=${input.itemStatus}`,
    lines: [
      `وضعیت گزارش‌شده: ${input.itemStatus}`,
      `شناسه سفارش اسنپ: ${input.snpOrderId}`,
      `شناسه کالای اسنپ: ${input.snpVariantId}`,
      'موجودی این آیتم تغییر نکرد تا به‌اشتباه برگشت نخورد.',
      'اقدام پیشنهادی: این وضعیت را به منطق همگام‌سازی سفارش‌های اسنپ اضافه کنید.',
    ],
  });
}

export async function snpSyncOrders(vendorId: string) {
  const { data } = await snpGetVendors(vendorId);

  return Promise.all(
    data.map(async ({ id }) => {
      let cursor: string | null = '';
      let failedOrders = 0;

      try {
        while (cursor !== null) {
          const requestedCursor = cursor;
          const {
            data,
            meta: {
              pagination: { next_cursor, has_more },
            },
          } = await snpGetOrders(vendorId, id, requestedCursor);

          for (let index = 0; index < data.length; index++) {
            // Isolate each order: a single bad order must not abort the
            // whole vendor sync and silently drop every later order.
            try {
              const { order_number, order_status, items } = data[index];

              await snpOrderToTrack(data[index], vendorId);
              for (const item of items) {
                const resolvedQuantity = resolveSnpEffectiveQuantity({
                  ...item,
                  order_status,
                });
                const snpVariantId = item.vendor_product_info_id;
                const barcode = item.sku || undefined;
                // Identify the order line by its OWN variant id; matching "id OR
                // barcode" merged two different items of one order into a single
                // record whenever they shared a barcode, corrupting quantities.
                // The barcode is only a fallback when the id is missing.
                const orderFilter = snpVariantId
                  ? { vendorId, snpOrderId: order_number, snpVariantId }
                  : { vendorId, snpOrderId: order_number, barcode };

                const product = await SnapVariantModel.findOne({
                  vendorId,
                  $or: [{ snpProductId: snpVariantId }, ...(barcode ? [{ barcode }] : [])],
                });
                let old = await SnpOrder.findOne(orderFilter);

                if (!old) {
                  try {
                    old = await SnpOrder.create({
                      amount: snappLineFinal(item),
                      title: product?.displayName || item.sku || snpVariantId,
                      snpVariantId,
                      quantity: 0,
                      barcode,
                      vendorId,
                      snpOrderId: order_number,
                      status: item.item_status,
                      inventoryState: 'pending',
                      inventoryLedgerVersion: MARKETPLACE_INVENTORY_LEDGER_VERSION,
                      inventoryMovementRevision: 0,
                    });
                  } catch (createError) {
                    // Overlapping runs raced on the unique index; adopt the winner.
                    if ((createError as { code?: number })?.code !== 11000) throw createError;
                    old = await SnpOrder.findOne(orderFilter);
                    if (!old) throw createError;
                  }
                }

                if (resolvedQuantity === undefined) {
                  await flagSnpUnknownItemStatus({
                    orderDocId: old._id,
                    vendorId,
                    snpOrderId: order_number,
                    snpVariantId,
                    itemStatus: item.item_status,
                  });
                }
                // An unmodelled status leaves the line exactly as it is: no
                // deduction to invent, and no restore to hand back by accident.
                const effectiveQuantity = resolvedQuantity ?? old.quantity;

                if (
                  shouldParkSnpInventoryRetry({
                    inventoryState: old.inventoryState,
                    inventoryError: old.inventoryError,
                    previousQuantity: old.quantity,
                    nextQuantity: effectiveQuantity,
                  })
                ) {
                  continue;
                }

                const plan = planSnappInventoryTransition({
                  inventoryState: old.inventoryState,
                  storedQuantity: old.quantity,
                  effectiveQuantity,
                });
                const transition = buildSnpInventoryTransition({
                  currentRevision: old.inventoryMovementRevision,
                  fromQuantity: old.quantity,
                  toQuantity: effectiveQuantity,
                });
                const externalOrderItemId = String(snpVariantId || barcode || item.sku || old._id);
                const inventoryLineKey = `order:${order_number}:item:${externalOrderItemId}`;
                const orderSet = {
                  amount: snappLineFinal(item),
                  title: product?.displayName || item.sku || snpVariantId,
                  snpVariantId,
                  quantity: effectiveQuantity,
                  barcode,
                  vendorId,
                  snpOrderId: order_number,
                  status: item.item_status,
                  inventoryMovementRevision: transition.nextRevision,
                };
                const mappedVariantId = product?.variantId;

                if (
                  (plan.action === 'deduct' || plan.action === 'clear_legacy_reservation') &&
                  !mappedVariantId
                ) {
                  await flagSnpUnlinkedDeduction({
                    orderDocId: old._id,
                    vendorId,
                    snpOrderId: order_number,
                    snpVariantId,
                    barcode,
                    quantity: plan.deductionQuantity || plan.releaseReservationQuantity,
                  });
                } else if (plan.action === 'deduct') {
                  try {
                    const movement = await applyMarketplaceInventoryMovement({
                      channel: 'snapp',
                      vendorId,
                      externalOrderId: order_number,
                      externalOrderItemId,
                      inventoryLineKey,
                      operation: 'deduct',
                      movementType: SNAPP_CONFIRMED_DEDUCTION_MOVEMENT,
                      // A confirmed sale is one immutable deduction for this
                      // order line. Repeated provider snapshots are duplicates.
                      operationVersion: 'confirmed',
                      orderModel: SnpOrder,
                      orderDocumentId: old._id,
                      orderMatch: {
                        quantity: old.quantity,
                        inventoryState: { $in: ['pending', 'reserved', 'failed', 'processing'] },
                      },
                      orderSet,
                      orderUnset: ['inventoryProcessingAt', 'inventoryProcessingOp'],
                      targetInventoryState: 'applied',
                      variantIds: [mappedVariantId],
                      quantityDelta: -plan.deductionQuantity,
                      reservationDelta:
                        plan.releaseReservationQuantity > 0
                          ? -plan.releaseReservationQuantity
                          : undefined,
                      clampToZero: true,
                      metadata: {
                        storeId: id,
                        snpVariantId,
                        barcode,
                        effectiveQuantity,
                        movementType: SNAPP_CONFIRMED_DEDUCTION_MOVEMENT,
                      },
                    });

                    const pushResults = await Promise.allSettled(
                      movement.variantIds.map((variantId) => syncVariantStockById(variantId)),
                    );
                    pushResults.forEach((pushResult, pushIndex) => {
                      if (pushResult.status === 'rejected') {
                        logErrorLater({
                          category: 'sync',
                          source: 'snapp.order-stock.push',
                          error: pushResult.reason,
                          metadata: {
                            vendorId,
                            snpOrderId: order_number,
                            snpVariantId,
                            barcode,
                            variantId: movement.variantIds[pushIndex],
                            quantityDelta: -plan.deductionQuantity,
                          },
                        });
                      }
                    });
                  } catch (error) {
                    await SnpOrder.updateOne(
                      { _id: old._id, quantity: old.quantity },
                      {
                        $set: {
                          inventoryState: 'failed',
                          inventoryError: error instanceof Error ? error.message : String(error),
                          inventoryErrorAt: new Date(),
                        },
                      },
                    );
                    throw error;
                  }
                } else if (plan.action === 'clear_legacy_reservation') {
                  const movement = await applyMarketplaceInventoryMovement({
                    channel: 'snapp',
                    vendorId,
                    externalOrderId: order_number,
                    externalOrderItemId,
                    inventoryLineKey,
                    operation: 'release',
                    movementType: SNAPP_LEGACY_RESERVATION_CLEAR_MOVEMENT,
                    operationVersion: 'legacy-reservation-clear',
                    orderModel: SnpOrder,
                    orderDocumentId: old._id,
                    orderMatch: {
                      quantity: old.quantity,
                      inventoryState: { $in: ['reserved', 'failed', 'processing'] },
                    },
                    orderSet,
                    orderUnset: ['inventoryProcessingAt', 'inventoryProcessingOp'],
                    targetInventoryState: 'canceled',
                    variantIds: [mappedVariantId],
                    quantityDelta: -plan.releaseReservationQuantity,
                    metadata: {
                      storeId: id,
                      snpVariantId,
                      barcode,
                      reason: 'clear-legacy-reservation-after-cancellation',
                    },
                  });
                  const pushResults = await Promise.allSettled(
                    movement.variantIds.map((variantId) => syncVariantStockById(variantId)),
                  );
                  pushResults.forEach((pushResult, pushIndex) => {
                    if (pushResult.status === 'rejected') {
                      logErrorLater({
                        category: 'sync',
                        source: 'snapp.order-stock.push',
                        error: pushResult.reason,
                        metadata: {
                          vendorId,
                          snpOrderId: order_number,
                          snpVariantId,
                          barcode,
                          variantId: movement.variantIds[pushIndex],
                          quantityDelta: 0,
                          reason: 'legacy-reservation-clear',
                        },
                      });
                    }
                  });
                } else {
                  await SnpOrder.updateOne(
                    { _id: old._id },
                    {
                      $set: {
                        ...orderSet,
                        inventoryState: plan.targetInventoryState,
                        inventoryLedgerVersion: MARKETPLACE_INVENTORY_LEDGER_VERSION,
                      },
                    },
                  );
                }
              }
            } catch (orderError) {
              failedOrders += 1;
              console.error('snapp order sync failed', {
                order: data[index]?.order_number,
                error: orderError instanceof Error ? orderError.message : orderError,
              });
            }
          }

          cursor = resolveSnpNextOrdersCursor({
            requestedCursor,
            nextCursor: next_cursor,
            hasMore: has_more,
          });
        }
      } catch (error) {
        console.error('snapp vendor order sync failed', {
          vendorId,
          storeId: id,
          error: error instanceof Error ? error.message : error,
        });
        throw error;
      }
      if (failedOrders > 0) {
        throw new Error(`snapp_${failedOrders}_orders_failed`);
      }
    }),
  );
}

import { dgkApiRoutes } from '@/digikala/constants/routes';
import DgkOrder from '@/models/digikala/orders';
import { dgkOrderToTrack } from './create-tracker-record';
import {
  adjustDgkOrderStock,
  canResolveDgkOrderStockMapping,
  isDgkOrderStockMappingError,
} from './order-stock';
import { TrackerModel } from '@/tracking';
import { dgkAuthedGet } from '@/digikala/utils/authed-fetch';
import { MARKETPLACE_INVENTORY_LEDGER_VERSION } from '@/services/inventory/marketplace-order-movement';
import { dgkShipmentInventoryLineKey, resolveDgkHistoryOrderLine } from './order-line-identity';
import DigikalaOrderWatermarkModel from '@/models/sync/DigikalaOrderWatermark';

type DgkReturnSerial = {
  serial?: string | null;
  return_to_warehouse_at?: string | null;
  order_shipped_at?: string | null;
  serial_status?: { key?: string | null };
};

const DEFINITIVE_RETURNED_SERIAL_STATUSES = new Set([
  'returned',
  'return_completed',
  'returned_to_warehouse',
  'return_received',
  'received_by_seller',
  'returned_to_seller',
  'refund_completed',
]);

export const DGK_HISTORY_SETTLED_STOP_STREAK = 50;
export const DGK_HISTORY_FULL_RECONCILE_MS = 6 * 60 * 60 * 1000;

const DEFINITIVE_SHIPPED_SERIAL_STATUSES = new Set([
  'shipped',
  'delivered',
  'sent',
  'handed_to_carrier',
  'in_transit',
]);

const DEFINITIVE_SHIPPED_ORDER_STATUSES = new Set([
  'shipped',
  'delivered',
  'sent',
  'handed_to_carrier',
  'in_transit',
]);

export function hasDgkShipmentEvidence(
  serials: DgkReturnSerial[] | null | undefined,
  orderStatus?: unknown,
): boolean {
  if (
    DEFINITIVE_SHIPPED_ORDER_STATUSES.has(
      String(orderStatus ?? '')
        .trim()
        .toLowerCase(),
    )
  ) {
    return true;
  }
  return (serials ?? []).some(
    (serial) =>
      Boolean(String(serial.order_shipped_at ?? '').trim()) ||
      DEFINITIVE_SHIPPED_SERIAL_STATUSES.has(
        String(serial.serial_status?.key ?? '')
          .trim()
          .toLowerCase(),
      ),
  );
}

export function nextDgkHistorySettledStreak(input: {
  current: number;
  orderCreatedAt: string | Date;
  unchangedAndSettled: boolean;
  now?: number;
}): number {
  const createdAt = new Date(input.orderCreatedAt).getTime();
  const old =
    Number.isFinite(createdAt) && createdAt < (input.now ?? Date.now()) - 1e3 * 60 * 60 * 24 * 7;
  return input.unchangedAndSettled && old ? input.current + 1 : 0;
}

export function countDgkReturnedSerials(
  serials: DgkReturnSerial[] | null | undefined,
  orderedQuantity: number,
): number {
  const definitiveSerials = new Set<string>();
  (serials ?? []).forEach((serial, index) => {
    const isDefinitive =
      Boolean(String(serial.return_to_warehouse_at ?? '').trim()) ||
      DEFINITIVE_RETURNED_SERIAL_STATUSES.has(
        String(serial.serial_status?.key ?? '')
          .trim()
          .toLowerCase(),
      );
    if (!isDefinitive) return;
    const serialIdentity = String(serial.serial ?? '').trim() || `row:${index}`;
    definitiveSerials.add(serialIdentity);
  });
  return Math.min(Math.max(0, Math.trunc(orderedQuantity) || 0), definitiveSerials.size);
}

export function getDgkCumulativeRestoreTarget(input: {
  status: 'processed' | 'returned' | 'canceled' | 'partial_returned';
  quantity: number;
  serials?: DgkReturnSerial[] | null;
  previouslyRestored?: number;
}): number {
  const quantity = Math.max(0, Math.trunc(input.quantity) || 0);
  const previous = Math.min(quantity, Math.max(0, Math.trunc(input.previouslyRestored ?? 0) || 0));
  if (input.status === 'canceled') return quantity;
  if (input.status !== 'returned' && input.status !== 'partial_returned') return previous;
  return Math.max(previous, countDgkReturnedSerials(input.serials, quantity));
}

export function normalizeDgkHistoryStatus(input: {
  status: 'processed' | 'returned' | 'canceled' | 'partial_returned';
  quantity: number;
  restoredQuantity: number;
}): 'pending' | 'processed' | 'returned' | 'canceled' {
  if (input.status === 'canceled') return 'canceled';
  if (input.status === 'processed') return 'processed';
  return input.quantity > 0 && input.restoredQuantity >= input.quantity ? 'returned' : 'processed';
}

/**
 * Maps Digikala's history `order_status.key` onto the vocabulary the ledger
 * logic speaks.
 *
 * The endpoint's own example for a completed row is `{'key': 'confirmed'}`, not
 * `processed`, so comparing the raw key with `=== 'processed'` skipped the stock
 * decrement for confirmed orders entirely — the site kept advertising stock it
 * had already sold. Anything that is not a return or a cancellation is a sale.
 */
export function normalizeDgkHistoryOrderType(
  key: unknown,
): 'processed' | 'returned' | 'canceled' | 'partial_returned' {
  const value = String(key ?? '')
    .trim()
    .toLowerCase();
  if (value === 'canceled' || value === 'cancelled') return 'canceled';
  if (value === 'returned') return 'returned';
  if (value === 'partial_returned' || value === 'partially_returned') return 'partial_returned';
  return 'processed';
}

export function getDgkRestorePlan(input: {
  status: 'processed' | 'returned' | 'canceled' | 'partial_returned';
  quantity: number;
  serials?: DgkReturnSerial[] | null;
  previouslyRestored?: number;
}) {
  const quantity = Math.max(0, Math.trunc(input.quantity) || 0);
  const previouslyRestored = Math.min(
    quantity,
    Math.max(0, Math.trunc(input.previouslyRestored ?? 0) || 0),
  );
  const target = getDgkCumulativeRestoreTarget({
    ...input,
    quantity,
    previouslyRestored,
  });
  return {
    target,
    delta: Math.max(0, target - previouslyRestored),
    operationVersion: `target-${target}`,
    targetInventoryState: target >= quantity ? ('reverted' as const) : ('applied' as const),
    nextStatus: normalizeDgkHistoryStatus({
      status: input.status,
      quantity,
      restoredQuantity: target,
    }),
  };
}

export function shouldSettleDgkFailedDeductionWithoutStock(input: {
  nextStatus: string;
  inventoryState?: string;
  inventoryProcessingOp?: string;
}) {
  return (
    (input.nextStatus === 'canceled' || input.nextStatus === 'returned') &&
    input.inventoryState === 'failed' &&
    input.inventoryProcessingOp === 'deduct'
  );
}

export function isDgkRestoreWithoutDeductionError(error: unknown): boolean {
  return (
    error instanceof Error &&
    error.message.startsWith('marketplace_inventory_restore_without_deduction:')
  );
}

export async function dgkSyncHistoryOrders(vendorId: string) {
  let page = 1;
  let pages = 1;

  const watermark = await DigikalaOrderWatermarkModel.findOne({ vendorId }).lean();
  const fullReconcile =
    !watermark?.lastFullReconcileAt ||
    Date.now() - new Date(watermark.lastFullReconcileAt).getTime() >= DGK_HISTORY_FULL_RECONCILE_MS;
  const lastSeenOrderId = Math.max(0, Number(watermark?.lastSeenOrderId ?? 0) || 0);
  let highestOrderId = lastSeenOrderId;

  let stopped = false;
  let seenItems = 0;
  let createdItems = 0;
  let trackedItems = 0;
  let settledOldStreak = 0;

  try {
    while (page <= pages && !stopped) {
      const {
        data: {
          items,
          pager: { total_pages },
          rate_limit: { current = 1, max = 2, resetTime } = {},
        },
      } = await dgkAuthedGet<IDigikalaOrdersResponse>(
        vendorId,
        dgkApiRoutes.history_orders.concat(`?page=${page}&size=50&sort=id&order=desc`),
      );

      console.log('dgk history orders page', {
        vendorId,
        page,
        totalPages: total_pages,
        items: items.length,
      });

      const pageOrderIds = items
        .map((item) => Number(item.order_id))
        .filter((id) => Number.isFinite(id) && id >= 0);
      highestOrderId = Math.max(highestOrderId, ...pageOrderIds, lastSeenOrderId);

      for (let index = 0; index < items.length; index++) {
        seenItems += 1;
        const {
          product_variant_id,
          order_id,
          shipping_type: { key, title },
          shipment_id,
          quantity,
          total_price,
          payment_type,
          order_status,
          product_supplier_code,
          order_created_at,
          image_src,
          product_url,
          product_variant_title,
          serials,
        } = items[index];

        const exists = await resolveDgkHistoryOrderLine({
          vendorId,
          orderId: order_id,
          variantId: product_variant_id,
          shipmentId: shipment_id,
        });
        const rawStatus = order_status.key;
        // The ledger logic speaks in order *types*; Digikala sends the real key
        // (confirmed / processed / returned / canceled …).
        const orderType = normalizeDgkHistoryOrderType(rawStatus);
        const previousRestored = Math.max(0, Number(exists?.inventoryRestoredQuantity ?? 0) || 0);
        const restorePlan = getDgkRestorePlan({
          status: orderType,
          quantity,
          serials,
          previouslyRestored: previousRestored,
        });
        const shipped = hasDgkShipmentEvidence(serials, rawStatus);
        const {
          target: restoreTarget,
          delta: restoreDelta,
          nextStatus,
          operationVersion,
          targetInventoryState,
        } = restorePlan;

        const trackOrder = () =>
          dgkOrderToTrack({
            vendorId,
            amount: total_price,
            image: image_src,
            order_id,
            quantity,
            title: product_variant_title,
            variant_id: product_variant_id,
            url: product_url,
            trackingCode: `dgExpress-${shipment_id}`,
            shipmentName: title,
            shipmentType: key,
            orderStatus: rawStatus,
            date: new Date(order_created_at),
            notifyPurchase: rawStatus === 'processed',
          });

        if (!exists) {
          const created = await DgkOrder.create({
            vendorId,
            barcode: product_supplier_code,
            dgkVariantId: product_variant_id,
            quantity,
            amount: total_price,
            title: product_variant_title,
            dgkImageUrl: image_src,
            dgkOrderId: order_id,
            status: nextStatus,
            paymentType: 'cache',
            dgkOrderItemId: shipment_id,
            dgkShipmentId: shipment_id,
            inventoryLineKey: dgkShipmentInventoryLineKey(
              order_id,
              shipment_id,
              product_variant_id,
            ),
            inventoryState: 'pending',
            inventoryRestoredQuantity: 0,
            inventoryLedgerVersion: MARKETPLACE_INVENTORY_LEDGER_VERSION,
          });
          await trackOrder();
          trackedItems += 1;
          if (orderType === 'processed' && shipped) {
            await applyDgkHistoryStockChange({
              orderDocId: created._id,
              vendorId,
              barcode: product_supplier_code,
              dgkVariantId: product_variant_id,
              quantity,
              direction: 'decrement',
            });
          }
          createdItems += 1;
          continue;
        }

        const inventoryAlreadySettled =
          (orderType === 'processed' &&
            ((shipped && exists.inventoryState === 'applied') ||
              (!shipped && exists.inventoryState === 'pending'))) ||
          (orderType !== 'processed' &&
            restoreDelta === 0 &&
            (exists.inventoryState === 'pending' ||
              (restoreTarget >= quantity
                ? exists.inventoryState === 'reverted'
                : exists.inventoryState === 'applied')));
        if (exists.status === nextStatus && inventoryAlreadySettled) {
          await trackOrder();
          trackedItems += 1;
          settledOldStreak = nextDgkHistorySettledStreak({
            current: settledOldStreak,
            orderCreatedAt: order_created_at,
            unchangedAndSettled: true,
          });
          if (settledOldStreak >= DGK_HISTORY_SETTLED_STOP_STREAK) {
            stopped = true;
            break;
          }
          continue;
        }

        // A status or ledger change resets the stop streak even for an old
        // order. Late cancellations and returns must be handled before paging
        // can stop; the old implementation stopped before this branch and
        // permanently missed their stock restoration.
        settledOldStreak = 0;

        await DgkOrder.updateOne(
          { _id: exists._id },
          {
            $set: {
              vendorId,
              paymentType: payment_type.key,
              status: nextStatus,
              amount: total_price,
              dgkShipmentId: shipment_id,
            },
          },
        );
        await trackOrder();
        trackedItems += 1;
        if (orderType === 'processed') {
          if (!shipped) {
            // Reservation remains responsible for sellable stock until the
            // platform confirms that the parcel has actually been sent.
            if (exists.inventoryState === 'pending') continue;
            if (exists.inventoryState !== 'applied') continue;
          }
          if (exists.inventoryState !== 'applied') {
            await applyDgkHistoryStockChange({
              orderDocId: exists._id,
              vendorId,
              barcode: product_supplier_code,
              dgkVariantId: product_variant_id,
              quantity,
              direction: 'decrement',
            });
          }
          continue;
        }

        // The order was canceled after its original deduction failed. There is
        // no committed movement to reverse, so settle the order state without
        // creating a baseline or adding stock. This also prevents every later
        // history sync from retrying an impossible restore.
        if (
          shouldSettleDgkFailedDeductionWithoutStock({
            nextStatus: orderType,
            inventoryState: exists.inventoryState,
            inventoryProcessingOp: exists.inventoryProcessingOp,
          })
        ) {
          await TrackerModel.updateOne(
            { serviceId: 'dgk', orderId: `dgk-${order_id}`, vendorId },
            {
              $set: {
                orderStatus: rawStatus,
                shippingServiceName: title,
                shippingServiceId: key,
              },
            },
          );
          await DgkOrder.updateOne(
            {
              _id: exists._id,
              inventoryState: 'failed',
              inventoryProcessingOp: 'deduct',
            },
            {
              $set: {
                inventoryState: 'reverted',
                inventoryLedgerVersion: MARKETPLACE_INVENTORY_LEDGER_VERSION,
              },
              $unset: {
                inventoryProcessingAt: 1,
                inventoryProcessingOp: 1,
                inventoryError: 1,
                inventoryErrorAt: 1,
              },
            },
          );
          continue;
        }

        // No deduction ever committed (for example the first observed state is
        // canceled). There is nothing to restore.
        if (exists.inventoryState === 'pending') {
          if (restoreTarget > previousRestored) {
            await DgkOrder.updateOne(
              { _id: exists._id, inventoryState: 'pending' },
              { $set: { inventoryRestoredQuantity: restoreTarget } },
            );
          }
          continue;
        }

        if (restoreDelta <= 0) {
          if (
            (orderType === 'partial_returned' || orderType === 'returned') &&
            restoreTarget === 0
          ) {
            console.warn('dgk return has no definitive serial evidence; stock unchanged', {
              vendorId,
              orderId: order_id,
              shipmentId: shipment_id,
              dgkVariantId: product_variant_id,
            });
          }
          continue;
        }

        if (
          exists.inventoryState === 'applied' ||
          (exists.inventoryState === 'failed' && exists.inventoryProcessingOp === 'restore')
        ) {
          await TrackerModel.updateOne(
            { serviceId: 'dgk', orderId: `dgk-${order_id}`, vendorId },
            {
              $set: {
                orderStatus: rawStatus,
                shippingServiceName: title,
                shippingServiceId: key,
              },
            },
          );
          await applyDgkHistoryStockChange({
            orderDocId: exists._id,
            vendorId,
            barcode: product_supplier_code,
            dgkVariantId: product_variant_id,
            quantity: restoreDelta,
            direction: 'increment',
            operationVersion,
            targetInventoryState,
            inventoryRestoredQuantity: restoreTarget,
          });
        }
      }

      pages = total_pages;

      // The endpoint is page-based, but is sorted by descending order id. In
      // the normal incremental path, page one is enough until we reach a page
      // that contains only orders already covered by the durable watermark.
      // Every few hours we deliberately scan the complete history so late
      // returns/status changes on old orders are still reconciled.
      const pageIsAtOrBelowWatermark =
        !fullReconcile &&
        page > 0 &&
        pageOrderIds.length > 0 &&
        pageOrderIds.every((id) => id <= lastSeenOrderId);
      if (pageIsAtOrBelowWatermark) stopped = true;

      const rTime = new Date(resetTime?.date || Date.now() + 1e4).getTime();

      const diffMs = rTime - Date.now();

      await new Promise((res) =>
        setTimeout(
          res,
          max - current > 2
            ? Math.min(1500, Math.max(300, Math.ceil(diffMs / Math.max(total_pages, 1))))
            : Math.min(15000, Math.max(0, diffMs) + 1000),
        ),
      );

      page += 1;
    }

    await DigikalaOrderWatermarkModel.updateOne(
      { vendorId },
      {
        $max: { lastSeenOrderId: highestOrderId },
        ...(fullReconcile ? { $set: { lastFullReconcileAt: new Date() } } : {}),
        $setOnInsert: { vendorId },
      },
      { upsert: true },
    );
  } catch (err: any) {
    console.error('dgk history order sync failed', {
      vendorId,
      seenItems,
      createdItems,
      trackedItems,
      message: err?.message ?? err,
      data: err?.data,
    });

    throw err;
  }
}

type DgkHistoryStockChange = {
  orderDocId: unknown;
  vendorId: string;
  barcode?: string;
  dgkVariantId: number;
  quantity: number;
  direction: 'decrement' | 'increment';
  operationVersion?: string | number;
  targetInventoryState?: 'applied' | 'reverted';
  inventoryRestoredQuantity?: number;
};

async function applyDgkHistoryStockChange({
  orderDocId,
  vendorId,
  barcode,
  dgkVariantId,
  quantity,
  direction,
  operationVersion,
  targetInventoryState: requestedTargetInventoryState,
  inventoryRestoredQuantity,
}: DgkHistoryStockChange) {
  const targetState =
    requestedTargetInventoryState ?? (direction === 'decrement' ? 'applied' : 'reverted');
  const current = await DgkOrder.findById(orderDocId, {
    inventoryState: 1,
    inventoryError: 1,
  }).lean();
  if (
    direction === 'decrement' &&
    current?.inventoryState === 'failed' &&
    !(await canResolveDgkOrderStockMapping({ vendorId, barcode, dgkVariantId }))
  ) {
    return;
  }

  try {
    await adjustDgkOrderStock({
      orderDocId,
      vendorId,
      barcode,
      dgkVariantId,
      quantity,
      direction,
      operationVersion,
      targetInventoryState: targetState,
      orderSet: inventoryRestoredQuantity === undefined ? undefined : { inventoryRestoredQuantity },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const restoreWithoutDeduction =
      direction === 'increment' && isDgkRestoreWithoutDeductionError(error);
    const failureSet = restoreWithoutDeduction
      ? {
          // No committed deduction exists, so there is no stock to restore.
          // Quarantine the inconsistent historical row instead of retrying
          // an impossible restore on every history poll.
          inventoryState: 'reverted' as const,
          inventoryLedgerVersion: MARKETPLACE_INVENTORY_LEDGER_VERSION,
          inventoryError: message,
          inventoryErrorAt: new Date(),
        }
      : direction === 'decrement'
        ? {
            inventoryState: 'failed' as const,
            inventoryProcessingOp: 'deduct' as const,
            inventoryError: message,
            inventoryErrorAt: new Date(),
          }
        : {
            // A restore transaction rolls back completely on failure. Keep the
            // prior `applied` state so legacy-baseline eligibility and retries
            // are not destroyed by a transient error.
            inventoryProcessingOp: 'restore' as const,
            inventoryError: message,
            inventoryErrorAt: new Date(),
          };
    const failureFilter = restoreWithoutDeduction
      ? { _id: orderDocId, inventoryState: { $ne: 'reverted' } }
      : direction === 'increment' && inventoryRestoredQuantity !== undefined
        ? {
            _id: orderDocId,
            $or: [
              { inventoryRestoredQuantity: { $exists: false } },
              { inventoryRestoredQuantity: { $lt: inventoryRestoredQuantity } },
            ],
          }
        : { _id: orderDocId, inventoryState: { $ne: targetState } };
    await DgkOrder.updateOne(failureFilter, {
      $set: failureSet,
    });
    if (restoreWithoutDeduction) {
      console.warn('dgk history restore quarantined without committed deduction', {
        vendorId,
        dgkVariantId,
        barcode: barcode || '-',
        orderDocId: String(orderDocId),
        message,
      });
    } else if (isDgkOrderStockMappingError(error)) {
      console.warn('dgk history order stock mapping missing', {
        vendorId,
        dgkVariantId,
        barcode: barcode || '-',
        direction,
        orderDocId: String(orderDocId),
        message,
      });
    } else {
      console.error('dgk history order stock adjustment failed', {
        vendorId,
        dgkVariantId,
        barcode: barcode || '-',
        direction,
        orderDocId: String(orderDocId),
        error,
      });
    }
  }
}

interface IDigikalaOrdersResponse {
  status: 'ok' | 'error';
  data: {
    sort_data: {
      sort_column: string;
      sort_order: 'asc' | 'desc';
      sort_columns: string[];
    };
    pager: {
      page: number;
      item_per_page: number;
      total_pages: number;
      total_rows: number;
    };
    form_data: any[];
    items: Array<{
      product_variant_title: string;
      product_id: number;
      product_variant_id: number;
      order_id: number;
      shipment_id: number;
      order_created_at: string;
      order_status: {
        key: 'processed' | 'returned' | 'canceled' | 'partial_returned';
        title: string;
      };
      category: string;
      product_supplier_code: string;
      product_url: string;
      image_src: string;
      payment_type: {
        key: string;
        title: string;
      };
      sell_type: {
        key: string;
        title: string;
      };
      shipping_type: {
        key: string;
        title: string;
      };
      unit_discount: number;
      unit_price: number;
      lead_time: number;
      serials: Array<{
        serial: string;
        order_shipped_at: string | null;
        return_to_warehouse_at: string | null;
        warehouse_title: string;
        serial_status: {
          key: string;
          title: string;
        };
        return_reason: string | null;
        agent_note: string | null;
      }>;
      quantity: number;
      discount_type: string;
      seller_voucher_title: string | null;
      seller_voucher_amount: number;
      total_price: number;
      cancellation_info: {
        canceled_by: string;
        reason: string;
      } | null;
    }>;
    meta_data: {
      all_categories: Record<string, string>;
      b2b_active: boolean;
    };
    rate_limit: {
      max: number;
      current: number;
      resetTime: {
        date: string;
        timezone_type: number;
        timezone: string;
      };
    };
  };
}

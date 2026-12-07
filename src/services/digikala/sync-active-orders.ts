import { dgkApiRoutes } from '@/digikala/constants/routes';
import DgkOrder from '@/models/digikala/orders';
import { dgkOrderToTrack } from './create-tracker-record';
import { canResolveDgkOrderStockMapping } from './order-stock';
import { dgkAuthedGet } from '@/digikala/utils/authed-fetch';
import { MARKETPLACE_INVENTORY_LEDGER_VERSION } from '@/services/inventory/marketplace-order-movement';
import { dgkActiveInventoryLineKey, resolveDgkActiveOrderLine } from './order-line-identity';

export const ACTIVE_ORDER_DUPLICATE_STOP_STREAK = 50;

export function nextActiveOrderDuplicateStreak(current: number, exists: boolean): number {
  return exists ? current + 1 : 0;
}

export async function upsertDgkActiveOrderTracker(
  vendorId: string,
  item: IDgkOrderResponse['data']['items'][number],
) {
  const {
    supplier_code,
    product_variant_id,
    order_id,
    quantity,
    total_price,
    product_variant_title,
    product_image_url,
    discount_manager,
    order_item_id,
    order_created_at,
  } = item;

  const trackOrder = () =>
    dgkOrderToTrack({
      vendorId,
      discount: discount_manager,
      amount: total_price,
      image: product_image_url,
      order_id,
      quantity,
      title: product_variant_title,
      variant_id: product_variant_id,
      date: new Date(order_created_at),
    });

  const exists = await resolveDgkActiveOrderLine({
    vendorId,
    orderId: order_id,
    variantId: product_variant_id,
    activeOrderItemId: order_item_id,
  });

  if (exists?.inventoryState === 'applied') {
    await trackOrder();
    return { created: false, tracked: true, existedApplied: true };
  }

  if (
    exists?.inventoryState === 'failed' &&
    !(await canResolveDgkOrderStockMapping({
      vendorId,
      barcode: supplier_code,
      dgkVariantId: product_variant_id,
    }))
  ) {
    await trackOrder();
    return { created: false, tracked: true, existedApplied: false };
  }

  let created = false;
  let orderDoc = exists;
  if (!orderDoc) {
    try {
      orderDoc = await DgkOrder.create({
        vendorId,
        barcode: supplier_code,
        dgkVariantId: product_variant_id,
        quantity,
        amount: total_price,
        title: product_variant_title,
        dgkImageUrl: product_image_url,
        dgkOrderId: order_id,
        status: 'pending',
        paymentType: 'cache',
        dgkOrderItemId: order_item_id,
        dgkActiveOrderItemId: order_item_id,
        inventoryLineKey: dgkActiveInventoryLineKey(order_id, order_item_id),
        inventoryState: 'pending',
        inventoryLedgerVersion: MARKETPLACE_INVENTORY_LEDGER_VERSION,
      });
      created = true;
    } catch (error) {
      const duplicate = (error as { code?: number })?.code === 11000;
      if (!duplicate) throw error;
      orderDoc = await resolveDgkActiveOrderLine({
        vendorId,
        orderId: order_id,
        variantId: product_variant_id,
        activeOrderItemId: order_item_id,
      });
      if (!orderDoc) throw error;
    }
  }

  await trackOrder();

  // Active orders are reservations only. Physical/base stock is deducted
  // after Digikala reports shipment evidence in the history endpoint.
  return { created, tracked: true, existedApplied: false, reserved: true };
}

export async function dgkSyncActiveOrders(vendorId: string) {
  let page = 1;
  let pages = 1;

  let stopped = false;
  let duplicateStreak = 0;
  let seenItems = 0;
  let createdItems = 0;
  let trackedItems = 0;

  try {
    while (page <= pages && !stopped) {
      const {
        data: {
          items,
          pager: { total_pages },
          rate_limit: { current = 1, max = 2, resetTime } = {},
        },
      } = await dgkAuthedGet<IDgkOrderResponse>(
        vendorId,
        dgkApiRoutes.active_orders.concat(`?page=${page}&size=50&sort=order_created_at&order=desc`),
      );

      console.log('dgk active orders page', {
        vendorId,
        page,
        totalPages: total_pages,
        items: items.length,
      });

      for (let index = 0; index < items.length; index++) {
        seenItems += 1;
        const result = await upsertDgkActiveOrderTracker(vendorId, items[index]);
        if (result.created) createdItems += 1;
        if (result.tracked) trackedItems += 1;
        duplicateStreak = nextActiveOrderDuplicateStreak(duplicateStreak, result.existedApplied);
        if (duplicateStreak >= ACTIVE_ORDER_DUPLICATE_STOP_STREAK) {
          stopped = true;
          break;
        }
      }

      pages = total_pages;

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
  } catch (err: any) {
    console.error('dgk active order sync failed', {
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

// Sort data interface
interface ISortData {
  sort_column: string;
  sort_order: 'asc' | 'desc';
  sort_columns: string[];
}

// Pager interface
interface IPager {
  page: number;
  item_per_page: number;
  total_pages: number;
  total_rows: number;
}

// Form data interface
interface IFormData {
  created_today: string; // "true" | "false"
}

// Order item interface
interface IOrderItem {
  product_variant_id: number;
  product_image_url: string;
  product_variant_title: string;
  supplier_code: string;
  order_id: number;
  order_item_id: number;
  order_created_at: string; // ISO date string with timezone
  warehouse_status_at: string; // ISO date string with timezone
  commitment_date: string; // ISO date string with timezone
  quantity: number;
  selling_price: number; // Price in IRR (Tomans? Seems like Rials based on values)
  amazing_discount: number;
  discount_manager: number;
  total_price: number;
  cancelable: boolean;
}

// Cancellation reason interface
interface ICancellationReason {
  key: string;
  title: string;
}

// Meta data interface
interface IMetaData {
  cancellation_reasons: Record<string, ICancellationReason>;
}

// Reset time interface
interface IResetTime {
  date: string;
  timezone_type: number;
  timezone: string;
}

// Rate limit interface
interface IRateLimit {
  max: number;
  current: number;
  resetTime: IResetTime;
}

// Main data interface
interface IDgkApiData {
  sort_data: ISortData;
  pager: IPager;
  form_data: IFormData;
  items: IOrderItem[];
  meta_data: IMetaData;
  rate_limit: IRateLimit;
}

// Root response interface
export interface IDgkOrderResponse {
  status: 'ok' | 'error'; // Assuming 'ok' is success, can add other statuses
  data: IDgkApiData;
}

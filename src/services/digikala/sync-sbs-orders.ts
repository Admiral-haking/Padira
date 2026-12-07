import { dgkOpenApiRequest } from './open-api';
import { forceDgkRefreshToken } from '@/digikala/utils/token';
import { TrackerModel } from '@/tracking';
import { linkDgkSbsOrderLine } from './order-line-identity';
import { markSbsLinePending } from './sbs-reconciliation';

/**
 * Sync "Ship-by-Seller" (SBS) orders from Digikala back onto the local order /
 * tracking records.
 *
 * The active-orders sync only ingests *new* orders and never revisits them, so a
 * tracker created there has no postal tracking code and its status is frozen at
 * the initial "pending". Once the seller hands the parcel to the carrier,
 * Digikala exposes the postal tracking code and the shipment status on the
 * ship-by-seller-orders endpoint — this sync brings those back so the site order
 * leaves "ready to ship" and shows its tracking code.
 */

type SbsStatus = { text?: string; text_fa?: string; level?: string };
type SbsVariant = { variantId?: number; orderItemId?: number; title?: string; count?: number };
type SbsOrder = {
  orderId?: number;
  shipmentId?: number;
  trackingCode?: string | null;
  status?: SbsStatus;
  variants?: SbsVariant[];
  address?: { state?: string; city?: string };
  customer_name?: string;
  customer_address?: string;
  customer_postal_code?: string;
  customer_phone_number?: string;
};

const SBS_MAX_PAGES = 30;
const sbsSkipWarnings = new Set<string>();
const sbsMissingLineWarnings = new Set<string>();

function mapSbsStatus(
  status: SbsStatus | undefined,
  trackingCode: string,
): 'pending' | 'processed' | 'returned' | 'canceled' {
  const level = (status?.level ?? status?.text ?? '').toLowerCase();
  switch (level) {
    case 'processed':
    case 'processing':
    case 'edited':
    case 'shipped':
    case 'delivered':
      return 'processed';
    case 'returned':
    case 'failed':
    case 'failed_delivery':
      return 'returned';
    case 'canceled':
    case 'cancelled':
    case 'rejected':
      return 'canceled';
  }

  // Shipped orders often have a null level but a Persian status text and a
  // postal tracking code — treat those as processed/shipped.
  const fa = status?.text_fa ?? '';
  if (/مرجوع|عودت/.test(fa)) return 'returned';
  if (/لغو|رد شد/.test(fa)) return 'canceled';
  if (trackingCode || /ارسال|تحویل|پست|حمل/.test(fa)) return 'processed';
  return 'pending';
}

function summarizeSbsErrorData(data: unknown): string {
  if (!data) return '';
  if (typeof data === 'string') return data.slice(0, 240);
  try {
    return JSON.stringify(data).slice(0, 240);
  } catch {
    return String(data).slice(0, 240);
  }
}

function warnSbsSkipOnce(vendorId: string, err: unknown) {
  const status = (err as { status?: number })?.status ?? 'unknown';
  const data = summarizeSbsErrorData((err as { data?: unknown })?.data);
  const key = `${vendorId}:${status}:${data}`;
  if (sbsSkipWarnings.has(key)) return;
  sbsSkipWarnings.add(key);
  console.warn('dgk SBS sync skipped', {
    vendorId,
    status,
    reason: data || (err instanceof Error ? err.message : String(err)),
  });
}

export async function dgkSyncShipBySellerOrders(vendorId: string) {
  let page = 1;
  let pages = 1;

  try {
    while (page <= pages && page <= SBS_MAX_PAGES) {
      const res = await dgkOpenApiRequest<{
        data?: { items?: SbsOrder[]; pager?: { total_pages?: number } };
      }>({
        vendorId,
        method: 'GET',
        path: ['ship-by-seller-orders'],
        searchParams: new URLSearchParams({
          page: String(page),
          size: '50',
          sort: 'order_date',
          order: 'desc',
        }),
      });

      const payload = res.data as {
        data?: { items?: SbsOrder[]; pager?: { total_pages?: number } };
        items?: SbsOrder[];
        pager?: { total_pages?: number };
      };
      const root = payload?.data ?? payload;
      const items: SbsOrder[] = root?.items ?? [];
      pages = Number(root?.pager?.total_pages ?? 1);

      for (const order of items) {
        const orderId = Number(order?.orderId);
        if (!Number.isFinite(orderId)) continue;

        const trackingCode = String(order?.trackingCode ?? '').trim();
        const statusFa = String(order?.status?.text_fa ?? '').trim();
        const mappedStatus = mapSbsStatus(order?.status, trackingCode);

        // Link SBS shipment identity through its active-order item id. Never
        // update every row of an order: two vendors/order lines can otherwise
        // be merged and later history sync creates a second stock deduction.
        const shipmentId = Number(order?.shipmentId);
        const sbsLines = (order?.variants ?? [])
          .map((variant) => ({
            activeOrderItemId: Number(variant.orderItemId),
            variantId: Number(variant.variantId),
          }))
          .filter((line) => Number.isFinite(line.activeOrderItemId));
        for (const { activeOrderItemId, variantId } of sbsLines) {
          const linked = await linkDgkSbsOrderLine({
            vendorId,
            orderId,
            activeOrderItemId,
            ...(Number.isFinite(variantId) ? { variantId } : {}),
            shipmentId: Number.isFinite(shipmentId) ? shipmentId : undefined,
            status: mappedStatus,
          });
          if (!linked) {
            await markSbsLinePending({
              vendorId,
              orderId,
              activeOrderItemId,
              shipmentId: Number.isFinite(shipmentId) ? shipmentId : undefined,
              ...(Number.isFinite(variantId) ? { variantId } : {}),
              metadata: { statusFa, trackingCode },
            });
            const warningKey = `${vendorId}:${orderId}:${activeOrderItemId}`;
            if (!sbsMissingLineWarnings.has(warningKey)) {
              if (sbsMissingLineWarnings.size >= 10_000) sbsMissingLineWarnings.clear();
              sbsMissingLineWarnings.add(warningKey);
              console.warn('dgk SBS order line not found', {
                vendorId,
                orderId,
                activeOrderItemId,
                shipmentId: Number.isFinite(shipmentId) ? shipmentId : undefined,
              });
            }
          }
        }

        // 2) Push tracking code, status text and customer details onto the tracker.
        const tracker = await TrackerModel.findOne({
          serviceId: 'dgk',
          orderId: `dgk-${orderId}`,
          vendorId,
        });
        if (!tracker) continue;

        let dirty = false;

        if (trackingCode) {
          for (const item of tracker.items) {
            if (item.trackingCode !== trackingCode) {
              item.trackingCode = trackingCode;
              dirty = true;
            }
          }
        }

        if (statusFa && tracker.orderStatus !== statusFa) {
          tracker.orderStatus = statusFa;
          dirty = true;
        }

        const customer: Record<string, string | undefined> = {
          customerName: order?.customer_name,
          customerPhone: order?.customer_phone_number,
          customerPostalCode: order?.customer_postal_code,
          customerAddress: order?.customer_address,
          customerCity: order?.address?.city,
          customerState: order?.address?.state,
        };
        for (const [key, value] of Object.entries(customer)) {
          const v = String(value ?? '').trim();
          if (v && !(tracker as unknown as Record<string, unknown>)[key]) {
            (tracker as unknown as Record<string, unknown>)[key] = v;
            dirty = true;
          }
        }

        if (dirty) await tracker.save();
      }

      page += 1;
      await new Promise((r) => setTimeout(r, 600));
    }
  } catch (err: unknown) {
    const status = (err as { status?: number })?.status;
    // SBS needs the "sbs_orders" scope; some seller accounts return 400/401/403
    // (or 404 when the endpoint is disabled). Orders sync must continue without
    // noisy repeated failures because SBS only enriches shipment tracking data.
    if (status === 401) forceDgkRefreshToken(vendorId).catch(() => undefined);
    if (status === 400 || status === 401 || status === 403 || status === 404) {
      warnSbsSkipOnce(vendorId, err);
      return;
    }
    throw err;
  }
}

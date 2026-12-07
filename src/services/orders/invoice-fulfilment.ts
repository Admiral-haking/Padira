import { Types, type ClientSession } from 'mongoose';
import { InvoiceModel, type InvoiceDocument } from '@/models/orders/Invoice';
import WmsInventoryBalanceModel from '@/models/wms/WmsInventoryBalance';
import { WMS_ENABLED } from '@/lib/feature-flags';
import { logErrorLater } from '@/observability/error-log';
import { notifyAdminInventoryAlertLater } from '@/services/notifications/admin-inventory-alert';
import {
  releaseReservation,
  reserveForOrder,
  shipReservation,
} from '@/services/wms/reservationService';
import {
  adjustVariantBaseQuantity,
  adjustVariantSiteReservation,
} from '@/services/inventory/variant-inventory-state';

const SITE_LEDGER_WAREHOUSE = 'SITE_LEDGER';

/**
 * The order half of the WMS reservation lifecycle.
 *
 * A storefront order used to deduct the catalog quantity the moment it was
 * placed, even though the goods sat in a bin until someone shipped them. Where
 * the warehouse can actually account for a line, the units are now *held*
 * instead: the bin keeps them, they stop being sellable, and they only leave
 * stock when the order is marked posted.
 *
 * Holding is strictly opt-in per line. `reserveForOrder` refuses whenever the
 * variant is not fully binned or its bins disagree with the catalog, and a
 * refusal falls back to the previous deduct-at-order-time behaviour — a
 * warehouse that is not in order must never be able to fail a checkout.
 */

export type InvoiceFulfilmentLine = {
  variantId: Types.ObjectId;
  quantity: number;
  reservationId?: Types.ObjectId;
  warehouseCode?: string;
  shippedAt?: Date;
  releasedAt?: Date;
};

function invoiceKey(invoice: Pick<InvoiceDocument, 'number' | '_id'>): string {
  return invoice.number || String(invoice._id);
}

function currentFulfilment(invoice: InvoiceDocument): InvoiceFulfilmentLine[] {
  const raw = (invoice as unknown as { fulfilment?: InvoiceFulfilmentLine[] }).fulfilment;
  return Array.isArray(raw) ? raw : [];
}

/** The open hold for a line, if this invoice still has one. */
function findActiveHold(invoice: InvoiceDocument, variantId: Types.ObjectId) {
  return currentFulfilment(invoice).find(
    (line) => String(line.variantId) === String(variantId) && !line.shippedAt && !line.releasedAt,
  );
}

/** A hold whose units have already left the building on this order. */
function hasShippedHold(invoice: InvoiceDocument, variantId: Types.ObjectId) {
  return currentFulfilment(invoice).some(
    (line) => String(line.variantId) === String(variantId) && Boolean(line.shippedAt),
  );
}

async function persistFulfilment(
  invoice: InvoiceDocument,
  lines: InvoiceFulfilmentLine[],
  session?: ClientSession,
) {
  (invoice as unknown as { fulfilment?: InvoiceFulfilmentLine[] }).fulfilment = lines;
  await InvoiceModel.updateOne(
    { _id: invoice._id },
    { $set: { fulfilment: lines } },
    session ? { session } : {},
  ).exec();
}

/** Cheap pre-check so unbinned variants never pay for a doomed reservation. */
async function isWmsManagedVariant(variantId: Types.ObjectId, session?: ClientSession) {
  const balance = await WmsInventoryBalanceModel.findOne(
    { variantId, status: 'available', quantity: { $gt: 0 } },
    { _id: 1 },
  )
    .session(session ?? null)
    .lean()
    .exec();
  return Boolean(balance);
}

/**
 * Try to hold a line's units in the warehouse instead of deducting them.
 *
 * Returns false when the line must go down the catalog-deduction path — either
 * the variant is not WMS stock at all, or the warehouse could not vouch for it.
 */
export async function holdInvoiceLineInWarehouse(
  invoice: InvoiceDocument,
  item: { variantId: Types.ObjectId; delta: number },
  session?: ClientSession,
): Promise<boolean> {
  if (findActiveHold(invoice, item.variantId)) return true;
  const useWms = WMS_ENABLED && (await isWmsManagedVariant(item.variantId, session));

  const key = invoiceKey(invoice);
  // An order can be cancelled and revived, and the revival needs a genuinely
  // new hold. Counting the line's spent holds keeps a retry idempotent while
  // making a second round a distinct reservation instead of resurrecting the
  // released one.
  const attempt = currentFulfilment(invoice).filter(
    (line) => String(line.variantId) === String(item.variantId),
  ).length;
  try {
    if (!useWms) {
      // A checkout must never reduce base stock merely because WMS is disabled
      // or this variant is not binned. Keep the units out of sale with the
      // site's reservation ledger; base stock changes only at shipment.
      await adjustVariantSiteReservation(item.variantId, item.delta, {
        session,
        reason: 'invoice:site-ledger:hold',
      });
      await persistFulfilment(
        invoice,
        [
          ...currentFulfilment(invoice),
          { variantId: item.variantId, quantity: item.delta, warehouseCode: SITE_LEDGER_WAREHOUSE },
        ],
        session,
      );
      return true;
    }
    const reservation = await reserveForOrder({
      variantId: String(item.variantId),
      quantity: item.delta,
      idempotencyKey: `invoice:${key}:${String(item.variantId)}:reserve:${attempt}`,
      note: `سفارش ${key}`,
      session,
    });
    if (reservation.status !== 'active') {
      throw new Error(`reservation_not_active:${reservation.status}`);
    }
    await persistFulfilment(
      invoice,
      [
        ...currentFulfilment(invoice),
        {
          variantId: item.variantId,
          quantity: item.delta,
          reservationId: new Types.ObjectId(reservation.reservationId),
          warehouseCode: reservation.warehouseCode,
        },
      ],
      session,
    );
    return true;
  } catch (error) {
    // Parity drift or a bin that cannot cover the line. The sale still has to
    // go through, so fall back and leave a trace of why the floor was skipped.
    logErrorLater({
      level: 'warning',
      category: 'inventory',
      source: 'orders.fulfilment.reserve-fallback',
      message: 'invoice_line_reservation_unavailable',
      error,
      metadata: {
        invoice: key,
        variantId: String(item.variantId),
        quantity: item.delta,
      },
    });
    // WMS parity failures must not fall back to deducting base stock. The
    // site ledger remains the safe, auditable reservation boundary.
    try {
      await adjustVariantSiteReservation(item.variantId, item.delta, {
        session,
        reason: 'invoice:site-ledger:hold-fallback',
      });
      await persistFulfilment(
        invoice,
        [
          ...currentFulfilment(invoice),
          { variantId: item.variantId, quantity: item.delta, warehouseCode: SITE_LEDGER_WAREHOUSE },
        ],
        session,
      );
      return true;
    } catch (fallbackError) {
      logErrorLater({
        level: 'error',
        category: 'inventory',
        source: 'orders.fulfilment.site-ledger-fallback',
        message: 'invoice_site_reservation_fallback_failed',
        error: fallbackError,
        metadata: { invoice: key, variantId: String(item.variantId), quantity: item.delta },
      });
      return false;
    }
  }
}

/**
 * Give a cancelled line's units back to the floor. Returns false when the line
 * was never held, so the caller restores the catalog quantity instead.
 */
export async function releaseInvoiceLineInWarehouse(
  invoice: InvoiceDocument,
  item: { variantId: Types.ObjectId; delta: number },
  session?: ClientSession,
): Promise<boolean> {
  const hold = findActiveHold(invoice, item.variantId);
  const key = invoiceKey(invoice);
  if (!hold?.reservationId) {
    if (hold?.warehouseCode === SITE_LEDGER_WAREHOUSE) {
      await adjustVariantSiteReservation(item.variantId, -item.delta, {
        session,
        reason: 'invoice:site-ledger:release',
      });
      const lines = currentFulfilment(invoice).map((line) =>
        line === hold ? { ...line, releasedAt: new Date() } : line,
      );
      await persistFulfilment(invoice, lines, session);
      return true;
    }
    // A hold that already shipped means the parcel left the building. The
    // catalog quantity goes back (the caller's job), but the units are not in a
    // bin any more and no automatic movement can honestly put them there —
    // receiving a physical return is a decision, not a side effect.
    if (hasShippedHold(invoice, item.variantId)) {
      notifyAdminInventoryAlertLater({
        title: 'برگشت سفارش ارسال‌شده — نیاز به دریافت در انبار',
        dedupeKey: `invoice-return-receive:${key}:${String(item.variantId)}`,
        payloadSummary: `invoice ${key} variant=${String(item.variantId)}`,
        lines: [
          `شماره سفارش: ${key}`,
          `تعداد: ${item.delta}`,
          'موجودی فروش برگشت خورد اما کالا در هیچ مکان انباری ثبت نشده است.',
          'اقدام پیشنهادی: کالای مرجوعی را در بخش انبارداری دریافت (Receive) کنید تا موجودی مکان‌ها دوباره هم‌تراز شود.',
        ],
      });
    }
    return false;
  }

  try {
    await releaseReservation({
      variantId: String(item.variantId),
      reservationId: String(hold.reservationId),
      warehouseCode: hold.warehouseCode,
      idempotencyKey: `invoice:${key}:${String(item.variantId)}:release`,
      note: `لغو سفارش ${key}`,
      session,
    });
    const lines = currentFulfilment(invoice).map((line) =>
      line === hold ? { ...line, releasedAt: new Date() } : line,
    );
    await persistFulfilment(invoice, lines, session);
    return true;
  } catch (error) {
    logErrorLater({
      category: 'inventory',
      source: 'orders.fulfilment.release',
      message: 'invoice_line_reservation_release_failed',
      error,
      metadata: { invoice: key, variantId: String(item.variantId) },
    });
    // Reporting failure here would make the caller restore catalog stock that
    // was never deducted, inventing units. The hold stays open for review.
    return true;
  }
}

export type ShipInvoiceHoldsResult = {
  shipped: number;
  failed: number;
};

/**
 * Convert every open hold on an invoice into a real shipment: the bins lose the
 * units, the catalog loses them, and the reservation closes — all at once, per
 * line. Called when the order is marked posted.
 */
export async function shipInvoiceHolds(invoice: InvoiceDocument): Promise<ShipInvoiceHoldsResult> {
  const holds = currentFulfilment(invoice).filter((line) => !line.shippedAt && !line.releasedAt);
  if (!holds.length) return { shipped: 0, failed: 0 };

  const key = invoiceKey(invoice);
  const shippedAt = new Date();
  const settled = new Set<string>();
  let failed = 0;

  for (const hold of holds) {
    if (!hold.reservationId && hold.warehouseCode === SITE_LEDGER_WAREHOUSE) {
      try {
        await adjustVariantBaseQuantity(hold.variantId, -hold.quantity, {
          enforceReservationFloor: true,
          reason: 'invoice:site-ledger:ship',
        });
        await adjustVariantSiteReservation(hold.variantId, -hold.quantity, {
          reason: 'invoice:site-ledger:ship',
        });
        settled.add(`${String(hold.variantId)}:site-ledger`);
      } catch (error) {
        failed += 1;
        logErrorLater({
          category: 'inventory',
          source: 'orders.fulfilment.site-ledger-ship',
          message: 'invoice_site_reservation_ship_failed',
          error,
          metadata: { invoice: key, variantId: String(hold.variantId) },
        });
      }
      continue;
    }
    if (!hold.reservationId) continue;
    try {
      await shipReservation({
        variantId: String(hold.variantId),
        reservationId: String(hold.reservationId),
        warehouseCode: hold.warehouseCode,
        idempotencyKey: `invoice:${key}:${String(hold.variantId)}:ship`,
        note: `ارسال سفارش ${key}`,
      });
      settled.add(String(hold.reservationId));
    } catch (error) {
      failed += 1;
      logErrorLater({
        category: 'inventory',
        source: 'orders.fulfilment.ship',
        message: 'invoice_line_reservation_ship_failed',
        error,
        metadata: { invoice: key, variantId: String(hold.variantId) },
      });
    }
  }

  if (settled.size) {
    const lines = currentFulfilment(invoice).map((line) =>
      (line.reservationId && settled.has(String(line.reservationId))) ||
      settled.has(`${String(line.variantId)}:site-ledger`)
        ? { ...line, shippedAt }
        : line,
    );
    await persistFulfilment(invoice, lines);
  }

  return { shipped: settled.size, failed };
}

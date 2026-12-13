import { DateTime } from 'luxon';

import { connectMongoose } from '@/lib/mongoose';
import { logErrorLater } from '@/observability/error-log';
import { isPadiraSystemDisabled } from '@/config/padira';
import { enqueueStandaloneJob } from '@/services/sync/worker-control-client';
import { InvoiceModel, type InvoiceDocument } from '@/models/orders/Invoice';
import { getServiceInfo, setServiceInfo } from '@/services/settings/servicesService';
import { clearHolooSyncFailure, recordHolooSyncFailure } from '@/services/holoo/sync-failure-note';
import { TrackerModel } from '@/tracking';

import { HOLOO_CONNECTION_ID, isHolooConfigured } from '@/holoo/constants/config';
import { createHolooInvoice } from './invoice';
import type { HolooInvoiceDetailInput } from '@/holoo/types';
import {
  SALE_INVOICE_TYPE,
  RETURN_INVOICE_TYPE,
  toRial,
  holooDate,
  holooTime,
  isConflict,
  faDateTime,
  buildComment,
  buildMarketplaceComment,
  CHANNEL_LABELS,
  SERVICE_TO_CHANNEL,
  type SyncInvoiceResult,
  type SyncMarker,
  type SalesChannel,
} from './sync-invoice-helpers';

export type { SyncInvoiceResult, SalesChannel };

import {
  VENDOR_CUSTOMER_MAP_KEY,
  vendorCustomerKey,
  getVendorCustomerMap,
  setVendorCustomerMap,
  resolveChannelCustomerErpCode,
  resolveProductErpCode,
  barcodeForMarketplaceItem,
  resolveProductErpCodeByBarcode,
} from './sync-invoice-resolvers';

export { VENDOR_CUSTOMER_MAP_KEY, vendorCustomerKey, getVendorCustomerMap, setVendorCustomerMap };

import { buildSiteInvoiceLines, type ResyncMarker } from './sync-invoice-lines';
import { reconcileConflict } from './sync-invoice-conflict';

function trackerUnitPrice(total: number, items: unknown[], qty: number, item?: unknown): number {
  // Real per-line price when the tracker recorded it; averaging the order total
  // over all quantities misstates per-product revenue on multi-item orders.
  const recorded = Math.round(
    Number((item as { unitPrice?: unknown } | undefined)?.unitPrice) || 0,
  );
  if (recorded > 0) return recorded;
  const totalQty = (Array.isArray(items) ? items : []).reduce(
    (sum: number, item: any) => sum + (Number(item?.quantity) || 0),
    0,
  );
  return Math.max(Math.round((Number(total) || 0) / Math.max(Number(totalQty) || 0, 1)), 1);
}

/** Auto-sync is on whenever Holoo is configured, unless explicitly disabled. */
export function isHolooAutoSyncEnabled(): boolean {
  return (
    !isPadiraSystemDisabled('holoo') &&
    isHolooConfigured() &&
    process.env.HOLOO_AUTO_SYNC !== 'false'
  );
}

function holooUnavailableReason(): string | null {
  if (isPadiraSystemDisabled('holoo')) return 'integration_disabled';
  if (!isHolooConfigured()) return 'not_configured';
  return null;
}

function trackerMarkerKey(serviceId: string, vendorId: string, orderId: string) {
  return `tracker:${serviceId}:${vendorId || '-'}:${orderId}`;
}

function trackerReturnMarkerKey(serviceId: string, vendorId: string, orderId: string) {
  return `tracker-return:${serviceId}:${vendorId || '-'}:${orderId}`;
}

// ─────────────────────────────────────────────────────────────
// Sync: Website Invoice → Holoo
// ─────────────────────────────────────────────────────────────

/**
 * Post a paid store invoice into Holoo as a sales invoice.
 * Best-effort and idempotent.
 */
export async function syncInvoiceToHoloo(invoiceId: string): Promise<SyncInvoiceResult> {
  const unavailable = holooUnavailableReason();
  if (unavailable) return { ok: false, skipped: unavailable };

  await connectMongoose();
  const invoice = await InvoiceModel.findById(invoiceId);
  if (!invoice) return { ok: false, skipped: 'not_found' };
  if (invoice.status !== 'paid') return { ok: false, skipped: 'not_paid' };

  const markerKey = `invoice:${invoice.number}`;
  const already = await getServiceInfo<SyncMarker>('holoo', markerKey, HOLOO_CONNECTION_ID);
  if (already?.erpcode) {
    return { ok: true, erpcode: already.erpcode };
  }
  if (already?.conflict) {
    return { ok: false, skipped: 'conflict_unresolved' };
  }
  if (already?.skipped) {
    return { ok: false, skipped: already.reason || 'skipped' };
  }

  let customererpcode = '';
  let totalSum = 0;
  try {
    // Website invoices always go to "مشتری سایت"
    const channel: SalesChannel = 'site';
    customererpcode = await resolveChannelCustomerErpCode(channel);
    const note = buildComment(invoice, channel);

    const detailinfo: HolooInvoiceDetailInput[] = [];
    const missing: string[] = [];
    let goodsSum = 0;

    for (const line of invoice.lines) {
      const res = await resolveProductErpCode(line.sku, {
        name: line.variantSummary ? `${line.title} - ${line.variantSummary}` : line.title,
        price: line.unitPriceEffective,
      });
      if ('skip' in res) {
        missing.push(`${line.sku} (${res.skip})`);
        continue;
      }
      const few = line.qty ?? line.requestedQty ?? 1;
      // قیمت سایت تومان است؛ هلو ریال می‌خواهد → ضرب در ۱۰.
      const price = toRial(line.unitPriceEffective);
      goodsSum += price * few;
      detailinfo.push({
        id: String(line.variantId),
        ProductErpCode: res.erpcode,
        few,
        price,
        Comment: note,
      });
    }

    if (missing.length) {
      logErrorLater({
        level: 'warning',
        category: 'system',
        source: 'holoo.sync-invoice',
        message: 'holoo_missing_product_mapping',
        metadata: { invoice: invoice.number, missingSkus: missing },
      });
      // `no_barcode` means the line's product no longer exists in the
      // catalog (deleted) → this invoice can NEVER sync. Persist a skip
      // marker so the bulk/sweep queue advances instead of retrying the
      // same old invoices forever ("0 of 25"). `unmapped_prefix` is
      // fixable (map the prefix), so we keep retrying those.
      const allDeleted = missing.every((m) => m.includes('(no_barcode)'));
      if (allDeleted) {
        await setServiceInfo('holoo', markerKey, HOLOO_CONNECTION_ID, {
          skipped: true,
          reason: 'deleted_products',
          missingSkus: missing,
          syncedAt: Date.now(),
        } as SyncMarker);
        return { ok: false, skipped: 'deleted_products', detail: missing };
      }
      // A note is what keeps the sweep moving: without it this invoice is never
      // "deferred", so it retakes a batch slot on every run and the documents
      // behind it never get one.
      await recordHolooSyncFailure(markerKey, {
        message: `کالاهای بدون تناظر در هلو: ${missing.join('، ')}`,
      });
      return { ok: false, skipped: 'missing_products', detail: missing };
    }

    // Optional: shipping line
    const shippingErp = process.env.HOLOO_SHIPPING_PRODUCT_ERPCODE?.trim();
    const shippingTotal = toRial(invoice.shippingTotal || 0); // تومان → ریال
    totalSum = goodsSum;
    if (shippingErp && shippingTotal > 0) {
      detailinfo.push({
        id: 'shipping',
        ProductErpCode: shippingErp,
        few: 1,
        price: shippingTotal,
      });
      totalSum += shippingTotal;
    }

    const discount = toRial(invoice.discountTotal || 0); // تومان → ریال
    const createdAt = invoice.createdAt instanceof Date ? invoice.createdAt : new Date();

    logErrorLater({
      level: 'info',
      category: 'system',
      source: 'holoo.sync-invoice',
      message: 'holoo_site_invoice_amounts_rial',
      metadata: { invoice: invoice.number, goodsSum, shippingTotal, discount, totalSum },
    });

    const success = await createHolooInvoice({
      id: invoice.number,
      Type: SALE_INVOICE_TYPE,
      customererpcode,
      date: holooDate(createdAt),
      time: holooTime(createdAt),
      Nesiyeh: Math.max(0, totalSum - discount),
      Discount: discount,
      detailinfo,
    });

    await setServiceInfo('holoo', markerKey, HOLOO_CONNECTION_ID, {
      erpcode: success.ErpCode,
      number: success.ReturnParam1,
      saleSnapshot: { detailinfo, totalSum, discount },
      syncedAt: Date.now(),
    });
    await clearHolooSyncFailure(markerKey);

    return {
      ok: true,
      erpcode: success.ErpCode,
      number: success.ReturnParam1,
    };
  } catch (error) {
    if (isConflict(error)) {
      const m = await reconcileConflict(markerKey, {
        customererpcode,
        date: holooDate(invoice.createdAt instanceof Date ? invoice.createdAt : new Date()),
        type: SALE_INVOICE_TYPE,
        total: totalSum,
      });
      if (m.erpcode) return { ok: true, erpcode: m.erpcode, number: m.number };
    }
    logErrorLater({
      category: 'system',
      source: 'holoo.sync-invoice',
      error,
      message: 'holoo_invoice_sync_failed',
      metadata: {
        invoice: invoice.number,
        status: (error as any)?.status,
        code: (error as any)?.holooCode,
        data: (error as any)?.data,
      },
    });
    const failureDetail = {
      message: (error as any)?.message,
      holooCode: (error as any)?.holooCode,
      status: (error as any)?.status,
    };
    // The document stays in the retry backlog; the note only makes the reason
    // visible next to it instead of burying it in the error log.
    await recordHolooSyncFailure(markerKey, failureDetail);
    return {
      ok: false,
      skipped: isConflict(error) ? 'conflict_unresolved' : 'error',
      detail: failureDetail,
    };
  }
}

// ─────────────────────────────────────────────────────────────
// Resync: correct an already-posted site invoice (برگشت + فاکتور جدید)
// ─────────────────────────────────────────────────────────────

/** Shape persisted in the site invoice dedup marker, extended for resyncs. */
/**
 * Correct a site invoice that was already posted to Holoo.
 *
 * Holoo accounting documents are append-only: you cannot edit a posted invoice.
 * To correct one without double-counting we (1) post a return-from-sale (Type=2)
 * that reverses the original sale document, then (2) post a fresh sale invoice
 * with the invoice's current amounts under a new id (`<number>-r<gen>`).
 *
 * Safe to call when the invoice was never synced — it just posts the sale via
 * the normal path. Idempotency for the *new* document is provided by Holoo's id.
 */
export async function resyncInvoiceToHoloo(invoiceId: string): Promise<SyncInvoiceResult> {
  const unavailable = holooUnavailableReason();
  if (unavailable) return { ok: false, skipped: unavailable };

  await connectMongoose();
  const invoice = await InvoiceModel.findById(invoiceId);
  if (!invoice) return { ok: false, skipped: 'not_found' };
  if (invoice.status !== 'paid') return { ok: false, skipped: 'not_paid' };

  const markerKey = `invoice:${invoice.number}`;
  const marker = await getServiceInfo<ResyncMarker>('holoo', markerKey, HOLOO_CONNECTION_ID);

  // Never synced (and not a stuck conflict) → a plain sale post is correct.
  if (!marker?.erpcode && !marker?.conflict) {
    return syncInvoiceToHoloo(invoiceId);
  }

  const channel: SalesChannel = 'site';
  const createdAt = invoice.createdAt instanceof Date ? invoice.createdAt : new Date();
  const customererpcode = await resolveChannelCustomerErpCode(channel);
  const gen = (marker.resyncGen ?? 0) + 1;

  try {
    // 1) Reverse the previously-posted sale document (if any) with a return.
    if (marker.erpcode) {
      const snapshot = marker.saleSnapshot;
      const built = snapshot
        ? {
            detailinfo: snapshot.detailinfo.map((line) => ({
              ...line,
              Comment: `ابطال فاکتور قبلی جهت اصلاح - سفارش ${invoice.number}`,
            })),
            totalSum: snapshot.totalSum,
            discount: snapshot.discount,
          }
        : await buildSiteInvoiceLines(
            invoice,
            `ابطال فاکتور قبلی جهت اصلاح - سفارش ${invoice.number}`,
          );
      if ('skip' in built) return { ok: false, skipped: 'missing_products', detail: built.skip };

      await createHolooInvoice({
        id: `${invoice.number}-rev${gen}`.slice(0, 50),
        Type: RETURN_INVOICE_TYPE,
        customererpcode,
        date: holooDate(createdAt),
        time: holooTime(createdAt),
        Nesiyeh: Math.max(0, built.totalSum - built.discount),
        Discount: built.discount,
        detailinfo: built.detailinfo,
      });
    }

    // 2) Post a fresh sale with the invoice's *current* amounts, new id.
    const built = await buildSiteInvoiceLines(invoice, buildComment(invoice, channel));
    if ('skip' in built) return { ok: false, skipped: 'missing_products', detail: built.skip };

    const success = await createHolooInvoice({
      id: `${invoice.number}-r${gen}`.slice(0, 50),
      Type: SALE_INVOICE_TYPE,
      customererpcode,
      date: holooDate(createdAt),
      time: holooTime(createdAt),
      Nesiyeh: Math.max(0, built.totalSum - built.discount),
      Discount: built.discount,
      detailinfo: built.detailinfo,
    });

    const next: ResyncMarker = {
      erpcode: success.ErpCode,
      number: success.ReturnParam1,
      saleSnapshot: {
        detailinfo: built.detailinfo,
        totalSum: built.totalSum,
        discount: built.discount,
      },
      resyncGen: gen,
      supersededErpcode: marker.erpcode,
      syncedAt: Date.now(),
    };
    await setServiceInfo('holoo', markerKey, HOLOO_CONNECTION_ID, next);

    logErrorLater({
      level: 'info',
      category: 'system',
      source: 'holoo.resync-invoice',
      message: 'holoo_invoice_resynced',
      metadata: {
        invoice: invoice.number,
        gen,
        reversedErpcode: marker.erpcode,
        newErpcode: success.ErpCode,
        totalRial: built.totalSum,
      },
    });

    return { ok: true, erpcode: success.ErpCode, number: success.ReturnParam1 };
  } catch (error) {
    logErrorLater({
      category: 'system',
      source: 'holoo.resync-invoice',
      error,
      message: 'holoo_invoice_resync_failed',
      metadata: {
        invoice: invoice.number,
        gen,
        status: (error as any)?.status,
        data: (error as any)?.data,
      },
    });
    return {
      ok: false,
      skipped: 'error',
      detail: { message: (error as any)?.message, holooCode: (error as any)?.holooCode },
    };
  }
}

// ─────────────────────────────────────────────────────────────
// Sync: Return / Refund (برگشت از فروش)
// ─────────────────────────────────────────────────────────────

/**
 * When an invoice is canceled or refunded, send a return-from-sale invoice
 * (Type=2) to Holoo to reverse the original transaction.
 */
export async function syncReturnToHoloo(invoiceId: string): Promise<SyncInvoiceResult> {
  const unavailable = holooUnavailableReason();
  if (unavailable) return { ok: false, skipped: unavailable };

  await connectMongoose();
  const invoice = await InvoiceModel.findById(invoiceId);
  if (!invoice) return { ok: false, skipped: 'not_found' };

  // Only process canceled or refunded invoices
  if (invoice.status !== 'canceled' && invoice.status !== 'refunded') {
    return { ok: false, skipped: 'not_canceled_or_refunded' };
  }

  // A return-from-sale must reverse a sale that was actually posted to Holoo.
  // If the original sale never synced (canceled before sync, or it failed),
  // there is nothing to reverse — posting a return would create a phantom
  // negative document. Require the sale marker (invoice:<number>) first.
  const saleMarker = await getServiceInfo<SyncMarker>(
    'holoo',
    `invoice:${invoice.number}`,
    HOLOO_CONNECTION_ID,
  );
  if (!saleMarker?.erpcode) {
    return { ok: false, skipped: 'no_prior_sale' };
  }

  const markerKey = `return:${invoice.number}`;
  const already = await getServiceInfo<SyncMarker>('holoo', markerKey, HOLOO_CONNECTION_ID);
  if (already?.erpcode) {
    return { ok: true, erpcode: already.erpcode };
  }
  if (already?.conflict) {
    return { ok: false, skipped: 'conflict_unresolved' };
  }

  let customererpcode = '';
  let goodsSum = 0;
  try {
    // Same channel as the original invoice would be
    const channel: SalesChannel = 'site';
    customererpcode = await resolveChannelCustomerErpCode(channel);

    const returnComment = `برگشت از فروش - سفارش ${invoice.number} - ${faDateTime(
      invoice.createdAt instanceof Date ? invoice.createdAt : new Date(),
    )}`;
    let detailinfo: HolooInvoiceDetailInput[];
    if (saleMarker.saleSnapshot) {
      detailinfo = saleMarker.saleSnapshot.detailinfo.map((line) => ({
        ...line,
        Comment: returnComment,
      }));
      goodsSum = saleMarker.saleSnapshot.totalSum;
    } else {
      const missing: string[] = [];
      detailinfo = [];
      for (const line of invoice.lines) {
        const res = await resolveProductErpCode(line.sku, {
          name: line.variantSummary ? `${line.title} - ${line.variantSummary}` : line.title,
          price: line.unitPriceEffective,
        });
        if ('skip' in res) {
          missing.push(`${line.sku} (${res.skip})`);
          continue;
        }
        const few = line.qty ?? line.requestedQty ?? 1;
        const price = toRial(line.unitPriceEffective);
        goodsSum += price * few;
        detailinfo.push({
          id: String(line.variantId),
          ProductErpCode: res.erpcode,
          few,
          price,
          Comment: returnComment,
        });
      }

      if (missing.length) {
        await recordHolooSyncFailure(markerKey, {
          message: `کالاهای بدون تناظر در هلو: ${missing.join('، ')}`,
        });
        return { ok: false, skipped: 'missing_products', detail: missing };
      }
    }

    const createdAt = invoice.createdAt instanceof Date ? invoice.createdAt : new Date();

    // برگشت از فروش: Type=2, مبالغ مثبت
    const success = await createHolooInvoice({
      id: `RET-${invoice.number}`,
      Type: RETURN_INVOICE_TYPE,
      customererpcode,
      date: holooDate(createdAt),
      time: holooTime(createdAt),
      Nesiyeh: Math.max(0, goodsSum),
      Discount: 0,
      detailinfo,
    });

    await setServiceInfo('holoo', markerKey, HOLOO_CONNECTION_ID, {
      erpcode: success.ErpCode,
      number: success.ReturnParam1,
      syncedAt: Date.now(),
    });
    await clearHolooSyncFailure(markerKey);

    return {
      ok: true,
      erpcode: success.ErpCode,
      number: success.ReturnParam1,
    };
  } catch (error) {
    if (isConflict(error)) {
      const m = await reconcileConflict(markerKey, {
        customererpcode,
        date: holooDate(invoice.createdAt instanceof Date ? invoice.createdAt : new Date()),
        type: RETURN_INVOICE_TYPE,
        total: goodsSum,
      });
      if (m.erpcode) return { ok: true, erpcode: m.erpcode, number: m.number };
    }
    logErrorLater({
      category: 'system',
      source: 'holoo.sync-return',
      error,
      message: 'holoo_return_sync_failed',
      metadata: {
        invoice: invoice.number,
        status: (error as any)?.status,
        data: (error as any)?.data,
      },
    });
    await recordHolooSyncFailure(markerKey, {
      message: (error as any)?.message,
      holooCode: (error as any)?.holooCode,
      status: (error as any)?.status,
    });
    return {
      ok: false,
      skipped: isConflict(error) ? 'conflict_unresolved' : 'error',
      detail: (error as any)?.message,
    };
  }
}

// ─────────────────────────────────────────────────────────────
// Sync: Marketplace Tracker → Holoo
// ─────────────────────────────────────────────────────────────

/**
 * Sync a marketplace order (from TrackerModel) to Holoo as a sales invoice.
 * Each marketplace+panel combination maps to its own customer account.
 *
 * @example
 *   Tracker { serviceId: "dgk", vendorId: "پادیرا شاپ" }
 *   → Holoo customer "مشتری دیجیکالا پادیرا شاپ"
 *   → Sales invoice in Holoo
 */
export async function syncTrackerToHoloo(trackerId: string): Promise<SyncInvoiceResult> {
  const unavailable = holooUnavailableReason();
  if (unavailable) return { ok: false, skipped: unavailable };

  await connectMongoose();
  const tracker = await TrackerModel.findById(trackerId);
  if (!tracker) return { ok: false, skipped: 'not_found' };

  const serviceId = String(tracker.serviceId || '');
  const channel = SERVICE_TO_CHANNEL[serviceId];
  if (!channel || channel === 'site') {
    return { ok: false, skipped: 'unsupported_service', detail: serviceId };
  }

  const vendorId = String(tracker.vendorId || '').trim();
  const orderId = String(tracker.orderId || tracker._id || '');

  const markerKey = trackerMarkerKey(serviceId, vendorId, orderId);
  const already = await getServiceInfo<SyncMarker>('holoo', markerKey, HOLOO_CONNECTION_ID);
  if (already?.erpcode) {
    return { ok: true, erpcode: already.erpcode };
  }
  if (already?.conflict) {
    return { ok: false, skipped: 'conflict_unresolved' };
  }

  let customererpcode = '';
  let goodsSum = 0;
  try {
    // Resolve customer: "مشتری دیجیکالا پادیرا شاپ"
    customererpcode = await resolveChannelCustomerErpCode(channel, vendorId);

    const items = Array.isArray(tracker.items) ? tracker.items : [];
    const detailinfo: HolooInvoiceDetailInput[] = [];
    const missing: string[] = [];

    for (const item of items) {
      const serviceVariantId = String(item.serviceVariantId || '').trim();
      if (!serviceVariantId) continue;

      // Marketplace lines carry the PLATFORM's product id; map it to the
      // SITE accounting barcode (the basis Holoo expects) before resolving.
      const barcode = await barcodeForMarketplaceItem(
        serviceId,
        serviceVariantId,
        vendorId,
        item.variantId,
      );
      if (!barcode) {
        missing.push(`${serviceVariantId} (no_barcode_mapping)`);
        continue;
      }

      const res = await resolveProductErpCodeByBarcode(barcode, {
        name: String(item.title || 'کالا'),
      });

      if ('skip' in res) {
        missing.push(`${serviceVariantId}→${barcode} (${res.skip})`);
        continue;
      }

      const qty = Number(item.quantity) || 1;
      const price = trackerUnitPrice(tracker.amount || 0, items, qty, item);
      goodsSum += price * qty;

      detailinfo.push({
        id: barcode,
        ProductErpCode: res.erpcode,
        few: qty,
        price,
        Comment: buildMarketplaceComment({
          serviceId,
          vendorId,
          orderId,
          amount: tracker.amount || 0,
          createdAt:
            (tracker as { createdAt?: Date }).createdAt instanceof Date
              ? (tracker as { createdAt?: Date }).createdAt!
              : new Date(),
          customerName: tracker.customerName,
          customerPhone: tracker.customerPhone,
          customerPostalCode: tracker.customerPostalCode,
          customerAddress: tracker.customerAddress,
          customerCity: tracker.customerCity,
          customerState: tracker.customerState,
        }),
      });
    }

    if (missing.length) {
      // Log so failed transfers (e.g. Snapp lines whose barcode can't be
      // mapped) are traceable by order number instead of failing silently.
      logErrorLater({
        category: 'sync',
        source: 'holoo.sync-tracker',
        message: 'holoo_tracker_missing_products',
        metadata: { serviceId, orderId, vendorId, missing },
      });
      // Without a note these orders are never deferred, so the oldest broken
      // ones refill the whole batch every sweep and the rest of the backlog is
      // starved out — the "attempted: 12, ok: 0" forever symptom.
      await recordHolooSyncFailure(markerKey, {
        message: `کالاهای بدون تناظر در هلو: ${missing.join('، ')}`,
      });
      return { ok: false, skipped: 'missing_products', detail: missing };
    }

    if (detailinfo.length === 0) {
      logErrorLater({
        category: 'sync',
        source: 'holoo.sync-tracker',
        message: 'holoo_tracker_no_valid_items',
        metadata: { serviceId, orderId, vendorId },
      });
      await recordHolooSyncFailure(markerKey, {
        message: 'هیچ ردیف قابل انتقالی در این سفارش نیست',
      });
      return { ok: false, skipped: 'no_valid_items' };
    }

    const createdAt =
      (tracker as { createdAt?: Date }).createdAt instanceof Date
        ? (tracker as { createdAt?: Date }).createdAt!
        : new Date();
    const discount = Math.round(Number(tracker.discount) || 0);

    const success = await createHolooInvoice({
      id: `${serviceId}-${orderId}`.slice(0, 50),
      Type: SALE_INVOICE_TYPE,
      customererpcode,
      date: holooDate(createdAt),
      time: holooTime(createdAt),
      Nesiyeh: Math.max(0, goodsSum - discount),
      Discount: discount,
      detailinfo,
    });

    await setServiceInfo('holoo', markerKey, HOLOO_CONNECTION_ID, {
      erpcode: success.ErpCode,
      number: success.ReturnParam1,
      saleSnapshot: { detailinfo, totalSum: goodsSum, discount },
      syncedAt: Date.now(),
    });
    await clearHolooSyncFailure(markerKey);

    return {
      ok: true,
      erpcode: success.ErpCode,
      number: success.ReturnParam1,
    };
  } catch (error) {
    if (isConflict(error)) {
      const m = await reconcileConflict(markerKey, {
        customererpcode,
        date: holooDate(
          (tracker as { createdAt?: Date }).createdAt instanceof Date
            ? (tracker as { createdAt?: Date }).createdAt!
            : new Date(),
        ),
        type: SALE_INVOICE_TYPE,
        total: goodsSum,
      });
      if (m.erpcode) return { ok: true, erpcode: m.erpcode, number: m.number };
    }
    logErrorLater({
      category: 'system',
      source: 'holoo.sync-tracker',
      error,
      message: 'holoo_tracker_sync_failed',
      metadata: {
        serviceId,
        orderId,
        vendorId,
        status: (error as any)?.status,
        data: (error as any)?.data,
      },
    });
    await recordHolooSyncFailure(markerKey, {
      message: (error as any)?.message,
      holooCode: (error as any)?.holooCode,
      status: (error as any)?.status,
    });
    return {
      ok: false,
      skipped: isConflict(error) ? 'conflict_unresolved' : 'error',
      detail: (error as any)?.message,
    };
  }
}

/** Tracker order statuses that mean the marketplace order was canceled/returned. */
const TRACKER_CANCELED_STATUSES = new Set(['canceled', 'cancelled', 'refunded', 'returned']);

/**
 * Post a return-from-sale (Type=2) for a CANCELED/REFUNDED marketplace order.
 *
 * Mirrors syncReturnToHoloo for the site: it only reverses a sale that actually
 * reached Holoo (the `tracker:<service>:<orderId>` sale marker must have an
 * erpcode), so we never create a phantom return with no original sale.
 */
export async function syncTrackerReturnToHoloo(trackerId: string): Promise<SyncInvoiceResult> {
  const unavailable = holooUnavailableReason();
  if (unavailable) return { ok: false, skipped: unavailable };

  await connectMongoose();
  const tracker = await TrackerModel.findById(trackerId);
  if (!tracker) return { ok: false, skipped: 'not_found' };

  const serviceId = String(tracker.serviceId || '');
  const channel = SERVICE_TO_CHANNEL[serviceId];
  if (!channel || channel === 'site') {
    return { ok: false, skipped: 'unsupported_service', detail: serviceId };
  }

  const orderStatus = String((tracker as { orderStatus?: string }).orderStatus || '').toLowerCase();
  if (!TRACKER_CANCELED_STATUSES.has(orderStatus)) {
    return { ok: false, skipped: 'not_canceled_or_refunded' };
  }

  const vendorId = String(tracker.vendorId || '').trim();
  const orderId = String(tracker.orderId || tracker._id || '');

  // Only reverse a sale that was actually posted to Holoo.
  const saleMarker = await getServiceInfo<SyncMarker>(
    'holoo',
    trackerMarkerKey(serviceId, vendorId, orderId),
    HOLOO_CONNECTION_ID,
  );
  if (!saleMarker?.erpcode) {
    return { ok: false, skipped: 'no_prior_sale' };
  }

  const markerKey = trackerReturnMarkerKey(serviceId, vendorId, orderId);
  const already = await getServiceInfo<SyncMarker>('holoo', markerKey, HOLOO_CONNECTION_ID);
  if (already?.erpcode) return { ok: true, erpcode: already.erpcode };
  if (already?.conflict) return { ok: false, skipped: 'conflict_unresolved' };

  let customererpcode = '';
  let goodsSum = 0;
  try {
    customererpcode = await resolveChannelCustomerErpCode(channel, vendorId);
    const items = Array.isArray(tracker.items) ? tracker.items : [];
    const returnComment = `برگشت از فروش - ${CHANNEL_LABELS[channel]} ${vendorId} - سفارش ${orderId}`;
    let detailinfo: HolooInvoiceDetailInput[];
    if (saleMarker.saleSnapshot) {
      detailinfo = saleMarker.saleSnapshot.detailinfo.map((line) => ({
        ...line,
        Comment: returnComment,
      }));
      goodsSum = saleMarker.saleSnapshot.totalSum;
    } else {
      detailinfo = [];
      const missing: string[] = [];

      for (const item of items) {
        const serviceVariantId = String(item.serviceVariantId || '').trim();
        if (!serviceVariantId) continue;
        const barcode = await barcodeForMarketplaceItem(
          serviceId,
          serviceVariantId,
          vendorId,
          item.variantId,
        );
        if (!barcode) {
          missing.push(`${serviceVariantId} (no_barcode_mapping)`);
          continue;
        }
        const res = await resolveProductErpCodeByBarcode(barcode, {
          name: String(item.title || 'کالا'),
        });
        if ('skip' in res) {
          missing.push(`${serviceVariantId}→${barcode} (${res.skip})`);
          continue;
        }

        const qty = Number(item.quantity) || 1;
        const price = trackerUnitPrice(tracker.amount || 0, items, qty, item);
        goodsSum += price * qty;
        detailinfo.push({
          id: barcode,
          ProductErpCode: res.erpcode,
          few: qty, // positive = return quantity
          price,
          Comment: returnComment,
        });
      }

      if (missing.length) {
        await recordHolooSyncFailure(markerKey, {
          message: `کالاهای بدون تناظر در هلو: ${missing.join('، ')}`,
        });
        return { ok: false, skipped: 'missing_products', detail: missing };
      }
    }
    if (detailinfo.length === 0) {
      await recordHolooSyncFailure(markerKey, {
        message: 'هیچ ردیف قابل انتقالی در این سفارش نیست',
      });
      return { ok: false, skipped: 'no_valid_items' };
    }

    const createdAt =
      (tracker as { createdAt?: Date }).createdAt instanceof Date
        ? (tracker as { createdAt?: Date }).createdAt!
        : new Date();

    const success = await createHolooInvoice({
      id: `RET-${serviceId}-${orderId}`.slice(0, 50),
      Type: RETURN_INVOICE_TYPE,
      customererpcode,
      date: holooDate(createdAt),
      time: holooTime(createdAt),
      Nesiyeh: Math.max(0, goodsSum),
      Discount: 0,
      detailinfo,
    });

    await setServiceInfo('holoo', markerKey, HOLOO_CONNECTION_ID, {
      erpcode: success.ErpCode,
      number: success.ReturnParam1,
      syncedAt: Date.now(),
    });
    await clearHolooSyncFailure(markerKey);
    return { ok: true, erpcode: success.ErpCode, number: success.ReturnParam1 };
  } catch (error) {
    if (isConflict(error)) {
      const m = await reconcileConflict(markerKey, {
        customererpcode,
        date: holooDate(
          (tracker as { createdAt?: Date }).createdAt instanceof Date
            ? (tracker as { createdAt?: Date }).createdAt!
            : new Date(),
        ),
        type: RETURN_INVOICE_TYPE,
        total: goodsSum,
      });
      if (m.erpcode) return { ok: true, erpcode: m.erpcode, number: m.number };
    }
    logErrorLater({
      category: 'system',
      source: 'holoo.sync-tracker-return',
      error,
      message: 'holoo_tracker_return_sync_failed',
      metadata: {
        serviceId,
        orderId,
        vendorId,
        status: (error as any)?.status,
        data: (error as any)?.data,
      },
    });
    await recordHolooSyncFailure(markerKey, {
      message: (error as any)?.message,
      holooCode: (error as any)?.holooCode,
      status: (error as any)?.status,
    });
    return {
      ok: false,
      skipped: isConflict(error) ? 'conflict_unresolved' : 'error',
      detail: (error as any)?.message,
    };
  }
}

// ─────────────────────────────────────────────────────────────
// Schedulers
// ─────────────────────────────────────────────────────────────

/**
 * Fire-and-forget trigger for when an invoice is marked as paid.
 * Returns immediately; sync runs after a short delay.
 */
export function scheduleHolooInvoiceSync(invoiceId: string): void {
  if (!isHolooAutoSyncEnabled()) return;
  void enqueueHolooDocument('invoice', invoiceId);
}

/**
 * Fire-and-forget trigger for when an invoice is canceled or refunded.
 * Sends a return-from-sale invoice to Holoo.
 */
export function scheduleHolooReturnSync(invoiceId: string): void {
  if (!isHolooAutoSyncEnabled()) return;
  void enqueueHolooDocument('return', invoiceId);
}

/**
 * Fire-and-forget trigger for syncing a marketplace tracker to Holoo.
 */
export function scheduleHolooTrackerSync(trackerId: string): void {
  if (!isHolooAutoSyncEnabled()) return;
  void enqueueHolooDocument('tracker', trackerId);
}

/**
 * Fire-and-forget trigger for posting a marketplace return/cancelation to Holoo.
 */
export function scheduleHolooTrackerReturnSync(trackerId: string): void {
  if (!isHolooAutoSyncEnabled()) return;
  void enqueueHolooDocument('tracker-return', trackerId);
}

async function enqueueHolooDocument(kind: string, id: string): Promise<void> {
  try {
    await enqueueStandaloneJob(
      'holoo-document-sync',
      { kind, id },
      `holoo-document-sync:${kind}:${id}:${Math.floor(Date.now() / 60_000)}`,
    );
  } catch (error) {
    logErrorLater({
      category: 'system',
      source: `holoo.sync-${kind}`,
      error,
      message: 'holoo_document_enqueue_failed',
      metadata: { id, kind },
    });
  }
}

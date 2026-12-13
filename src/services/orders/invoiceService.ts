import mongoose, { Types, type ClientSession } from 'mongoose';
import { revalidateTag, TAGS } from '@/lib/cache';
import ProductModel from '@/models/catalog/Product';
import ProductTypeModel from '@/models/catalog/ProductType';
import { InvoiceModel, type InvoiceDocument } from '@/models/orders/Invoice';
import { PaymentTransactionModel } from '@/models/Payment';
import { RefundModel } from '@/models/Refund';
import { redeemAtomic, releaseRedemption } from '@/services/orders/offerService';
import {
  notifyBaleInvoiceProgressChange,
  notifyBaleInvoiceStatusChange,
  notifyBaleLowStockForInvoice,
  notifyBaleSuccessfulPurchase,
} from '@/lib/bale';
import { dispatchNotificationFlow } from '@/services/notifications/notificationFlowService';
import { supportsMongoTransactions } from '@/lib/mongo';
import { connectMongoose } from '@/lib/mongoose';
import {
  INVOICE_PROGRESS_STATES,
  ORDER_PROGRESS_FREEZE_MS,
  type InvoiceProgressState,
  type InvoiceProgressHistoryEntry,
} from '@/orders/constants/progress';
import { createReviewInvitationForInvoice } from '@/services/reviews/reviewService';
import { TrackerModel } from '@/tracking';
import { normalizeTrackerItems } from '@/services/tracking/tracker-items';
import { scheduleHolooInvoiceSync, scheduleHolooReturnSync } from '@/services/holoo/sync-invoice';
import { currentSiteKey } from '@/services/settings/siteScope';
import { logAuditLater } from '@/observability/audit-log';
import { logErrorLater } from '@/observability/error-log';
import { enqueueStandaloneJob } from '@/services/sync/worker-control-client';
// Side-effect import: boots the Holoo auto-sync sweep when Holoo is configured.
import '@/services/holoo/auto-sync-sweep';

import type {
  AddressInput,
  InvoiceCreatePayload,
  InvoiceLineInput,
  InvoicePricingInput,
  InvoiceProgressTransitionOptions,
  InvoiceProgressUpdateResult,
  InvoiceStatus,
  InvoiceStatusUpdateResult,
  PlainInvoiceProgress,
  PricingOptions,
  ShippingPaymentMethod,
} from '@/services/orders/invoiceTypes';

export type { InvoiceLineInput, AddressInput, ShippingPaymentMethod, InvoicePricingInput };

import {
  PROGRESS_TIMESTAMP_FIELD,
  canTransitionProgress,
  statusHoldsStock,
} from '@/services/orders/invoiceTransitions';
import {
  buildInvoiceSmsData,
  sanitizeTrackingCode,
  toObjectId,
  variantSummary,
} from '@/services/orders/invoice-helpers';
import {
  InventoryAdjustmentError,
  adjustInventoryForInvoice,
  adjustInventorySafely,
} from '@/services/orders/invoice-inventory';

export { adjustInventoryForInvoice };
export { getInvoiceById, listInvoicesForUser } from '@/services/orders/invoice-queries';
import { computePricing } from '@/services/orders/invoice-pricing';
import { shipInvoiceHolds } from '@/services/orders/invoice-fulfilment';
import { notifyAdminInventoryAlertLater } from '@/services/notifications/admin-inventory-alert';
import { ensureCheckoutCriticalIndexes } from '@/services/orders/checkout-critical-indexes';
import { enqueueIntegrationEvent } from '@/models/integrations/IntegrationEventOutbox';
import { isPadiraSystemDisabled } from '@/config/padira';

function buildInvoiceTrackerPayload(invoice: InvoiceDocument) {
  const trackingCode = invoice.progress?.packagedPostedTrackingNumber;

  return {
    orderId: `${invoice.number}`,
    serviceId: 'website',
    orderStatus: invoice.status,
    progressState: invoice.progress?.current,
    amount: invoice.grandTotal,
    discount: invoice.appliedOfferDiscount,
    shippingServiceId: `${invoice.transportId}`,
    shippingServiceName: invoice.transportName,
    customerName:
      [invoice.addressSnapshot?.fname, invoice.addressSnapshot?.lname].filter(Boolean).join(' ') ||
      undefined,
    customerPhone: invoice.addressSnapshot?.phone,
    customerPostalCode: invoice.addressSnapshot?.postalCode,
    customerAddress: invoice.addressSnapshot?.address,
    customerCity: invoice.addressSnapshot?.city,
    customerState: invoice.addressSnapshot?.state,
    items: normalizeTrackerItems(
      invoice.lines.map((item) => ({
        serviceVariantId: `${item.variantId}`,
        variantId: item.variantId,
        title: item.variantSummary || item.title || 'xxx',
        quantity: item.qty ?? item.requestedQty ?? 0,
        src: item.mediaId ? `/api/media/${item.mediaId}` : '/placeholder.jpg',
        url: `/product/${item.productSlug}`,
        trackingCode,
        city: invoice.addressSnapshot?.city,
        state: invoice.addressSnapshot?.state,
      })),
    ),
  };
}

export async function syncInvoiceTracker(invoice: InvoiceDocument, session?: ClientSession) {
  const payload = buildInvoiceTrackerPayload(invoice);

  await TrackerModel.updateOne(
    {
      orderId: payload.orderId,
      serviceId: 'website',
    },
    {
      $set: payload,
      $setOnInsert: {
        createdAt: invoice.createdAt ?? new Date(),
      },
    },
    {
      upsert: true,
      session,
    },
  );
}

/**
 * How long a pending invoice may hold its stock before the sweep cancels it.
 *
 * Ten minutes was too short for the installment gateways: SnappPay and Azkivam
 * send the customer through an in-app approval that routinely runs longer than
 * that, and the sweep was cancelling checkouts mid-approval — releasing the
 * stock while the customer was still on the gateway's page. Thirty minutes also
 * matches ABANDONED_CHECKOUT_RELEASE_MINUTES, so the two sweeps that release
 * checkout stock now use the same window instead of racing each other.
 */
const PENDING_INVOICE_AUTO_CANCEL_MS = 30 * 60 * 1000;
/** Staleness threshold for *reporting* stuck inventory work and transition locks. */
const STUCK_INVOICE_WORK_MS = 10 * 60 * 1000;
// Payment methods whose pending invoices must NOT be auto-canceled: these are
// marketplace-submitted orders (no online gateway to time out) that stay
// pending until an admin settles them.
const AUTO_CANCEL_EXEMPT_PAYMENT_METHODS = ['shopino'];
const AUTO_FINISH_LOOKBACK_MS = ORDER_PROGRESS_FREEZE_MS;
const INVOICE_MAINTENANCE_SWEEP_INTERVAL_MS = 60 * 1000;
const EXPIRED_INVOICE_SWEEP_BATCH_SIZE = 20;
const PROGRESS_AUTO_COMPLETE_BATCH_SIZE = 20;

const STATUS_LABELS: Record<InvoiceStatus, string> = {
  draft: 'پیش‌نویس',
  pending: 'در انتظار پرداخت',
  paid: 'پرداخت شده',
  canceled: 'لغو شده',
  refunded: 'مرجوع/بازپرداخت شده',
};

const PROGRESS_LABELS: Record<InvoiceProgressState, string> = {
  'in-progress': 'در حال پردازش',
  'packaged-posted': 'بسته‌بندی و ارسال شده',
  'order-finished': 'تحویل/تکمیل شده',
};

const schedulerState = globalThis as typeof globalThis & {
  __invoiceMaintenanceSweepInFlight?: boolean;
  __invoiceMaintenanceLastRunAt?: number;
};

function cloneProgress(progress?: InvoiceDocument['progress']): PlainInvoiceProgress {
  if (!progress) {
    return { history: [] };
  }
  const base =
    typeof (progress as { toObject?: () => PlainInvoiceProgress })?.toObject === 'function'
      ? (progress as { toObject: () => PlainInvoiceProgress }).toObject()
      : (progress as PlainInvoiceProgress);

  const rawHistory = Array.isArray(base.history) ? base.history : [];
  const history = rawHistory
    .map((entry) => {
      if (!entry) return undefined;
      const snapshot =
        typeof (entry as { toObject?: () => InvoiceProgressHistoryEntry })?.toObject === 'function'
          ? (entry as any).toObject()
          : (entry as InvoiceProgressHistoryEntry);
      if (!snapshot.state) {
        return undefined;
      }
      return {
        state: snapshot.state,
        changedAt: snapshot.changedAt ? new Date(snapshot.changedAt) : new Date(),
        trackingNumber: snapshot.trackingNumber ?? undefined,
      } satisfies InvoiceProgressHistoryEntry;
    })
    .filter((entry) => Boolean(entry)) as InvoiceProgressHistoryEntry[];

  return {
    current: base.current,
    inProgressAt: base.inProgressAt ? new Date(base.inProgressAt) : undefined,
    packagedPostedAt: base.packagedPostedAt ? new Date(base.packagedPostedAt) : undefined,
    orderFinishedAt: base.orderFinishedAt ? new Date(base.orderFinishedAt) : undefined,
    history,
    packagedPostedTrackingNumber: base.packagedPostedTrackingNumber ?? undefined,
  };
}

function isInvoiceFrozen(invoice: InvoiceDocument, referenceDate = new Date()): boolean {
  const packagedAt = invoice.progress?.packagedPostedAt
    ? new Date(invoice.progress.packagedPostedAt)
    : null;
  if (!packagedAt) {
    return false;
  }
  return referenceDate.getTime() - packagedAt.getTime() >= ORDER_PROGRESS_FREEZE_MS;
}

async function applyInvoiceProgressTransition(
  invoice: InvoiceDocument,
  nextProgress: InvoiceProgressState,
  session?: ClientSession,
  options?: InvoiceProgressTransitionOptions,
) {
  const now = new Date();
  const progress = cloneProgress(invoice.progress);
  const timestampField = PROGRESS_TIMESTAMP_FIELD[nextProgress];
  if (!progress[timestampField]) {
    progress[timestampField] = now;
  }
  const trackingCode =
    nextProgress === 'packaged-posted' ? sanitizeTrackingCode(options?.trackingCode) : undefined;
  if (nextProgress === 'packaged-posted' && trackingCode) {
    progress.packagedPostedTrackingNumber = trackingCode;
  }
  const history = Array.isArray(progress.history) ? [...progress.history] : [];
  const historyEntry: InvoiceProgressHistoryEntry = {
    state: nextProgress,
    changedAt: now,
  };
  if (trackingCode) {
    historyEntry.trackingNumber = trackingCode;
  }
  history.push(historyEntry);
  progress.history = history;
  progress.current = nextProgress;

  await InvoiceModel.updateOne(
    { _id: invoice._id },
    { $set: { progress, updatedAt: now } },
    { session },
  ).exec();

  invoice.progress = progress as typeof invoice.progress;
  invoice.updatedAt = now;

  await syncInvoiceTracker(invoice, session);
}

async function releaseInvoiceOffer(invoice: InvoiceDocument, session?: ClientSession) {
  await releaseRedemption({
    code: invoice.appliedOfferCode,
    userId: invoice.userId,
    session,
  });

  if (invoice.appliedOfferCode) {
    try {
      await Promise.all([
        revalidateTag(TAGS.OFFERS),
        revalidateTag(TAGS.OFFER(invoice.appliedOfferCode)),
      ]);
    } catch {
      console.warn('revalidateTag failed (background context), skipping');
    }
  }
}

// Most recent shipping address a user actually ordered with, for prefilling
// checkout. Draft invoices are skipped: their snapshot may be incomplete.
export async function latestAddressSnapshotForUser(userId: string): Promise<AddressInput | null> {
  if (!Types.ObjectId.isValid(userId)) return null;
  await connectMongoose();

  const invoice = await InvoiceModel.findOne({
    userId: new Types.ObjectId(userId),
    status: { $ne: 'draft' },
    'addressSnapshot.fname': { $nin: [null, ''] },
    'addressSnapshot.phone': { $nin: [null, ''] },
  })
    .sort({ createdAt: -1 })
    .select({ addressSnapshot: 1 })
    .lean<{ addressSnapshot?: AddressInput }>();

  const snapshot = invoice?.addressSnapshot;
  if (!snapshot?.fname?.trim() || !snapshot?.lname?.trim() || !snapshot?.phone?.trim()) {
    return null;
  }

  return {
    fname: snapshot.fname.trim(),
    lname: snapshot.lname.trim(),
    phone: snapshot.phone.trim(),
    state: snapshot.state?.trim() || undefined,
    city: snapshot.city?.trim() || undefined,
    address: snapshot.address?.trim() || undefined,
    postalCode: snapshot.postalCode?.trim() || undefined,
  };
}

export async function previewInvoice(input: InvoicePricingInput, options: PricingOptions = {}) {
  const pricing = await computePricing(input, options);
  return {
    lines: pricing.lines,
    subtotal: pricing.subtotal,
    discountTotal: pricing.discountTotal,
    shippingTotal: pricing.shippingTotal,
    grandTotal: pricing.grandTotal,
    offer: pricing.offer,
    shipping: pricing.shipping,
    productTypeVersions: pricing.productTypeVersions,
  };
}

async function generateInvoiceNumber(session?: ClientSession): Promise<string> {
  const date = new Date();
  const datePart = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(
    date.getDate(),
  ).padStart(2, '0')}`;

  for (let attempt = 0; attempt < 10; attempt += 1) {
    const suffix = String(Math.floor(Math.random() * 9000) + 1000);
    const candidate = `INV-${datePart}-${suffix}`;
    const exists = await InvoiceModel.exists({ number: candidate }).session(session ?? null);
    if (!exists) {
      return candidate;
    }
  }

  throw new Error('Unable to generate invoice number');
}

async function executeInvoiceCreation(
  input: InvoicePricingInput,
  session?: ClientSession,
): Promise<{ created: InvoiceDocument; appliedOfferCode?: string }> {
  if (!input.userId) {
    throw new Error('invoice_user_required');
  }
  const pricing = await computePricing(input, session ? { session } : {});

  if (pricing.offer) {
    const redemption = await redeemAtomic({
      code: pricing.offer.code,
      userId: input.userId,
      session,
      validation: pricing.offer.validation,
    });
    if (!redemption.ok) {
      throw new Error(`Offer redemption failed: ${redemption.reason}`);
    }
  }

  try {
    return await persistInvoiceCreation(input, pricing, session);
  } catch (error) {
    // The redemption was consumed but no invoice survived; without a session
    // there is no rollback, so release it here or the offer use is lost.
    if (!session && pricing.offer) {
      try {
        await releaseRedemption({ code: pricing.offer.code, userId: input.userId });
      } catch (releaseError) {
        console.error(
          'Failed to release offer redemption after invoice creation failure',
          releaseError,
        );
      }
    }
    throw error;
  }
}

async function persistInvoiceCreation(
  input: InvoicePricingInput,
  pricing: Awaited<ReturnType<typeof computePricing>>,
  session?: ClientSession,
): Promise<{ created: InvoiceDocument; appliedOfferCode?: string }> {
  if (!input.userId) {
    throw new Error('invoice_user_required');
  }
  const invoiceDoc: InvoiceCreatePayload = {
    number: '',
    status: 'pending' as const,
    checkoutAttemptKey: input.checkoutAttemptKey?.trim() || undefined,
    inventoryApplicationRequired: true,
    // Records which storefront priced this order — the two sites share a catalog
    // but not its prices.
    site: currentSiteKey(),
    userId: toObjectId(input.userId),
    lines: pricing.lines,
    appliedOfferCode: pricing.offer?.code,
    appliedOfferType: pricing.offer?.type,
    appliedOfferDiscount: pricing.offer?.discount ?? 0,
    transportId: pricing.shipping.transportId,
    transportName: pricing.shipping.transportName,
    shippingPrice: pricing.shipping.price,
    shippingBreakdown: pricing.shipping.breakdown,
    shippingPaymentMethod: pricing.shipping.paymentMethod,
    shippingDeferred: pricing.shipping.deferredPrice,
    addressSnapshot: input.address,
    subtotal: pricing.subtotal,
    discountTotal: pricing.discountTotal,
    shippingTotal: pricing.shippingTotal,
    grandTotal: pricing.grandTotal,
    paymentMethod: 'zarinpal',
    paymentMethodData: undefined,
    torobClid: input.torobClid || undefined,
    pricingContext: {
      productTypeVersions: pricing.productTypeVersions,
      transportRowLabel: pricing.shipping.rowLabel,
      offerSnapshot: pricing.offer?.snapshot,
    },
  };

  // The number is generated with a check-then-create, so two concurrent
  // checkouts can pick the same suffix; the unique index rejects the loser.
  // Outside a transaction just pick a fresh number and retry — inside one the
  // write error already aborted the transaction, so the error must propagate.
  const maxCreateAttempts = session ? 1 : 3;
  let created: InvoiceDocument | undefined;
  for (let attempt = 1; attempt <= maxCreateAttempts; attempt += 1) {
    invoiceDoc.number = await generateInvoiceNumber(session);
    try {
      const createdDocs = await InvoiceModel.create(
        [invoiceDoc],
        session ? { session } : undefined,
      );
      created = createdDocs[0];
      break;
    } catch (error) {
      if ((error as { code?: number })?.code === 11000 && attempt < maxCreateAttempts) {
        continue;
      }
      throw error;
    }
  }
  if (!created) {
    throw new Error('Invoice creation failed');
  }

  try {
    await adjustInventoryForInvoice(created, 'deduct', session);
  } catch (error) {
    if (!session) {
      try {
        await InvoiceModel.deleteOne({ _id: created._id }).exec();
      } catch (cleanupError) {
        console.error(
          'Failed to clean up invoice after inventory adjustment failure',
          cleanupError,
        );
      }
    }
    throw error;
  }

  const inventoryAppliedAt = new Date();
  const inventoryMarker = await InvoiceModel.updateOne(
    { _id: created._id, inventoryAppliedAt: { $exists: false } },
    { $set: { inventoryAppliedAt } },
    session ? { session } : undefined,
  ).exec();
  if (inventoryMarker.modifiedCount !== 1) {
    throw new Error('invoice_inventory_marker_failed');
  }
  created.inventoryAppliedAt = inventoryAppliedAt;

  // Only emit from the existing transaction and only behind an explicit flag.
  // Non-transaction fallbacks must not claim atomic event capture.
  if (session && process.env.AI_INTEGRATION_OUTBOX_ENABLED === 'true') {
    await enqueueIntegrationEvent(
      {
        eventId: `order.created:${created._id.toString()}`,
        eventType: 'order.created',
        eventVersion: '1.0.0',
        ecosystemId: 'unified-commerce-ecosystem',
        componentId: 'padira-site',
        siteId: currentSiteKey(),
        aggregateType: 'Order',
        aggregateId: created._id.toString(),
        correlationId: input.checkoutAttemptKey?.trim() || created._id.toString(),
        occurredAt: inventoryAppliedAt,
        payload: {
          orderNumber: created.number,
          status: created.status,
          lineCount: created.lines.length,
          grandTotal: created.grandTotal,
          paymentMethod: created.paymentMethod,
        },
      },
      session,
    );
  }

  try {
    await syncInvoiceTracker(created, session);
  } catch (error) {
    console.warn('Failed to sync invoice tracker after invoice creation', error);
  }

  return {
    created,
    appliedOfferCode: pricing.offer?.code,
  };
}

async function postCreateInvoice(
  created: InvoiceDocument,
  appliedOfferCode?: string,
): Promise<InvoiceDocument> {
  if (appliedOfferCode) {
    // The invoice is already persisted; a cache-revalidation failure must not
    // fail the request (which would prompt a retry → duplicate order).
    try {
      await Promise.all([revalidateTag(TAGS.OFFERS), revalidateTag(TAGS.OFFER(appliedOfferCode))]);
    } catch {
      console.warn('revalidateTag failed (background context), skipping');
    }
  }

  const phone = created.addressSnapshot?.phone;
  const smsData = buildInvoiceSmsData(created);
  dispatchNotificationFlow({
    event: 'order_confirmation',
    recipient: phone,
    entityType: 'invoice',
    entityId: created._id.toString(),
    dedupeKey: `invoice:${created._id}:order_confirmation`,
    payload: smsData,
  }).catch((err) => {
    console.warn('Order confirmation SMS failed', err);
  });
  dispatchNotificationFlow({
    event: 'payment_receipt',
    recipient: phone,
    entityType: 'invoice',
    entityId: created._id.toString(),
    dedupeKey: `invoice:${created._id}:payment_receipt`,
    payload: {
      ...smsData,
      amount: created.grandTotal,
      orderNumber: created.number,
      referenceId: '',
      gateway: created.paymentMethod ?? '',
    },
  }).catch((err) => console.warn('Payment receipt SMS failed', err));

  return created;
}

async function createInvoiceWithoutTransactions(
  input: InvoicePricingInput,
): Promise<InvoiceDocument> {
  const { created, appliedOfferCode } = await executeInvoiceCreation(input);
  return postCreateInvoice(created, appliedOfferCode);
}

export async function createInvoice(input: InvoicePricingInput): Promise<InvoiceDocument> {
  await ensureCheckoutCriticalIndexes();
  const attemptKey = input.checkoutAttemptKey?.trim();
  const findExistingAttempt = async () => {
    if (!attemptKey || !input.userId) return null;
    return InvoiceModel.findOne({ userId: input.userId, checkoutAttemptKey: attemptKey });
  };
  const existing = await findExistingAttempt();
  if (existing) {
    if (existing.inventoryApplicationRequired && !existing.inventoryAppliedAt) {
      throw new Error('invoice_inventory_finalization_pending');
    }
    return existing;
  }

  if (!supportsMongoTransactions()) {
    try {
      return await createInvoiceWithoutTransactions(input);
    } catch (error) {
      const raced = await findExistingAttempt();
      if (raced) {
        if (raced.inventoryApplicationRequired && !raced.inventoryAppliedAt) {
          throw new Error('invoice_inventory_finalization_pending');
        }
        return raced;
      }
      throw error;
    }
  }

  const session = await mongoose.startSession();
  let created: InvoiceDocument | undefined;
  let appliedOfferCode: string | undefined;

  try {
    await session.withTransaction(async () => {
      const result = await executeInvoiceCreation(input, session);
      created = result.created;
      appliedOfferCode = result.appliedOfferCode;
    });
  } catch (error) {
    if ((error as { code?: number }).code === 20) {
      await session.endSession();
      return createInvoiceWithoutTransactions(input);
    }
    await session.endSession();
    const raced = await findExistingAttempt();
    if (raced) {
      if (raced.inventoryApplicationRequired && !raced.inventoryAppliedAt) {
        throw new Error('invoice_inventory_finalization_pending');
      }
      return raced;
    }
    throw error;
  }

  await session.endSession();

  if (!created) {
    throw new Error('Invoice creation failed');
  }

  return postCreateInvoice(created, appliedOfferCode);
}

async function updateInvoiceStatusInternal(
  id: string,
  nextStatus: InvoiceStatus,
  session?: ClientSession,
): Promise<InvoiceStatusUpdateResult> {
  try {
    const query = InvoiceModel.findById(id);
    if (session) {
      query.session(session);
    }
    const invoice = await query;
    if (!invoice) {
      return { ok: false as const, reason: 'not_found' };
    }

    if (invoice.status === nextStatus) {
      return { ok: true as const, invoice };
    }

    const transitionToken = new Types.ObjectId().toString();
    const claim = await InvoiceModel.updateOne(
      {
        _id: invoice._id,
        status: invoice.status,
        'statusTransitionLock.token': { $exists: false },
      },
      {
        $set: {
          statusTransitionLock: {
            token: transitionToken,
            from: invoice.status,
            to: nextStatus,
            claimedAt: new Date(),
          },
        },
      },
      session ? { session } : undefined,
    ).exec();
    if (claim.modifiedCount !== 1) {
      const current = await InvoiceModel.findById(invoice._id).session(session ?? null);
      if (current?.status === nextStatus) {
        return { ok: true as const, invoice: current };
      }
      return { ok: false as const, reason: 'transition_in_progress' };
    }

    try {
      const result = await applyInvoiceStatusTransition(invoice, nextStatus, session);
      if (result.ok && session && process.env.AI_INTEGRATION_OUTBOX_ENABLED === 'true') {
        const eventType =
          nextStatus === 'paid'
            ? 'payment.confirmed'
            : nextStatus === 'canceled'
              ? 'order.cancelled'
              : 'order.updated';
        await enqueueIntegrationEvent(
          {
            eventId: `invoice.status:${invoice._id.toString()}:${transitionToken}`,
            eventType,
            eventVersion: '1.0.0',
            ecosystemId: 'unified-commerce-ecosystem',
            componentId: 'padira-site',
            siteId: currentSiteKey(),
            aggregateType: 'Order',
            aggregateId: invoice._id.toString(),
            correlationId: invoice.checkoutAttemptKey?.trim() || invoice._id.toString(),
            occurredAt: new Date(),
            payload: {
              orderNumber: invoice.number,
              fromStatus: invoice.status,
              toStatus: nextStatus,
            },
          },
          session,
        );
      }
      return result.ok
        ? { ok: true as const, invoice: result.invoice! }
        : { ok: false as const, reason: result.reason! };
    } finally {
      await InvoiceModel.updateOne(
        { _id: invoice._id, 'statusTransitionLock.token': transitionToken },
        { $unset: { statusTransitionLock: 1 } },
        session ? { session } : undefined,
      ).exec();
    }
  } catch (error) {
    if (error instanceof InventoryAdjustmentError) {
      return { ok: false as const, reason: error.reason };
    }
    throw error;
  }
}

export async function updateInvoiceStatus(
  id: string,
  nextStatus: InvoiceStatus,
  session?: ClientSession,
): Promise<InvoiceStatusUpdateResult> {
  if (!Types.ObjectId.isValid(id)) return { ok: false, reason: 'invalid_id' };
  const result = await updateInvoiceStatusImpl(id, nextStatus, session);
  // Keep the optional accounting worker separate from the local order state.
  if (result.ok && nextStatus === 'paid') {
    if (!isPadiraSystemDisabled('worker')) {
      await enqueueStandaloneJob(
        'accounting-invoice-sync',
        { id, kind: 'post' },
        `accounting-invoice-sync:post:${id}`,
      );
    }
    scheduleHolooInvoiceSync(id);
    notifyBaleSuccessfulPurchase(result.invoice).catch((error) => {
      console.warn('Bale purchase notification failed', error);
    });
    notifyBaleLowStockForInvoice(result.invoice).catch((error) => {
      console.warn('Bale low-stock notification failed', error);
    });
  } else if (result.ok) {
    notifyBaleInvoiceStatusChange(result.invoice, STATUS_LABELS[nextStatus]).catch((error) => {
      console.warn('Bale status notification failed', error);
    });
  }
  // When an invoice is canceled or refunded, sync the return to Holoo
  if (result.ok && (nextStatus === 'canceled' || nextStatus === 'refunded')) {
    if (!isPadiraSystemDisabled('worker')) {
      await enqueueStandaloneJob(
        'accounting-invoice-sync',
        { id, kind: 'reverse' },
        `accounting-invoice-sync:reverse:${id}`,
      );
    }
    scheduleHolooReturnSync(id);
  }
  return result;
}

async function updateInvoiceStatusImpl(
  id: string,
  nextStatus: InvoiceStatus,
  session?: ClientSession,
): Promise<InvoiceStatusUpdateResult> {
  if (session) {
    return updateInvoiceStatusInternal(id, nextStatus, session);
  }

  if (supportsMongoTransactions()) {
    const managedSession = await mongoose.startSession();
    try {
      let result: InvoiceStatusUpdateResult | undefined;
      await managedSession.withTransaction(async () => {
        result = await updateInvoiceStatusInternal(id, nextStatus, managedSession);
      });
      return result ?? { ok: false as const, reason: 'unknown_error' };
    } catch (error) {
      if (error instanceof InventoryAdjustmentError) {
        return { ok: false as const, reason: error.reason };
      }
      throw error;
    } finally {
      await managedSession.endSession();
    }
  }

  return updateInvoiceStatusInternal(id, nextStatus);
}

type UpdateInvoiceProgressOptions = {
  trackingCode?: string;
};

export async function updateInvoiceProgress(
  id: string,
  nextProgress: InvoiceProgressState,
  options?: UpdateInvoiceProgressOptions,
  session?: ClientSession,
): Promise<InvoiceProgressUpdateResult> {
  if (!Types.ObjectId.isValid(id)) return { ok: false, reason: 'invalid_id' };
  const query = InvoiceModel.findById(id);
  if (session) {
    query.session(session);
  }
  const invoice = await query;
  if (!invoice) {
    return { ok: false as const, reason: 'not_found' };
  }
  if (invoice.status !== 'paid') {
    return { ok: false as const, reason: 'status_not_paid' };
  }
  if (isInvoiceFrozen(invoice)) {
    return { ok: false as const, reason: 'invoice_frozen' };
  }
  const currentProgress = invoice.progress?.current as InvoiceProgressState | undefined;
  if (!canTransitionProgress(currentProgress, nextProgress)) {
    return { ok: false as const, reason: 'invalid_progress_transition' };
  }

  const trackingCode = sanitizeTrackingCode(options?.trackingCode);
  const previousTracking = invoice.progress?.packagedPostedTrackingNumber ?? undefined;
  if (nextProgress === 'packaged-posted' && !trackingCode) {
    return { ok: false as const, reason: 'tracking_code_required' };
  }

  if (currentProgress === nextProgress) {
    if (nextProgress !== 'packaged-posted') {
      return { ok: true as const, invoice };
    }
    if (trackingCode === previousTracking) {
      return { ok: true as const, invoice };
    }
  }

  await applyInvoiceProgressTransition(invoice, nextProgress, session, { trackingCode });

  // Posted means the units physically left. Any bin hold this order still has
  // becomes a real shipment now: bins, catalog quantity and the reservation all
  // settle together. Lines that were deducted at order time have nothing left
  // to settle, and a failure here is reported without blocking the transition —
  // the parcel is already gone.
  if (nextProgress === 'packaged-posted') {
    const settlement = await shipInvoiceHolds(invoice);
    if (settlement.failed > 0) {
      notifyAdminInventoryAlertLater({
        title: 'تسویه‌نشدن رزرو انبار هنگام ارسال',
        dedupeKey: `invoice-ship-holds:${invoice.number ?? invoice._id.toString()}`,
        payloadSummary: `invoice ${invoice.number} failed=${settlement.failed}`,
        lines: [
          `شماره سفارش: ${invoice.number}`,
          `تعداد ردیف تسویه‌نشده: ${settlement.failed}`,
          'سفارش ارسال شد اما رزرو انبار این ردیف‌ها بسته نشد.',
          'اقدام پیشنهادی: در بخش انبارداری رزروهای باز این سفارش را بررسی کنید.',
        ],
      });
    }
  }

  if (nextProgress === 'packaged-posted' && trackingCode && trackingCode !== previousTracking) {
    const payload = {
      trackingCode,
      orderNumber: invoice.number,
      transportName: invoice.transportName ?? '',
    };
    const transportName = invoice.transportName ?? '';
    const normalizedTransport = transportName.toLowerCase();
    const courierEvent =
      normalizedTransport.includes('اسنپ') || normalizedTransport.includes('snapp')
        ? 'courier_snapp'
        : normalizedTransport.includes('موتور') || normalizedTransport.includes('motor')
          ? 'courier_motor'
          : 'shipment_tracking';
    dispatchNotificationFlow({
      event: courierEvent,
      recipient: invoice.addressSnapshot?.phone,
      entityType: 'invoice',
      entityId: invoice._id.toString(),
      dedupeKey: `invoice:${invoice._id}:${courierEvent}:${trackingCode}`,
      payload,
    }).catch((error) => {
      console.error('Failed to send shipment tracking SMS', error);
    });
  }

  if (nextProgress === 'in-progress' && currentProgress !== 'in-progress') {
    dispatchNotificationFlow({
      event: 'order_processing',
      recipient: invoice.addressSnapshot?.phone,
      entityType: 'invoice',
      entityId: invoice._id.toString(),
      dedupeKey: `invoice:${invoice._id}:order_processing`,
      payload: buildInvoiceSmsData(invoice),
    }).catch((error) => console.error('Failed to send order processing SMS', error));
  }

  if (nextProgress === 'order-finished') {
    dispatchNotificationFlow({
      event: 'order_completed',
      recipient: invoice.addressSnapshot?.phone,
      entityType: 'invoice',
      entityId: invoice._id.toString(),
      dedupeKey: `invoice:${invoice._id}:order_completed`,
      payload: buildInvoiceSmsData(invoice),
    }).catch((error) => console.error('Failed to send order completed SMS', error));
  }

  if (nextProgress === 'order-finished') {
    createReviewInvitationForInvoice(invoice).catch((error) => {
      console.error('Failed to enqueue review invitation SMS', error);
    });
  }

  notifyBaleInvoiceProgressChange(invoice, PROGRESS_LABELS[nextProgress]).catch((error) => {
    console.warn('Bale progress notification failed', error);
  });

  return { ok: true as const, invoice };
}

async function applyInvoiceStatusTransition(
  invoice: InvoiceDocument,
  nextStatus: InvoiceStatus,
  session?: ClientSession,
): Promise<{ ok: true; invoice: InvoiceDocument } | { ok: false; reason: string }> {
  const currentStatus = invoice.status;

  if (currentStatus === nextStatus) {
    return { ok: true as const, invoice };
  }

  if (isInvoiceFrozen(invoice)) {
    return { ok: false as const, reason: 'invoice_frozen' };
  }

  // Inventory and offers follow one rule for every pair of statuses: does the
  // order hold its units off the shelf before, and does it after? Anything else
  // (which button an admin pressed, which direction the order moved) is
  // irrelevant to the catalog, and deriving it this way is what makes an
  // arbitrary correction land on balanced stock instead of drifting.
  const heldBefore = statusHoldsStock(currentStatus);
  const heldAfter = statusHoldsStock(nextStatus);

  if (!heldBefore && heldAfter) {
    // Taking the units back. An insufficient-inventory error propagates as the
    // transition failure rather than being swallowed: reviving an order whose
    // stock has since been sold must fail loudly, not oversell.
    await adjustInventoryForInvoice(invoice, 'deduct', session);
    if (invoice.appliedOfferCode && invoice.userId) {
      const redemption = await redeemAtomic({
        code: invoice.appliedOfferCode,
        userId: String(invoice.userId),
        session,
      });
      if (!redemption.ok) {
        console.warn(
          `Offer re-redemption failed while reviving invoice ${invoice.number}: ${redemption.reason}`,
        );
      }
    }
  }

  if (heldBefore && !heldAfter) {
    // New checkout invoices explicitly prove that deduction completed. If a
    // standalone Mongo process died before that marker, restoring here could
    // manufacture stock that was never deducted. Fail toward undersell and
    // leave the incomplete marker visible for reconciliation.
    if (!invoice.inventoryApplicationRequired || invoice.inventoryAppliedAt) {
      await adjustInventorySafely(
        invoice,
        'restore',
        session,
        `status_transition_${currentStatus}_to_${nextStatus}`,
      );
    }
    await releaseInvoiceOffer(invoice, session);
  }

  const now = new Date();
  const setPayload: Record<string, unknown> = { status: nextStatus, updatedAt: now };
  if (nextStatus === 'paid' && !invoice.paidAt) setPayload.paidAt = now;
  if (nextStatus === 'refunded' && !invoice.refundedAt) setPayload.refundedAt = now;

  if (currentStatus === 'pending' && nextStatus === 'canceled') {
    const paymentData =
      typeof invoice.paymentMethodData === 'object' &&
      invoice.paymentMethodData !== null &&
      !Array.isArray(invoice.paymentMethodData)
        ? (invoice.paymentMethodData as Record<string, unknown>)
        : {};
    const rawPaymentStatus =
      typeof paymentData.status === 'string' ? paymentData.status.trim().toLowerCase() : '';
    if (
      ![
        'paid',
        'verified',
        'settled',
        'success',
        'succeeded',
        'failed',
        'canceled',
        'cancelled',
        'expired',
      ].includes(rawPaymentStatus)
    ) {
      setPayload['paymentMethodData.status'] = 'expired';
      setPayload['paymentMethodData.expiredAt'] = now;
    }
  }

  await InvoiceModel.updateOne({ _id: invoice._id }, { $set: setPayload }, { session }).exec();

  // Money that was captured and is no longer being kept. `refunded` always means
  // that; so does cancelling an order that was already paid, which used to leave
  // no trace anywhere — the units went back on the shelf and the obligation to
  // return the customer's money existed in no collection at all. The record is
  // what the gateway action is driven from, so it has to exist either way.
  const leavesCapturedMoney = nextStatus === 'refunded' || currentStatus === 'paid';

  if (leavesCapturedMoney && !heldAfter) {
    const payment = await PaymentTransactionModel.findOne({
      invoiceId: invoice._id,
      status: 'paid',
    })
      .sort({ paidAt: -1, createdAt: -1 })
      .session(session ?? null);

    // Nothing was captured on a cancel, so there is nothing to hand back. A
    // `refunded` invoice still gets its row: that status is an explicit claim
    // that money is owed, and swallowing it would hide a reconciliation problem.
    const hasOpenRefund = await RefundModel.exists({
      invoiceId: invoice._id,
      status: { $in: ['recorded', 'requested', 'completed'] },
    }).session(session ?? null);

    if (!hasOpenRefund && (payment || nextStatus === 'refunded')) {
      await RefundModel.create(
        [
          {
            invoiceId: invoice._id,
            paymentTransactionId: payment?._id,
            amount: invoice.grandTotal,
            gateway: payment?.gateway ?? invoice.paymentMethod,
            reason: `invoice_status_${currentStatus}_to_${nextStatus}`,
            status: 'recorded',
            meta: { requiresGatewayAction: true },
          },
        ],
        { session },
      );
    }
  }

  invoice.status = nextStatus;
  invoice.updatedAt = now;

  // Without this an order could be created, paid and cancelled inside two
  // minutes and the history panel would still read "فعالیتی ثبت نشده است" —
  // there was no record anywhere of what moved it or when. Money leaving the
  // customer's side without the order surviving is the case worth escalating.
  logAuditLater({
    action: 'update',
    entity: 'order',
    entityId: invoice._id.toString(),
    entityLabel: invoice.number ?? invoice._id.toString(),
    summary: `تغییر وضعیت سفارش: ${STATUS_LABELS[currentStatus]} ← ${STATUS_LABELS[nextStatus]}`,
    changes: [{ field: 'وضعیت', before: currentStatus, after: nextStatus }],
    severity: leavesCapturedMoney && !heldAfter ? 'high' : 'medium',
    metadata: {
      from: currentStatus,
      to: nextStatus,
      grandTotal: invoice.grandTotal,
      paymentMethod: invoice.paymentMethod,
      inventoryEffect: heldBefore === heldAfter ? 'none' : heldAfter ? 'deduct' : 'restore',
    },
  });

  await syncInvoiceTracker(invoice, session);

  return { ok: true as const, invoice };
}

async function cancelExpiredPendingInvoicesBatch(): Promise<void> {
  try {
    await connectMongoose();
  } catch (error) {
    console.error('Invoice expiration sweep failed to connect to MongoDB', error);
    return;
  }

  const threshold = new Date(Date.now() - PENDING_INVOICE_AUTO_CANCEL_MS);

  const candidates = await InvoiceModel.find(
    {
      status: 'pending',
      createdAt: { $lte: threshold },
      paymentMethod: { $nin: AUTO_CANCEL_EXEMPT_PAYMENT_METHODS },
    },
    { _id: 1 },
  )
    .sort({ createdAt: 1 })
    .limit(EXPIRED_INVOICE_SWEEP_BATCH_SIZE)
    .lean()
    .exec();

  if (candidates.length === 0) {
    return;
  }

  for (const candidate of candidates) {
    const id = String(candidate._id);
    try {
      const result = await updateInvoiceStatus(id, 'canceled');

      if (!result.ok && result.reason !== 'invalid_transition' && result.reason !== 'not_found') {
        console.warn(`Failed to auto-cancel expired invoice ${id}: ${result.reason}`);
      }
    } catch (error) {
      console.error(`Error auto-canceling expired invoice ${id}`, error);
    }
  }
}

async function forceCompleteInvoiceProgress(invoiceId: string): Promise<void> {
  const invoice = await InvoiceModel.findById(invoiceId);
  if (!invoice) {
    return;
  }
  if (invoice.progress?.current === 'order-finished') {
    return;
  }
  await applyInvoiceProgressTransition(invoice, 'order-finished');
  createReviewInvitationForInvoice(invoice).catch((error) => {
    console.error('Failed to enqueue review invitation SMS (auto-finalize)', error);
  });
}

async function finalizeOverdueShippedInvoicesBatch(): Promise<void> {
  try {
    await connectMongoose();
  } catch (error) {
    console.error('Invoice progress sweep failed to connect to MongoDB', error);
    return;
  }

  const threshold = new Date(Date.now() - AUTO_FINISH_LOOKBACK_MS);
  const candidates = await InvoiceModel.find(
    {
      'progress.current': 'packaged-posted',
      'progress.packagedPostedAt': { $lte: threshold },
      $or: [
        { 'progress.orderFinishedAt': { $exists: false } },
        { 'progress.orderFinishedAt': null },
      ],
    },
    { _id: 1 },
  )
    .sort({ 'progress.packagedPostedAt': 1 })
    .limit(PROGRESS_AUTO_COMPLETE_BATCH_SIZE)
    .lean()
    .exec();

  if (candidates.length === 0) {
    return;
  }

  for (const candidate of candidates) {
    const id = String(candidate._id);
    try {
      await forceCompleteInvoiceProgress(id);
    } catch (error) {
      console.error(`Error auto-finalizing invoice ${id}`, error);
    }
  }
}

async function reportStuckInvoiceInventoryWork(): Promise<void> {
  const threshold = new Date(Date.now() - STUCK_INVOICE_WORK_MS);
  const candidates = await InvoiceModel.find(
    {
      $or: [
        {
          inventoryApplicationRequired: true,
          inventoryAppliedAt: { $exists: false },
          createdAt: { $lte: threshold },
        },
        { 'statusTransitionLock.claimedAt': { $lte: threshold } },
      ],
    },
    {
      _id: 1,
      number: 1,
      status: 1,
      inventoryApplicationRequired: 1,
      inventoryAppliedAt: 1,
      statusTransitionLock: 1,
    },
  )
    .sort({ createdAt: 1 })
    .limit(EXPIRED_INVOICE_SWEEP_BATCH_SIZE)
    .lean()
    .exec();
  if (candidates.length === 0) return;

  const rows = candidates.map((invoice) => ({
    invoiceId: String(invoice._id),
    number: invoice.number,
    status: invoice.status,
    inventoryPending: invoice.inventoryApplicationRequired === true && !invoice.inventoryAppliedAt,
    transition: invoice.statusTransitionLock,
  }));
  logErrorLater({
    level: 'error',
    category: 'inventory',
    source: 'orders.invoice-maintenance.stuck-work',
    message: 'stuck_invoice_inventory_work',
    metadata: { thresholdMinutes: 10, count: rows.length, rows },
  });
  const hourBucket = new Date().toISOString().slice(0, 13);
  notifyAdminInventoryAlertLater({
    title: 'هشدار سفارش‌های موجودی نیازمند بررسی',
    dedupeKey: `stuck-invoice-inventory:${hourBucket}`,
    payloadSummary: `count=${rows.length}`,
    lines: rows.slice(0, 10).map((row, index) => {
      const reason = row.inventoryPending ? 'ثبت کسر موجودی ناقص' : 'تغییر وضعیت قفل‌شده';
      return `${index + 1}. ${row.number ?? row.invoiceId} | ${row.status} | ${reason}`;
    }),
  });
}

async function runInvoiceMaintenanceSweep(): Promise<void> {
  if (schedulerState.__invoiceMaintenanceSweepInFlight) {
    return;
  }
  schedulerState.__invoiceMaintenanceSweepInFlight = true;
  try {
    await cancelExpiredPendingInvoicesBatch();
    await finalizeOverdueShippedInvoicesBatch();
    await reportStuckInvoiceInventoryWork();
  } finally {
    schedulerState.__invoiceMaintenanceSweepInFlight = false;
  }
}

export async function runInvoiceMaintenanceSweepIfDue(): Promise<void> {
  if (process.env.INVOICE_MAINTENANCE_SWEEP_ENABLED === 'false') {
    return;
  }
  const now = Date.now();
  const last = schedulerState.__invoiceMaintenanceLastRunAt ?? 0;
  if (now - last < INVOICE_MAINTENANCE_SWEEP_INTERVAL_MS) {
    return;
  }
  schedulerState.__invoiceMaintenanceLastRunAt = now;
  await runInvoiceMaintenanceSweep();
}

/** Fields an admin may correct on a placed order. */
export type InvoiceDetailsPatch = {
  fname?: string;
  lname?: string;
  phone?: string;
  state?: string;
  city?: string;
  address?: string;
  postalCode?: string;
  transportName?: string;
  shippingAmount?: number;
};

export type InvoiceDetailsUpdateResult =
  | { ok: true; changes: { field: string; before?: unknown; after?: unknown }[] }
  | { ok: false; reason: string };

/** Field → Persian label, used for the audit summary. */
const DETAIL_LABELS: Record<keyof InvoiceDetailsPatch, string> = {
  fname: 'نام',
  lname: 'نام خانوادگی',
  phone: 'تلفن',
  state: 'استان',
  city: 'شهر',
  address: 'نشانی',
  postalCode: 'کد پستی',
  transportName: 'روش ارسال',
  shippingAmount: 'هزینه ارسال',
};

/**
 * Corrects the recipient details on an existing invoice.
 *
 * This is intentionally limited to delivery details plus shipping. Item totals
 * and inventory lines stay immutable, but shops do need to correct a courier
 * charge after packaging. For online shipping the invoice total is recomputed;
 * for COD only the deferred delivery charge changes.
 *
 * Every change is audited field by field, because "who changed the delivery
 * address on a paid order" is exactly the question this record has to answer.
 */
export async function updateInvoiceDetails(
  id: string,
  patch: InvoiceDetailsPatch,
  actor?: { id?: string; name?: string; phone?: string },
): Promise<InvoiceDetailsUpdateResult> {
  if (!Types.ObjectId.isValid(id)) return { ok: false, reason: 'invalid_id' };

  await connectMongoose();
  const invoice = await InvoiceModel.findById(id).exec();
  if (!invoice) return { ok: false, reason: 'not_found' };

  const changes: { field: string; before?: unknown; after?: unknown }[] = [];
  const snapshot = invoice.addressSnapshot ?? ({} as NonNullable<typeof invoice.addressSnapshot>);
  const update: Record<string, unknown> = {};

  (Object.keys(DETAIL_LABELS) as (keyof InvoiceDetailsPatch)[]).forEach((field) => {
    const raw = patch[field];
    if (raw === undefined) return;
    if (field === 'shippingAmount') {
      const amount = typeof raw === 'number' ? raw : Number(raw);
      if (!Number.isFinite(amount) || amount < 0 || !Number.isInteger(amount)) return;
      const before =
        invoice.shippingPaymentMethod === 'on_delivery'
          ? invoice.shippingDeferred || invoice.shippingPrice
          : invoice.shippingTotal;
      if (before === amount) return;
      invoice.shippingPrice = amount;
      update.shippingPrice = amount;
      if (invoice.shippingPaymentMethod === 'on_delivery') {
        invoice.shippingDeferred = amount;
        update.shippingDeferred = amount;
      } else {
        invoice.shippingTotal = amount;
        invoice.grandTotal = Math.max(0, invoice.subtotal - invoice.discountTotal + amount);
        update.shippingTotal = amount;
        update.grandTotal = invoice.grandTotal;
      }
      changes.push({ field: DETAIL_LABELS[field], before, after: amount });
      return;
    }
    if (typeof raw !== 'string') return;
    const next = raw.trim();
    const before = field === 'transportName' ? invoice.transportName : snapshot[field];
    if ((before ?? '') === next) return;

    // Required fields must not be blanked — the schema would reject the save
    // with a validation error the admin cannot act on.
    if (!next && ['fname', 'lname', 'phone', 'transportName'].includes(field)) return;

    if (field === 'transportName') {
      invoice.transportName = next;
      update.transportName = next;
    } else {
      snapshot[field] = next;
      update[`addressSnapshot.${field}`] = next;
    }
    changes.push({ field: DETAIL_LABELS[field], before: before ?? '', after: next });
  });

  if (changes.length === 0) return { ok: true, changes: [] };

  invoice.addressSnapshot = snapshot;
  // Do not call save() here. Legacy marketplace orders can contain an older
  // fulfilment entry without reservationId; full-document validation would
  // reject an otherwise valid address edit because of that unrelated field.
  // Updating only the fields this action owns keeps the correction atomic and
  // leaves inventory/fulfilment history untouched.
  const updateResult = await InvoiceModel.updateOne(
    { _id: invoice._id },
    { $set: update },
    { runValidators: true },
  ).exec();
  if (updateResult.matchedCount !== 1) return { ok: false, reason: 'not_found' };

  logAuditLater({
    action: 'update',
    entity: 'order',
    entityId: id,
    entityLabel: invoice.number ?? id,
    summary: `ویرایش مشخصات سفارش (${changes.map((c) => c.field).join('، ')})`,
    actor: actor?.id ? { id: actor.id, name: actor.name, phone: actor.phone } : undefined,
    changes,
  });

  return { ok: true, changes };
}

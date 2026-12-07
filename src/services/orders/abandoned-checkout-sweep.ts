import { InvoiceModel, type InvoiceDocument } from '@/models/orders/Invoice';
import { PaymentTransactionModel } from '@/models/Payment';
import { logErrorLater } from '@/observability/error-log';
import { notifyAdminInventoryAlertLater } from '@/services/notifications/admin-inventory-alert';
import { updateInvoiceStatus } from '@/services/orders/invoiceService';

/**
 * Storefront checkout deducts stock the moment the invoice is created, so an
 * abandoned payment (customer closes the gateway tab, gateway never calls back)
 * keeps that stock unsellable forever. This sweep cancels those invoices, which
 * runs the normal `pending -> canceled` transition: inventory restored, offer
 * redemption released, marketplace stock pushed again.
 *
 * An invoice is only released when no payment transaction for it is settled or
 * still legitimately in flight, so a customer sitting on the gateway page is
 * never cancelled out from under them.
 */

const DEFAULT_AGE_MINUTES = 30;
const DEFAULT_INTERVAL_MINUTES = 10;
const DEFAULT_LIMIT = 25;

/** A transaction in one of these states means the money side is not finished yet. */
const SETTLED_PAYMENT_STATUSES = ['verified', 'paid'];

type SweepState = typeof globalThis & {
  __abandonedCheckoutSweepLastRun?: number;
};

const state = globalThis as SweepState;

export type AbandonedCheckoutReleaseRow = {
  invoiceId: string;
  number?: string;
  grandTotal: number;
  ageMinutes: number;
  released: boolean;
  reason?: string;
};

export type AbandonedCheckoutSweepResult = {
  scanned: number;
  released: number;
  skipped: number;
  rows: AbandonedCheckoutReleaseRow[];
};

function envNumber(name: string, fallback: number, max: number): number {
  const parsed = Number(process.env[name]);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.min(Math.floor(parsed), max);
}

export function abandonedCheckoutAgeMinutes(): number {
  return envNumber('ABANDONED_CHECKOUT_RELEASE_MINUTES', DEFAULT_AGE_MINUTES, 24 * 60);
}

function sweepIntervalMs(): number {
  return (
    envNumber('ABANDONED_CHECKOUT_SWEEP_INTERVAL_MINUTES', DEFAULT_INTERVAL_MINUTES, 6 * 60) *
    60_000
  );
}

export function abandonedCheckoutSweepEnabled(): boolean {
  return process.env.ABANDONED_CHECKOUT_SWEEP_ENABLED !== 'false';
}

/**
 * Invoices whose stock is held by a payment that never completed. The cutoff is
 * based on `updatedAt` too: a pending invoice an admin just touched (retry link,
 * manual follow-up) should get a fresh grace window.
 */
export async function collectAbandonedCheckouts(limit = DEFAULT_LIMIT) {
  const cutoff = new Date(Date.now() - abandonedCheckoutAgeMinutes() * 60_000);
  return InvoiceModel.find({
    status: 'pending',
    createdAt: { $lt: cutoff },
    updatedAt: { $lt: cutoff },
  })
    .sort({ createdAt: 1 })
    .limit(Math.min(Math.max(Math.floor(limit), 1), 200))
    .exec();
}

async function hasSettledPayment(invoice: InvoiceDocument): Promise<boolean> {
  const settled = await PaymentTransactionModel.exists({
    invoiceId: invoice._id,
    status: { $in: SETTLED_PAYMENT_STATUSES },
  }).exec();
  return Boolean(settled);
}

export async function runAbandonedCheckoutSweep(
  limit = envNumber('ABANDONED_CHECKOUT_SWEEP_LIMIT', DEFAULT_LIMIT, 200),
): Promise<AbandonedCheckoutSweepResult> {
  const invoices = await collectAbandonedCheckouts(limit);
  const rows: AbandonedCheckoutReleaseRow[] = [];

  for (const invoice of invoices) {
    const ageMinutes = Math.round(
      (Date.now() - new Date(invoice.createdAt ?? Date.now()).getTime()) / 60_000,
    );
    const base = {
      invoiceId: invoice._id.toString(),
      number: invoice.number,
      grandTotal: Number(invoice.grandTotal ?? 0),
      ageMinutes,
    };

    // A verified transaction that never flipped the invoice to paid is a real
    // reconciliation problem — releasing the stock would hide it, so skip and
    // let the payment-quality report own that case.
    if (await hasSettledPayment(invoice)) {
      rows.push({ ...base, released: false, reason: 'settled_payment_exists' });
      continue;
    }

    try {
      const result = await updateInvoiceStatus(invoice._id.toString(), 'canceled');
      rows.push({
        ...base,
        released: result.ok,
        reason: result.ok ? undefined : result.reason,
      });
    } catch (error) {
      rows.push({
        ...base,
        released: false,
        reason: error instanceof Error ? error.message : 'cancel_failed',
      });
    }
  }

  const released = rows.filter((row) => row.released).length;
  const summary: AbandonedCheckoutSweepResult = {
    scanned: rows.length,
    released,
    skipped: rows.length - released,
    rows,
  };

  if (rows.length > 0) {
    logErrorLater({
      level: summary.skipped > 0 ? 'warning' : 'info',
      category: 'inventory',
      source: 'orders.abandoned-checkout-sweep',
      message: 'abandoned_checkout_release_run',
      metadata: {
        scanned: summary.scanned,
        released: summary.released,
        skipped: summary.skipped,
        ageMinutes: abandonedCheckoutAgeMinutes(),
        sample: rows.slice(0, 10),
      },
    });
  }

  if (released > 0) {
    const hourBucket = new Date().toISOString().slice(0, 13);
    notifyAdminInventoryAlertLater({
      title: 'آزادسازی موجودی پرداخت‌های رهاشده',
      dedupeKey: `abandoned-checkout:${hourBucket}:${released}`,
      payloadSummary: `released=${released} skipped=${summary.skipped}`,
      lines: [
        `فاکتورهای رهاشده لغو شد: ${released.toLocaleString('fa-IR')}`,
        `آستانه: ${abandonedCheckoutAgeMinutes().toLocaleString('fa-IR')} دقیقه`,
        '',
        ...rows
          .filter((row) => row.released)
          .slice(0, 10)
          .map(
            (row, index) =>
              `${index + 1}. ${row.number ?? row.invoiceId} | ${row.grandTotal.toLocaleString('fa-IR')} تومان | ${row.ageMinutes.toLocaleString('fa-IR')} دقیقه`,
          ),
      ],
    });
  }

  return summary;
}

export async function runAbandonedCheckoutSweepIfDue(): Promise<void> {
  if (!abandonedCheckoutSweepEnabled()) return;
  const now = Date.now();
  const last = state.__abandonedCheckoutSweepLastRun ?? 0;
  if (now - last < sweepIntervalMs()) return;
  state.__abandonedCheckoutSweepLastRun = now;
  await runAbandonedCheckoutSweep();
}

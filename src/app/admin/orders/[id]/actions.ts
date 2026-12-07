'use server';

import { revalidatePath } from 'next/cache';

import {
  updateInvoiceDetails,
  updateInvoiceProgress,
  updateInvoiceStatus,
  type InvoiceDetailsPatch,
} from '@/services/orders/invoiceService';
import {
  cancelSnappPayPayment,
  settleTorobPayment,
  updateSnappPayPayment,
} from '@/services/payments/paymentService';
import type { InvoiceDocument } from '@/business/model-access/orders/Invoice';
import type { InvoiceProgressState } from '@/orders/constants/progress';
import { requireAuthenticatedUser } from '@/lib/require-auth';
import { logErrorLater } from '@/observability/error-log';

export async function changeInvoiceStatusAction(
  invoiceId: string,
  status: InvoiceDocument['status'],
) {
  if (!invoiceId) {
    return { ok: false as const, reason: 'missing_id' };
  }

  const result = await updateInvoiceStatus(invoiceId, status);
  if (!result.ok) {
    return { ok: false as const, reason: result.reason };
  }

  revalidatePath('/admin/orders');
  revalidatePath(`/admin/orders/${invoiceId}`);

  return { ok: true as const };
}

export async function changeInvoiceProgressAction(
  invoiceId: string,
  progress: InvoiceProgressState,
  trackingCode?: string,
) {
  if (!invoiceId) {
    return { ok: false as const, reason: 'missing_id' };
  }

  const result = await updateInvoiceProgress(invoiceId, progress, { trackingCode });
  if (!result.ok) {
    return { ok: false as const, reason: result.reason };
  }

  revalidatePath('/admin/orders');
  revalidatePath(`/admin/orders/${invoiceId}`);

  return { ok: true as const };
}

export async function settleTorobInvoiceAction(invoiceId: string) {
  if (!invoiceId) {
    return { ok: false as const, reason: 'missing_id' };
  }

  const result = await settleTorobPayment(invoiceId);
  if (!result.ok) {
    return { ok: false as const, reason: result.reason };
  }

  revalidatePath('/admin/orders');
  revalidatePath(`/admin/orders/${invoiceId}`);

  return { ok: true as const, alreadySettled: result.alreadySettled ?? false };
}

export async function updateSnappPayInvoiceAction(invoiceId: string, updateInput?: unknown) {
  if (!invoiceId) {
    return { ok: false as const, reason: 'missing_id' };
  }

  const result = await updateSnappPayPayment(invoiceId, updateInput);
  if (!result.ok) {
    return { ok: false as const, reason: result.reason, code: result.code };
  }

  revalidatePath('/admin/orders');
  revalidatePath(`/admin/orders/${invoiceId}`);

  return { ok: true as const, transactionId: result.transactionId };
}

export async function cancelSnappPayInvoiceAction(invoiceId: string) {
  if (!invoiceId) {
    return { ok: false as const, reason: 'missing_id' };
  }

  const result = await cancelSnappPayPayment(invoiceId);
  if (!result.ok) {
    return { ok: false as const, reason: result.reason, code: result.code };
  }

  revalidatePath('/admin/orders');
  revalidatePath(`/admin/orders/${invoiceId}`);

  return { ok: true as const, transactionId: result.transactionId };
}

/**
 * Corrects the recipient details on an order.
 *
 * Authorisation is the `/admin/:path*` middleware matcher, which runs on server
 * action POSTs to this route too and 403s anything without admin access — the
 * same gate the sibling actions in this file rely on.
 *
 * Scope is the address, shipping method and delivery charge. Lines remain
 * read-only, while a corrected delivery charge is audited by the service.
 */
export async function updateInvoiceDetailsAction(invoiceId: string, patch: InvoiceDetailsPatch) {
  if (!invoiceId) {
    return { ok: false as const, reason: 'missing_id' };
  }

  try {
    const actor = await requireAuthenticatedUser(`/admin/orders/${invoiceId}`);
    if (!actor) {
      return { ok: false as const, reason: 'unauthorized' };
    }
    const result = await updateInvoiceDetails(invoiceId, patch, {
      id: actor.sub,
      phone: actor.phone,
    });
    if (!result.ok) {
      return { ok: false as const, reason: result.reason };
    }

    revalidatePath('/admin/orders');
    revalidatePath(`/admin/orders/${invoiceId}`);

    return { ok: true as const, changed: result.changes.length };
  } catch (error) {
    // A transient database outage or a legacy-document validation issue must
    // become an actionable form error, not an unhandled Server Components
    // exception that replaces the whole order page.
    logErrorLater({
      level: 'error',
      category: 'system',
      source: 'admin.orders.update-details',
      message: 'Failed to update invoice details',
      error,
      route: `/admin/orders/${invoiceId}`,
      metadata: { invoiceId },
    });
    return { ok: false as const, reason: 'temporary_unavailable' };
  }
}

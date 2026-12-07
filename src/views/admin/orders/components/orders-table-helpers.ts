import type { StatusTone } from '@/components/admin/status-badge';

import type { InvoiceStatus, InvoiceProgressState } from '../constants';

const dateFormatter = new Intl.DateTimeFormat('fa-IR', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export function formatDateTime(value?: string | null): string {
  if (!value) return '-';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '-' : dateFormatter.format(date);
}

export function getPaymentStatusLabel(status?: string | null): string | null {
  const normalized = status?.trim().toLowerCase();
  if (!normalized) return null;
  if (
    ['paid', 'verified', 'settled', 'success', 'succeeded', 'ok', 'done', 'completed'].includes(
      normalized,
    )
  ) {
    return 'موفق';
  }
  if (
    [
      'pending',
      'created',
      'initialized',
      'init',
      'processing',
      'waiting',
      'requested',
      'request',
      'requested_payment',
      'in_progress',
    ].includes(normalized)
  ) {
    return 'در انتظار';
  }
  if (['canceled', 'cancelled', 'cancel', 'void', 'voided', 'reversed'].includes(normalized)) {
    return 'کنسل شده';
  }
  if (
    [
      'failed',
      'failure',
      'error',
      'expired',
      'rejected',
      'reject',
      'denied',
      'unverified',
      'not_verified',
      'unsuccessful',
    ].includes(normalized)
  ) {
    return 'ناموفق';
  }
  return status ?? null;
}

export function getPaymentStatusTone(status?: string | null): StatusTone {
  const normalized = status?.trim().toLowerCase();
  if (!normalized) return 'neutral';
  if (
    ['paid', 'verified', 'settled', 'success', 'succeeded', 'ok', 'done', 'completed'].includes(
      normalized,
    )
  )
    return 'success';
  if (
    [
      'pending',
      'created',
      'initialized',
      'init',
      'processing',
      'waiting',
      'requested',
      'request',
      'requested_payment',
      'in_progress',
    ].includes(normalized)
  )
    return 'warning';
  if (
    [
      'failed',
      'failure',
      'error',
      'expired',
      'rejected',
      'reject',
      'denied',
      'unverified',
      'not_verified',
      'unsuccessful',
      'canceled',
      'cancelled',
      'cancel',
      'void',
      'voided',
      'reversed',
    ].includes(normalized)
  )
    return 'critical';
  return 'neutral';
}

export interface OrdersTableInvoice {
  id: string;
  number: string;
  status: InvoiceStatus;
  createdAt: string;
  updatedAt: string;
  grandTotal: number;
  discountTotal: number;
  shippingTotal: number;
  lineCount: number;
  customerName: string;
  customerPhone: string;
  customerState?: string;
  customerCity?: string;
  customerAddress?: string;
  customerPostalCode?: string;
  transportName: string;
  paymentMethod: string;
  paymentStatus?: string;
  paymentTransactionId?: string;
  paymentSettledAt?: string | null;
  torobCanSettle: boolean;
  appliedOfferCode?: string;
  progressState?: InvoiceProgressState | null;
  progressInProgressAt?: string | null;
  progressPackagedPostedAt?: string | null;
  progressOrderFinishedAt?: string | null;
  progressTrackingCode?: string | null;
  orderFlow?: {
    source: 'site' | 'marketplace';
    storefrontKey?: string;
    storefrontLabel: string;
    serviceId?: string;
    serviceLabel: string;
    statusLabel: string;
    issueLevel: 'ok' | 'warning' | 'danger';
    issue?: string;
    shippingServiceName?: string;
    trackingCode?: string;
    lastUpdatedAt?: string;
  };
  lines?: Array<{
    title: string;
    variantSummary?: string;
    quantity: number;
  }>;
}

export function getPaymentMethodLabel(method?: string | null): string {
  const normalized = method?.trim().toLowerCase();
  if (!normalized) return 'زرین پال';
  if (normalized === 'zarinpal') return 'زرین پال';
  if (normalized === 'torob') return 'ترب پی';
  if (normalized === 'azkivam') return 'ازکی وام';
  if (normalized === 'digipay') return 'دیجی پی';
  if (normalized === 'snapppay') return 'اسنپ پی';
  if (normalized === 'bajetpay') return 'باجت پی';
  return method!;
}

export function getProgressDate(invoice: OrdersTableInvoice): string | null | undefined {
  if (invoice.progressState === 'order-finished') return invoice.progressOrderFinishedAt;
  if (invoice.progressState === 'packaged-posted') return invoice.progressPackagedPostedAt;
  if (invoice.progressState === 'in-progress') return invoice.progressInProgressAt;
  return undefined;
}

export function getOrderFlowTone(level?: 'ok' | 'warning' | 'danger'): StatusTone {
  if (level === 'ok') return 'success';
  if (level === 'warning') return 'warning';
  if (level === 'danger') return 'critical';
  return 'neutral';
}

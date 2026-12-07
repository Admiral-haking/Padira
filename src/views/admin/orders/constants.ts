import type { InvoiceDocument } from '@/business/model-access/orders/Invoice';
import { INVOICE_PROGRESS_STATES, type InvoiceProgressState } from '@/orders/constants/progress';
import { faToman } from '@/components/admin/admin-tokens';
import type { StatusTone } from '@/components/admin/status-badge';

export type InvoiceStatus = InvoiceDocument['status'];

export const INVOICE_STATUSES: InvoiceStatus[] = [
  'draft',
  'pending',
  'paid',
  'refunded',
  'canceled',
];

export const STATUS_LABELS: Record<InvoiceStatus, string> = {
  draft: 'پیش‌نویس',
  pending: 'در انتظار پرداخت',
  paid: 'پرداخت شده',
  canceled: 'لغو شده',
  refunded: 'مرجوع شده',
};

/**
 * Invoice status as a `StatusBadge` tone.
 *
 * This replaces a table of hardcoded hex triples (`#637381` text on
 * `rgba(145,158,171,0.12)`, and so on). Those were lifted from a light-mode
 * template and never re-derived, so in dark mode the page painted mid-grey text
 * on a near-black card — the same five statuses that read fine in light mode
 * became unreadable the moment the scheme flipped. Tones resolve through the
 * theme, so both schemes are covered by one definition.
 *
 * `refunded` maps to `info` rather than a blue of its own: the palette has no
 * sixth hue that survives the contrast floor, and `StatusBadge` distinguishes it
 * with an icon and its label regardless.
 */
export const STATUS_TONES: Record<InvoiceStatus, StatusTone> = {
  draft: 'neutral',
  pending: 'warning',
  paid: 'success',
  canceled: 'critical',
  refunded: 'info',
};

export const formatToman = faToman;

export const STATUS_FILTERS: Array<{ value: 'all' | InvoiceStatus; label: string }> = [
  { value: 'all', label: 'همه سفارش‌ها' },
  ...INVOICE_STATUSES.map((status) => ({ value: status, label: STATUS_LABELS[status] })),
];

export { INVOICE_PROGRESS_STATES };
export type { InvoiceProgressState };

export const PROGRESS_LABELS: Record<InvoiceProgressState, { title: string; helper: string }> = {
  'in-progress': { title: 'در حال آماده‌سازی', helper: 'آماده‌سازی و بسته‌بندی سفارش' },
  'packaged-posted': { title: 'بسته‌بندی و ارسال', helper: 'تحویل به پست یا پیک' },
  'order-finished': { title: 'تحویل نهایی', helper: 'سفارش تکمیل شده است' },
};

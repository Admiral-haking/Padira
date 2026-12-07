/**
 * Persian labels for the raw status strings that reach the order list.
 *
 * The admin orders API composed its "جریان سفارش" label as
 * `${serviceLabel}: ${statusLabel}` where `statusLabel` was whatever the tracker
 * stored — an untranslated machine value. A cancelled website order therefore
 * rendered as `website: canceled` in the middle of an otherwise fully Persian
 * page, and `getTrackerServiceLabel` had no `website` case so even the service
 * half fell through to its raw id.
 *
 * Shared rather than view-local because the API route builds the label, and an
 * API route importing from `views/` would be the wrong direction.
 */

/** Site invoice statuses. */
export const ORDER_STATUS_LABELS_FA: Record<string, string> = {
  draft: 'پیش‌نویس',
  pending: 'در انتظار پرداخت',
  paid: 'پرداخت شده',
  refunded: 'مرجوع شده',
  canceled: 'لغو شده',
  cancelled: 'لغو شده',
};

/** Marketplace order/shipment statuses (Digikala, Basalaam, Snapp). */
export const MARKETPLACE_STATUS_LABELS_FA: Record<string, string> = {
  new: 'جدید',
  received: 'دریافت‌شده',
  partially_received: 'دریافت ناقص',
  rejected: 'رد شده',
  error: 'خطا',
  deleted: 'حذف‌شده',
  waiting: 'در انتظار ارسال',
  accepted: 'پذیرفته شده',
  processing: 'در حال پردازش',
  shipped: 'ارسال شده',
  delivered: 'تحویل شده',
  returned: 'مرجوع شده',
};

/** Site fulfilment progress, in both the hyphenated and underscored spellings. */
export const PROGRESS_STATE_LABELS_FA: Record<string, string> = {
  'in-progress': 'در حال آماده‌سازی',
  in_progress: 'در حال آماده‌سازی',
  'packaged-posted': 'بسته‌بندی و ارسال',
  packaged_posted: 'بسته‌بندی و ارسال',
  'order-finished': 'تحویل نهایی',
  order_finished: 'تحویل نهایی',
};

/**
 * Best Persian label for a raw status. Falls back to the original string so an
 * unmapped status from a marketplace still shows something rather than blank.
 */
export function toPersianStatusLabel(raw?: string | null): string {
  const value = String(raw ?? '').trim();
  if (!value) return '';
  const key = value.toLowerCase();
  return (
    PROGRESS_STATE_LABELS_FA[key] ??
    ORDER_STATUS_LABELS_FA[key] ??
    MARKETPLACE_STATUS_LABELS_FA[key] ??
    value
  );
}

/** Persian label for a tracker's service id. */
export function toPersianServiceLabel(serviceId?: string | null): string {
  const normalized = serviceId?.trim().toLowerCase();
  if (normalized === 'dgk' || normalized === 'digikala') return 'دیجی‌کالا';
  if (normalized === 'snapp' || normalized === 'snp') return 'اسنپ‌شاپ';
  if (normalized === 'basalaam' || normalized === 'bsl') return 'باسلام';
  if (normalized === 'torob') return 'ترب';
  if (normalized === 'website' || normalized === 'site') return 'وب‌سایت';
  return serviceId || 'سایت';
}

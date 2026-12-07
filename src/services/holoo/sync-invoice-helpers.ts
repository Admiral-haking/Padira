import { DateTime } from 'luxon';
import type { InvoiceDocument } from '@/models/orders/Invoice';
import { HOLOO_DUPLICATE_ID_CODE } from '@/holoo/constants/errors';

export const SALE_INVOICE_TYPE = 1; // 1 = فروش
export const RETURN_INVOICE_TYPE = 2; // 2 = برگشت از فروش

/**
 * تبدیل تومان به ریال. سایت همهٔ قیمت‌ها را به تومان نگه می‌دارد
 * (مثل `unitPriceEffective`) ولی هلو ریال می‌خواهد، پس هر تومان = ۱۰ ریال.
 * ⚠️ فقط برای مسیر «سایت» استفاده شود؛ مسیر مارکت‌پلیس از `tracker.amount`
 * استفاده می‌کند که از قبل ریال است (در `become-seller` در ۱۰ ضرب می‌شود).
 */
export function toRial(tomanAmount: number): number {
  return Math.round((Number(tomanAmount) || 0) * 10);
}

export type SyncInvoiceResult =
  | { ok: true; erpcode: string; number?: string }
  | { ok: false; skipped: string; detail?: unknown };

export function holooDate(value: Date): string {
  return DateTime.fromJSDate(value, { zone: 'Asia/Tehran' }).toFormat('yyyy-MM-dd');
}

export function holooTime(value: Date): string {
  return DateTime.fromJSDate(value, { zone: 'Asia/Tehran' }).toFormat('HH:mm');
}

/** Shape persisted in the dedup marker once an invoice is (or appears) posted. */
export type SyncMarker = {
  erpcode?: string;
  number?: string;
  saleSnapshot?: {
    detailinfo: Array<{
      id?: string;
      ProductErpCode: string;
      few: number;
      price: number;
      levy?: number;
      scot?: number;
      uniterpcode?: string;
      Comment?: string;
    }>;
    totalSum: number;
    discount: number;
  };
  /** Set when Holoo rejected the post as a duplicate we could not reconcile. */
  conflict?: boolean;
  reconciled?: boolean;
  syncedAt?: number;
  /** Permanently unsyncable (e.g. all lines reference deleted products). */
  skipped?: boolean;
  reason?: string;
  missingSkus?: string[];
};

/**
 * Whether the document is already posted in Holoo and must be reconciled rather
 * than re-sent.
 *
 * Two signals mean that. An HTTP 409, and Holoo's own error code 102 ("شناسه
 * سمت کلاینت تکراری است"), which is what it actually returns when a create
 * repeats a client-side id. The code was previously unreachable: `status` falls
 * back to 502 on every HolooError, so `status ?? holooCode` never once read the
 * code. Check the two independently.
 */
export function isConflict(error: unknown): boolean {
  const err = error as { status?: unknown; holooCode?: unknown } | null;
  if (String(err?.status) === '409') return true;
  return String(err?.holooCode) === HOLOO_DUPLICATE_ID_CODE;
}

/** Sales channels that can be synced to Holoo. */
export type SalesChannel = 'site' | 'digikala' | 'basalaam' | 'snapp';

/** Human-readable Persian labels for each channel. */
export const CHANNEL_LABELS: Record<SalesChannel, string> = {
  site: 'سایت',
  digikala: 'دیجی‌کالا',
  basalaam: 'باسلام',
  snapp: 'اسنپ‌شاپ',
};

/**
 * Base customer names for each channel.
 * Environment variables allow overriding per deployment.
 */
export const CHANNEL_CUSTOMER_NAMES: Record<SalesChannel, string> = {
  site: (process.env.HOLOO_CUSTOMER_SITE || 'مشتری سایت').trim(),
  digikala: (process.env.HOLOO_CUSTOMER_DIGIKALA || 'مشتری دیجیکالا').trim(),
  basalaam: (process.env.HOLOO_CUSTOMER_BASALAAM || 'مشتری باسلام').trim(),
  snapp: (process.env.HOLOO_CUSTOMER_SNAPP || 'مشتری اسنپ شاپ').trim(),
};

/**
 * Map serviceId from TrackerModel → SalesChannel.
 * Used when syncing marketplace orders to Holoo.
 */
export const SERVICE_TO_CHANNEL: Record<string, SalesChannel> = {
  dgk: 'digikala',
  basalaam: 'basalaam',
  snapp: 'snapp',
  website: 'site',
};

export function normalizeFa(value: string): string {
  return (value || '')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/‌/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function gatewayLabel(method?: string): string {
  const m = (method || '').toLowerCase();
  if (!m) return 'نامشخص';
  if (m.includes('snapp')) return 'اسنپ‌پی';
  if (m.includes('torob')) return 'ترب‌پی';
  if (m.includes('digipay')) return 'دیجی‌پی';
  if (m.includes('azki')) return 'ازکی‌وام';
  if (m.includes('zarin')) return 'زرین‌پال';
  if (m.includes('cod') || m.includes('cash')) return 'پرداخت در محل';
  return method as string;
}

export function faDateTime(d: Date): string {
  try {
    return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium', timeStyle: 'short' }).format(d);
  } catch {
    return d.toISOString().slice(0, 16);
  }
}

/** Build a rich comment for the invoice line, including buyer and order info. */
export function buildComment(
  invoice: InvoiceDocument,
  channel: SalesChannel,
  vendorLabel?: string,
): string {
  const a = invoice.addressSnapshot;
  const name = `${a?.fname ?? ''} ${a?.lname ?? ''}`.trim();
  const addr = [a?.state, a?.city, a?.address].filter(Boolean).join('، ');
  const created = invoice.createdAt instanceof Date ? invoice.createdAt : new Date();
  const channelDisplay = vendorLabel
    ? `${CHANNEL_LABELS[channel]} ${vendorLabel}`
    : CHANNEL_LABELS[channel];

  return [
    `خرید از ${channelDisplay}`,
    name && `خریدار: ${name}`,
    a?.phone && `تلفن: ${a.phone}`,
    addr && `آدرس: ${addr}`,
    a?.postalCode && `کدپستی: ${a.postalCode}`,
    `درگاه: ${gatewayLabel(invoice.paymentMethod)}`,
    `تاریخ: ${faDateTime(created)}`,
    `سفارش: ${invoice.number}`,
  ]
    .filter(Boolean)
    .join(' | ');
}

/**
 * Build a comment for marketplace orders (from TrackerModel). Includes the
 * buyer's contact/address when the tracker carries them (Digikala/marketplaces
 * provide these), falling back gracefully when a field is absent.
 */
export function buildMarketplaceComment(tracker: {
  serviceId?: string;
  vendorId?: string;
  orderId?: string;
  amount?: number;
  createdAt?: Date;
  customerName?: string;
  customerPhone?: string;
  customerPostalCode?: string;
  customerAddress?: string;
  customerCity?: string;
  customerState?: string;
}): string {
  const channel = SERVICE_TO_CHANNEL[String(tracker.serviceId || '')] || 'site';
  const channelDisplay = `${CHANNEL_LABELS[channel]} ${tracker.vendorId ?? ''}`.trim();
  const addr = [tracker.customerState, tracker.customerCity, tracker.customerAddress]
    .filter(Boolean)
    .join('، ');
  const createdAt = tracker.createdAt instanceof Date ? tracker.createdAt : new Date();

  return [
    `خرید از ${channelDisplay}`,
    tracker.customerName && `خریدار: ${tracker.customerName}`,
    tracker.customerPhone && `تلفن: ${tracker.customerPhone}`,
    addr && `آدرس: ${addr}`,
    tracker.customerPostalCode && `کدپستی: ${tracker.customerPostalCode}`,
    `شناسه سفارش: ${tracker.orderId ?? ''}`,
    `مبلغ: ${(tracker.amount || 0).toLocaleString()} ریال`,
    `تاریخ: ${faDateTime(createdAt)}`,
  ]
    .filter(Boolean)
    .join(' | ');
}

import { logAuditLater } from '@/observability/audit-log';
import { logErrorLater } from '@/observability/error-log';
import { notifyAdminInventoryAlertLater } from '@/services/notifications/admin-inventory-alert';

type DgkExternalStockChangeInput = {
  productId?: string;
  variantId?: string;
  productTitle?: string;
  variantDisplayName?: string;
  barcode?: string;
  vendorId: string;
  dgkVariantId: number;
  siteAvailableStock: number;
  sellerReservation: number;
  expectedSellerStock: number;
  marketplaceSellerStock: number;
  previousCachedStock?: number;
  lastIntendedSellerStock?: number;
  autoRepairScheduled?: boolean;
};

function fmt(value: unknown) {
  return new Intl.NumberFormat('fa-IR').format(Math.max(0, Number(value) || 0));
}

function fmtSigned(value: unknown) {
  const numeric = Number(value) || 0;
  return `${numeric > 0 ? '+' : ''}${new Intl.NumberFormat('fa-IR').format(numeric)}`;
}

export function logDgkExternalStockChange(input: DgkExternalStockChangeInput): void {
  const label = input.variantDisplayName || input.productTitle || input.barcode || 'کالای نامشخص';
  const absoluteDelta = Math.abs(input.marketplaceSellerStock - input.expectedSellerStock);
  const cachedDelta =
    input.previousCachedStock === undefined
      ? undefined
      : input.marketplaceSellerStock - input.previousCachedStock;
  const summary =
    `هشدار تغییر موجودی خارج از سیستم در دیجی‌کالا: ` +
    `برای «${label}» موجودی ثبت‌شده در دیجی‌کالا ${fmt(input.marketplaceSellerStock)} است، ` +
    `اما مقدار مورد انتظار سیستم ${fmt(input.expectedSellerStock)} است.`;

  const metadata = {
    entity: 'variant',
    entityId: input.variantId,
    productId: input.productId,
    productTitle: input.productTitle,
    variantId: input.variantId,
    variantDisplayName: input.variantDisplayName,
    variantBarcode: input.barcode,
    vendorId: input.vendorId,
    dgkVariantId: input.dgkVariantId,
    siteAvailableStock: input.siteAvailableStock,
    sellerReservation: input.sellerReservation,
    expectedSellerStock: input.expectedSellerStock,
    marketplaceSellerStock: input.marketplaceSellerStock,
    previousCachedStock: input.previousCachedStock,
    lastIntendedSellerStock: input.lastIntendedSellerStock,
    autoRepairScheduled: input.autoRepairScheduled === true,
    absoluteDelta,
    cachedDelta,
    reason: 'marketplace_stock_changed_outside_system_without_matching_site_or_reservation_change',
  };

  logErrorLater({
    level: 'warning',
    category: 'inventory',
    source: 'marketplace.inventory.external-change',
    message: summary,
    metadata,
  });

  const changes = [
    {
      field: 'dgkSellerStock',
      before: input.previousCachedStock,
      after: input.marketplaceSellerStock,
    },
    { field: 'lastIntendedSellerStock', after: input.lastIntendedSellerStock },
    { field: 'expectedSellerStock', after: input.expectedSellerStock },
    { field: 'siteAvailableStock', after: input.siteAvailableStock },
    { field: 'sellerReservation', after: input.sellerReservation },
  ];

  if (input.variantId) {
    logAuditLater({
      action: 'other',
      entity: 'variant',
      entityId: input.variantId,
      entityLabel: input.variantDisplayName || input.productTitle || input.barcode,
      summary,
      changes,
      severity: 'high',
      suspicious: true,
      metadata,
    });
  }

  if (input.productId) {
    logAuditLater({
      action: 'other',
      entity: 'product',
      entityId: input.productId,
      entityLabel: input.productTitle || input.variantDisplayName || input.barcode,
      summary,
      changes,
      severity: 'high',
      suspicious: true,
      metadata,
    });
  }

  notifyAdminInventoryAlertLater({
    title: 'هشدار تغییر موجودی خارج از سیستم',
    dedupeKey: [
      'inventory-external-change',
      'digikala',
      input.vendorId,
      input.dgkVariantId,
      input.marketplaceSellerStock,
      input.expectedSellerStock,
    ].join(':'),
    payloadSummary: `${label} dgk=${input.marketplaceSellerStock} expected=${input.expectedSellerStock}`,
    lines: [
      `کالا: ${label}`,
      `کانال: دیجی‌کالا / vendor ${input.vendorId}`,
      `موجودی فروشنده در دیجی‌کالا: ${fmt(input.marketplaceSellerStock)}`,
      `موجودی مورد انتظار سیستم: ${fmt(input.expectedSellerStock)}`,
      `اختلاف: ${fmt(absoluteDelta)}`,
      input.previousCachedStock === undefined
        ? 'موجودی قبلی کش‌شده: نامشخص'
        : `تغییر نسبت به آخرین sync: ${fmtSigned(cachedDelta)}`,
      `رزرو فروشنده: ${fmt(input.sellerReservation)}`,
      `موجودی قابل فروش سایت: ${fmt(input.siteAvailableStock)}`,
      input.autoRepairScheduled === true
        ? 'بازگردانی خودکار موجودی در مسیر sync قرار گرفت و فقط پس از read-back معتبر موفق ثبت می‌شود.'
        : 'بازگردانی خودکار انجام نشد؛ پنل دیجی‌کالا، سفارش‌های اخیر و موجودی فیزیکی بررسی شود و در صورت نیاز با اقدام صریح مدیر ارسال شود.',
    ],
  });
}

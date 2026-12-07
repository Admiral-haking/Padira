export type InventoryRiskRow = {
  productId: string;
  variantId: string;
  title?: string;
  slug?: string;
  sku?: string;
  barcode?: string;
  quantity: number;
  baseQuantity: number;
  reservedTotal: number;
  expectedAvailable: number;
  overReservedBy: number;
  riskScore: number;
  riskLevel: 'critical' | 'warning';
  lastStockChangeAt?: string;
  inventoryVersion?: number;
  frozen?: boolean;
  frozenAt?: string;
  frozenReason?: string;
};

export type InventoryRiskResponse = {
  total: number;
  critical: number;
  warning: number;
  rows: InventoryRiskRow[];
};

export const numberFormatter = new Intl.NumberFormat('fa-IR');

/**
 * Shared glossary for the inventory numbers. Every place that shows one of
 * these columns explains it the same way, so "اصلی" never means two things.
 */
export const INVENTORY_TERMS = {
  baseQuantity: 'موجودی اصلی (فیزیکی) انبار پیش از کسر رزروها.',
  reservedTotal: 'مجموع رزرو فعال همه کانال‌ها: سایت، دیجی‌کالا، اسنپ‌شاپ و باسلام.',
  quantity: 'موجودی قابل فروش ثبت‌شده روی کالا؛ همین عدد به مارکت‌پلیس‌ها push می‌شود.',
  expectedAvailable: 'مقدار درستِ قابل فروش بر اساس فرمول «اصلی منهای رزروها».',
  riskScore: 'امتیاز ریسک: رزرو بیش از موجودی و ناسازگاری فرمول قابل فروش را جمع می‌زند.',
  frozen: 'نشانگر قدیمی قفل محلی؛ قفل جدید ساخته نمی‌شود و این مقدار باید پاک‌سازی شود.',
} as const;

export function formatRiskDate(value?: string) {
  if (!value) return 'ثبت نشده';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return 'نامعتبر';
  return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'short', timeStyle: 'short' }).format(date);
}

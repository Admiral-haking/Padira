import { axiosRequest } from '@/utils/axios-request';
import type {
  AuditAction,
  AuditLogItem,
  AuditLogsResponse,
  AuditSeverity,
  PaletteColorKey,
} from './audit-logs-types';

export const numberFormatter = new Intl.NumberFormat('fa-IR');
export const dateFormatter = new Intl.DateTimeFormat('fa-IR', {
  dateStyle: 'medium',
  timeStyle: 'short',
});
const jalaliDateFormatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
  dateStyle: 'medium',
  timeStyle: 'short',
});
const gregorianDateFormatter = new Intl.DateTimeFormat('en-CA', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Tehran',
});
export function formatRelativeDate(value?: string | null) {
  if (!value) return 'ثبت نشده';
  const delta = Date.now() - new Date(value).getTime();
  if (!Number.isFinite(delta)) return 'نامشخص';
  const minutes = Math.max(0, Math.floor(delta / 60_000));
  if (minutes < 1) return 'همین حالا';
  if (minutes < 60) return `${numberFormatter.format(minutes)} دقیقه پیش`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${numberFormatter.format(hours)} ساعت پیش`;
  return `${numberFormatter.format(Math.floor(hours / 24))} روز پیش`;
}

const SEMANTIC_COLOR: Record<PaletteColorKey, string> = {
  primary: 'var(--primary)',
  secondary: 'var(--accent)',
  info: 'var(--muted-foreground)',
  success: 'var(--success)',
  warning: 'var(--warning)',
  error: 'var(--destructive)',
};

export const colorVar = (key: PaletteColorKey) => SEMANTIC_COLOR[key];
export const colorAlpha = (key: PaletteColorKey, opacity: number) => {
  const amount = Math.max(0, Math.min(1, opacity));
  return `color-mix(in srgb, ${colorVar(key)} ${amount * 100}%, transparent)`;
};

export const actionMeta: Record<
  AuditAction,
  { label: string; color: 'success' | 'info' | 'error' | 'warning' | 'secondary' }
> = {
  create: { label: 'افزودن', color: 'success' },
  update: { label: 'ویرایش', color: 'info' },
  delete: { label: 'حذف', color: 'error' },
  publish: { label: 'انتشار', color: 'warning' },
  login: { label: 'ورود', color: 'secondary' },
  logout: { label: 'خروج', color: 'secondary' },
  other: { label: 'سایر', color: 'secondary' },
};

export const severityMeta: Record<
  AuditSeverity,
  { label: string; color: 'default' | 'info' | 'warning' | 'error' }
> = {
  low: { label: 'کم', color: 'default' },
  medium: { label: 'متوسط', color: 'info' },
  high: { label: 'مهم', color: 'warning' },
  critical: { label: 'بحرانی', color: 'error' },
};

export const dateRangeOptions = [
  { value: '', label: 'همه زمان‌ها' },
  { value: 'today', label: 'امروز' },
  { value: 'yesterday', label: 'دیروز' },
  { value: '7d', label: '۷ روز' },
  { value: '30d', label: '۳۰ روز' },
  { value: 'custom', label: 'بازه دلخواه' },
];

// Persian display names for known entity types; unknown entities fall back to the raw key.
export const entityLabels: Record<string, string> = {
  user: 'کاربر',
  product: 'محصول',
  order: 'سفارش',
  category: 'دسته‌بندی',
  media: 'رسانه',
  page: 'برگه',
  offer: 'پیشنهاد',
  blog: 'وبلاگ',
  settings: 'تنظیمات',
  'settings:site-info': 'تنظیمات اطلاعات سایت',
  'settings:site-config': 'تنظیمات فنی سایت',
  variant: 'تنوع محصول',
  productType: 'نوع محصول',
  blogPost: 'نوشته بلاگ',
  blogCategory: 'دسته‌بندی بلاگ',
  seoMetaOverride: 'SEO',
  transport: 'روش ارسال',
  review: 'نظر',
  reviewRequest: 'درخواست نظر',
  inventoryComparison: 'همگام‌سازی موجودی',
  marketplacePresence: 'بررسی اتصال مارکت‌پلیس',
  marketplaceVendors: 'فروشنده‌های مارکت‌پلیس',
  marketplaceVariant: 'کنترل تنوع مارکت‌پلیس',
  marketplaceTracking: 'رهگیری مارکت‌پلیس',
  marketplaceOrder: 'سفارش مارکت‌پلیس',
  digikalaVariantPresence: 'بررسی اتصال دیجیکالا',
  digikalaInventory: 'موجودی دیجیکالا',
  digikalaActivation: 'فعال‌سازی دیجیکالا',
  digikalaPrice: 'قیمت دیجیکالا',
  digikalaAuth: 'اتصال دیجیکالا',
  digikalaOrder: 'سفارش دیجیکالا',
  digikalaBecomeSeller: 'درخواست فروشندگی دیجیکالا',
  basalaamAuth: 'اتصال باسلام',
  basalaamWebhook: 'وبهوک باسلام',
  basalaamVariant: 'تنوع باسلام',
  basalaamDiscount: 'تخفیف باسلام',
  snappAuth: 'اتصال اسنپ',
  digikalaOpenApiPreferences: 'تنظیمات Open API دیجیکالا',
  aiRequest: 'درخواست هوش مصنوعی',
  aiPrompt: 'پرامپت هوش مصنوعی',
  auth: 'احراز هویت',
  paymentCallback: 'بازگشت پرداخت',
  paymentQuality: 'کیفیت پرداخت',
  webhook: 'وبهوک',
  invoicePreview: 'پیش‌نمایش فاکتور',
  holooConfig: 'تنظیمات هلو',
  holooCustomer: 'مشتری هلو',
  holooInvoice: 'فاکتور هلو',
  holooInvoiceSync: 'همگام‌سازی فاکتور هلو',
  holooProduct: 'محصول هلو',
  holooProductMapping: 'نگاشت محصول هلو',
  holooPayment: 'پرداخت هلو',
  holooDocument: 'سند هلو',
  holooVendorMap: 'نگاشت فروشنده هلو',
  holooCategoryMap: 'نگاشت دسته هلو',
  holooPrefixMap: 'نگاشت پیشوند هلو',
  holooTrackerSync: 'همگام‌سازی رهگیری هلو',
  holooReturnSync: 'همگام‌سازی مرجوعی هلو',
  'wms-workflow': 'گردش‌کار انبار',
  'wms-reconcile': 'مغایرت‌گیری انبار',
  'wms-movement': 'حرکت انبار',
  'wms-cycle-count': 'شمارش دوره‌ای انبار',
  'wms-assistant': 'دستیار انبار',
  'seo-assistant': 'دستیار SEO',
  syncJob: 'وظیفه همگام‌سازی',
  panelData: 'داده پنل',
  tracking: 'رهگیری',
  transportQuote: 'استعلام ارسال',
  barcodePrefix: 'پیشوند بارکد',
  slide: 'اسلاید',
  torobFeed: 'فید ترب',
};
export const entityLabel = (entity: string) => entityLabels[entity] ?? entity;

export const roleLabels: Record<string, string> = {
  admin: 'مدیر کل',
  manager: 'مدیر',
  staff: 'کارمند',
  customer: 'مشتری',
};

export async function fetcher(url: string): Promise<AuditLogsResponse> {
  const response = await axiosRequest(url, { credentials: 'include' });
  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(text || 'دریافت گزارش فعالیت‌ها ناموفق بود.');
  }
  return response.json() as Promise<AuditLogsResponse>;
}

export function formatDate(value?: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'نامشخص'
    : `${jalaliDateFormatter.format(date)} | ${gregorianDateFormatter.format(date)}`;
}

export const detailFieldLabels: Record<string, string> = {
  title: 'عنوان',
  slug: 'آدرسک',
  status: 'وضعیت',
  active: 'فعال بودن',
  price: 'قیمت',
  priceAmount: 'مبلغ قیمت',
  promotionPrice: 'قیمت تخفیفی',
  referencePrice: 'قیمت مرجع',
  inventory: 'موجودی',
  quantity: 'تعداد موجودی',
  stock: 'موجودی',
  roles: 'نقش‌ها',
  permissions: 'دسترسی‌ها',
  phone: 'شماره موبایل',
  fname: 'نام',
  lname: 'نام خانوادگی',
  syncedVariants: 'تنوع‌های همگام‌شده',
  serviceSucceeded: 'درخواست‌های موفق سرویس',
  serviceFailed: 'درخواست‌های ناموفق سرویس',
  serviceRequests: 'کل درخواست‌های سرویس',
  requested: 'درخواست‌شده',
  skipped: 'ردشده',
  errors: 'خطاها',
  variantIds: 'شناسه تنوع‌ها',
  foundVariants: 'تنوع‌های پیدا شده',
  digikala: 'دیجیکالا',
  snapp: 'اسنپ',
  basalaam: 'باسلام',
  grandTotal: 'مبلغ نهایی',
  route: 'مسیر',
  method: 'متد',
  ip: 'آدرس IP',
};

export function humanFieldLabel(field: string): string {
  if (detailFieldLabels[field]) return detailFieldLabels[field];
  const normalized = field
    .replace(/\[(\d+)\]/g, ' $1 ')
    .replace(/[._-]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .trim();
  return (detailFieldLabels[normalized] ?? normalized) || field;
}

export function formatValue(value: unknown): string {
  if (value == null || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'بله' : 'خیر';
  if (typeof value === 'number') return numberFormatter.format(value);
  if (value instanceof Date) return formatDate(value.toISOString());
  if (Array.isArray(value)) {
    if (!value.length) return '—';
    return value.slice(0, 20).map(formatValue).join('، ');
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>);
    if (!entries.length) return '—';
    return entries
      .slice(0, 12)
      .map(([key, item]) => `${humanFieldLabel(key)}: ${formatValue(item)}`)
      .join(' | ');
  }
  return String(value);
}

export function describeChange(change: { field: string; before?: unknown; after?: unknown }) {
  const field = humanFieldLabel(change.field);
  const before = formatValue(change.before);
  const after = formatValue(change.after);
  if (before === '—' && after !== '—') return `${field} با مقدار «${after}» ثبت شد.`;
  if (before !== '—' && after === '—') return `${field} که قبلاً «${before}» بود حذف شد.`;
  if (before === after) return `${field} بدون تغییر قابل مشاهده ثبت شد.`;
  return `${field} از «${before}» به «${after}» تغییر کرد.`;
}

export function auditMetadataEntries(item: AuditLogItem) {
  return Object.entries(metadataRecord(item))
    .filter(([key, value]) => {
      if (value == null || value === '') return false;
      return !['actorAvatarUrl', 'imageUrl', 'mediaId'].includes(key);
    })
    .map(([key, value]) => ({
      key,
      label: humanFieldLabel(key),
      value: formatValue(value),
    }));
}

export function metadataRecord(item: AuditLogItem): Record<string, unknown> {
  return item.metadata && typeof item.metadata === 'object'
    ? (item.metadata as Record<string, unknown>)
    : {};
}

export function metaString(item: AuditLogItem, key: string): string | undefined {
  const value = metadataRecord(item)[key];
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

export function entityHref(item: AuditLogItem): string | undefined {
  const meta = metadataRecord(item);
  if (item.entity === 'variant' || item.entity === 'product') {
    const productId =
      typeof meta.productId === 'string'
        ? meta.productId
        : item.entity === 'product'
          ? item.entityId
          : undefined;
    return productId ? `/admin/catalog/products/save?id=${productId}` : undefined;
  }
  if (item.entity === 'user' && item.entityId) return `/admin/users/save?id=${item.entityId}`;
  if (item.entity === 'order' && item.entityId) return `/admin/orders/${item.entityId}`;
  return undefined;
}

export function subjectTitle(item: AuditLogItem): string {
  const productTitle = metaString(item, 'productTitle');
  const vendorId = metaString(item, 'vendorId');
  const title =
    item.entity === 'variant'
      ? productTitle || item.entityLabel || item.entityId || entityLabel(item.entity)
      : item.entityLabel || productTitle || item.entityId || entityLabel(item.entity);

  if (item.entity === 'inventoryComparison') return 'همگام‌سازی موجودی پنل‌ها';
  if (item.entity === 'marketplacePresence') return 'اتصال تنوع‌های سفارش به پنل‌ها';
  if (item.entity === 'digikalaVariantPresence') return 'اتصال تنوع‌های دیجیکالا به پنل‌ها';
  if (item.entity === 'basalaamAuth') return vendorId ? `اتصال باسلام ${vendorId}` : 'اتصال باسلام';
  if (item.entity === 'basalaamDiscount')
    return vendorId ? `تخفیف باسلام ${vendorId}` : 'تخفیف باسلام';
  if (item.entity === 'invoicePreview') return 'پیش‌نمایش قیمت فاکتور';
  return title;
}

export function subjectSubtitle(item: AuditLogItem): string | undefined {
  const variantSku = metaString(item, 'variantSku');
  const variantBarcode = metaString(item, 'variantBarcode');
  const meta = metadataRecord(item);
  const count = (key: string) => {
    const value = meta[key];
    return typeof value === 'number' ? numberFormatter.format(value) : undefined;
  };

  if (item.entity === 'variant') {
    return [
      variantSku ? `SKU: ${variantSku}` : '',
      variantBarcode ? `بارکد: ${variantBarcode}` : '',
    ]
      .filter(Boolean)
      .join(' · ');
  }
  if (item.entity === 'inventoryComparison') {
    return [
      count('serviceRequests') ? `${count('serviceRequests')} درخواست سرویس` : '',
      Array.isArray(meta.variantIds)
        ? `${numberFormatter.format(meta.variantIds.length)} تنوع`
        : '',
    ]
      .filter(Boolean)
      .join(' · ');
  }
  if (item.entity === 'marketplacePresence' || item.entity === 'digikalaVariantPresence') {
    return [
      count('foundVariants') ? `${count('foundVariants')} مورد پیدا شد` : '',
      count('digikala') ? `دیجیکالا: ${count('digikala')}` : '',
      count('snapp') ? `اسنپ: ${count('snapp')}` : '',
      count('basalaam') ? `باسلام: ${count('basalaam')}` : '',
    ]
      .filter(Boolean)
      .join(' · ');
  }
  if (item.entity === 'invoicePreview') {
    return count('grandTotal') ? `مبلغ نهایی: ${count('grandTotal')}` : undefined;
  }
  return item.entityId ? `شناسه: ${item.entityId}` : undefined;
}

export function toDateInputValue(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tehran',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function resolveDateRange(range: string): { from?: string; to?: string } {
  const now = new Date();
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);

  if (range === 'today') return { from: start.toISOString() };
  if (range === 'yesterday') {
    const yesterdayStart = new Date(start.getTime() - 24 * 60 * 60 * 1000);
    const yesterdayEnd = new Date(start.getTime() - 1);
    return { from: yesterdayStart.toISOString(), to: yesterdayEnd.toISOString() };
  }
  if (range === '7d')
    return { from: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString() };
  if (range === '30d') {
    return { from: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString() };
  }
  return {};
}

import { axiosRequest } from '@/utils/axios-request';
import type {
  ErrorLogCategory,
  ErrorLogItem,
  ErrorLogLevel,
  ErrorLogsResponse,
  PaletteColorKey,
} from './error-logs-types';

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

export const colorVar = (key: PaletteColorKey) => `var(--mui-palette-${key}-main)`;
export const colorAlpha = (key: PaletteColorKey, opacity: number) =>
  `rgba(var(--mui-palette-${key}-mainChannel) / ${opacity})`;

export const levelMeta: Record<
  ErrorLogLevel,
  { label: string; color: 'error' | 'warning' | 'info' | 'success' | 'secondary' }
> = {
  error: { label: 'خطا', color: 'error' },
  warning: { label: 'هشدار', color: 'warning' },
  info: { label: 'اطلاع', color: 'info' },
  success: { label: 'موفق', color: 'success' },
  debug: { label: 'تشخیصی', color: 'secondary' },
};

export function logLifecycleMeta(item: Pick<ErrorLogItem, 'level' | 'resolvedAt'>) {
  const actionable = item.level === 'error' || item.level === 'warning';
  if (!actionable) return { label: 'ثبت‌شده', color: 'info' as const, actionable: false };
  return item.resolvedAt
    ? { label: 'حل‌شده', color: 'success' as const, actionable: true }
    : { label: 'باز', color: 'warning' as const, actionable: true };
}

export const categoryLabels: Record<ErrorLogCategory, string> = {
  api: 'API',
  payment: 'پرداخت',
  sync: 'Sync',
  marketplace: 'مارکت‌پلیس',
  ai: 'هوش مصنوعی',
  system: 'سیستم',
  wms: 'انبارداری',
  seo: 'SEO',
  auth: 'احراز هویت',
  inventory: 'موجودی',
  shipping: 'ارسال',
  holoo: 'هلو',
};

export async function fetcher(url: string): Promise<ErrorLogsResponse> {
  const response = await axiosRequest(url, { credentials: 'include' });
  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(text || 'دریافت لاگ خطاها ناموفق بود.');
  }
  return response.json() as Promise<ErrorLogsResponse>;
}

export function normalizeErrorLogPresetQuery(query: string): string {
  const params = new URLSearchParams(query);
  if (!params.has('resolved') && !params.has('resolvedOnly')) {
    params.set('resolved', 'false');
  }
  return params.toString();
}

export function formatDate(value?: string | null) {
  if (!value) return 'ثبت نشده';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'نامشخص'
    : `${jalaliDateFormatter.format(date)} | ${gregorianDateFormatter.format(date)}`;
}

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

/** Keep dense operational messages readable in list rows; details retain the full text. */
export function summarizeErrorMessage(value: unknown, maxLength = 220): string {
  const text = String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return 'بدون پیام';
  if (text.length <= maxLength) return text;
  return `${text.slice(0, Math.max(1, maxLength - 1)).trimEnd()}…`;
}

const metadataLabels: Record<string, string> = {
  message: 'پیام',
  reason: 'علت',
  error: 'خطا',
  code: 'کد',
  status: 'وضعیت',
  statusCode: 'کد وضعیت HTTP',
  response: 'پاسخ سرویس',
  request: 'درخواست',
  body: 'بدنه',
  payload: 'داده ارسالی',
  vendorId: 'شناسه فروشنده',
  variantId: 'شناسه تنوع',
  barcode: 'بارکد',
  invoiceId: 'شناسه فاکتور',
  orderId: 'شناسه سفارش',
  route: 'مسیر',
  method: 'متد',
  source: 'منبع',
  stack: 'Stack',
  errors: 'خطاها',
  attempted: 'تعداد تلاش',
  succeeded: 'موفق',
  failed: 'ناموفق',
  synced: 'همگام‌شده',
  skipped: 'ردشده',
};

export function humanErrorKey(key: string): string {
  return (
    (metadataLabels[key] ??
      key
        .replace(/\[(\d+)\]/g, ' $1 ')
        .replace(/[._-]+/g, ' ')
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .trim()) ||
    key
  );
}

export function formatDiagnosticValue(value: unknown): string {
  if (value == null || value === '') return 'ثبت نشده';
  if (typeof value === 'boolean') return value ? 'بله' : 'خیر';
  if (typeof value === 'number') return numberFormatter.format(value);
  if (Array.isArray(value)) {
    if (!value.length) return 'ثبت نشده';
    return value.slice(0, 20).map(formatDiagnosticValue).join('، ');
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>);
    if (!entries.length) return 'ثبت نشده';
    return entries
      .slice(0, 14)
      .map(([key, item]) => `${humanErrorKey(key)}: ${formatDiagnosticValue(item)}`)
      .join(' | ');
  }
  return String(value);
}

export function metadataEntries(item: ErrorLogItem) {
  if (!item.metadata || typeof item.metadata !== 'object') return [];
  return Object.entries(item.metadata as Record<string, unknown>)
    .filter(([key, value]) => value != null && value !== '' && key !== 'stack')
    .map(([key, value]) => ({
      key,
      label: humanErrorKey(key),
      value: formatDiagnosticValue(value),
    }));
}

export function statusCodeExplanation(statusCode?: number) {
  if (!statusCode) return 'کد HTTP ثبت نشده است.';
  if (statusCode >= 500) return 'خطای سمت سرور یا سرویس خارجی است و نیاز به بررسی فنی دارد.';
  if (statusCode === 401 || statusCode === 403) return 'مشکل احراز هویت یا دسترسی رخ داده است.';
  if (statusCode === 404) return 'مسیر یا منبع موردنظر پیدا نشده است.';
  if (statusCode === 429) return 'درخواست‌ها بیش از حد مجاز ارسال شده‌اند.';
  if (statusCode >= 400) return 'درخواست نامعتبر بوده یا داده لازم را نداشته است.';
  if (statusCode >= 300) return 'پاسخ redirect یا وضعیت غیرمستقیم دریافت شده است.';
  return 'پاسخ در محدوده موفق ثبت شده، اما خطا از بخش دیگری گزارش شده است.';
}

export function sourceExplanation(item: ErrorLogItem) {
  const category = categoryLabels[item.category] ?? item.category;
  const route = item.route ? ` در مسیر ${item.method ? `${item.method} ` : ''}${item.route}` : '';
  const lifecycle = logLifecycleMeta(item);
  const status = lifecycle.actionable
    ? item.resolvedAt
      ? 'این خطا حل‌شده علامت‌گذاری شده است.'
      : 'این خطا هنوز باز است.'
    : 'این رکورد اطلاع‌رسانی است و در صف خطاهای باز قرار نمی‌گیرد.';
  return `${levelMeta[item.level].label} از بخش ${category}${route} ثبت شده است. ${status}`;
}

export function errorImpactText(item: ErrorLogItem) {
  if (item.level === 'warning')
    return 'اثر احتمالی: نیاز به پیگیری دارد ولی الزاماً باعث توقف کامل کاربر نشده است.';
  if (item.level === 'info') return 'اثر احتمالی: برای ردگیری وضعیت ثبت شده و معمولاً بحرانی نیست.';
  if (item.category === 'payment')
    return 'اثر احتمالی: ممکن است پرداخت یا بازگشت پرداخت کاربر مختل شده باشد.';
  if (item.category === 'sync' || item.category === 'marketplace' || item.category === 'inventory')
    return 'اثر احتمالی: ممکن است همگام‌سازی موجودی، قیمت یا سفارش با سرویس بیرونی ناقص مانده باشد.';
  return 'اثر احتمالی: یک عملیات سایت یا API با خطا روبه‌رو شده و باید از جزئیات زیر بررسی شود.';
}

function metadataText(item: ErrorLogItem): string {
  return JSON.stringify(item.metadata ?? {}).toLocaleLowerCase('fa-IR');
}

/** Explain the operational outcome, not just the transport status code. */
export function humanFailureExplanation(item: ErrorLogItem) {
  // Older log rows may not contain a source. Keep the detail view usable for
  // those records instead of allowing an incomplete payload to crash it.
  const source = String(item.source ?? '').toLocaleLowerCase('en-US');
  const message = String(item.message ?? '').toLocaleLowerCase('fa-IR');
  const details = metadataText(item);

  if (
    message.includes('digikala_seller_code_missing') ||
    details.includes('digikala_seller_code_missing')
  ) {
    return 'کد فروشندگی این شعبهٔ دیجی‌کالا ثبت نشده است؛ درخواست اصلاً به مارکت‌پلیس ارسال نشده. از صفحهٔ دسترسی دیجی‌کالا، کد فروشندگی همان شعبه را ثبت کنید. این خطا به معنی خرابی موجودی یا قیمت نیست و تا ثبت کد، تلاش خودکار تکرار نمی‌شود.';
  }
  if (
    message.includes('snapp_duplicate_sku_target_mismatch') ||
    details.includes('snapp_duplicate_sku_target_mismatch')
  ) {
    return 'اسنپ برای این بارکد بیش از یک رکورد دارد و رکورد مورد انتظار سیستم با رکوردی که سرویس به‌روزرسانی کرده یکی نیست. سیستم عمداً نگاشت را خودکار عوض نمی‌کند؛ ابتدا نگاشت یکتا را در بخش اتصال واریانت‌ها اصلاح کنید، سپس همگام‌سازی را دوباره اجرا کنید.';
  }
  if (
    message.includes('snapp_product_update_rejected') ||
    details.includes('snapp_product_update_rejected')
  ) {
    return 'اسنپ تغییر موجودی را نپذیرفت چون این کالا برای فعال بودن حداقل یک روش ارسال ندارد. روش ارسال کالا را در پنل اسنپ کامل کنید؛ تا آن زمان موفقیت موجودی تأیید نشده است.';
  }
  if (
    message.includes('marketplace_stock_push_failed') ||
    details.includes('marketplace_stock_push_failed')
  ) {
    return 'همگام‌سازی موجودی به‌صورت چنداتصالی اجرا شده و حداقل یکی از اتصال‌ها شکست خورده است. نتیجهٔ هر مارکت‌پلیس را جداگانه بررسی کنید؛ این پیام به‌تنهایی به معنی موفقیت همهٔ اتصال‌ها نیست.';
  }
  if (
    message.includes('marketplace_sync_') ||
    details.includes('marketplace_sync_') ||
    message.includes('marketplace_response_failed') ||
    details.includes('marketplace_response_failed')
  ) {
    const responseText = details.includes('rejected') || details.includes('failed');
    return responseText
      ? 'مارکت‌پلیس پاسخ HTTP یا بدنهٔ عملیاتی را رد کرده است؛ این مورد موفق محسوب نمی‌شود. علت و شناسهٔ واریانت را بررسی کنید و فقط پس از read-back معتبر دوباره ارسال کنید.'
      : 'پاسخ مارکت‌پلیس ناقص یا نامعتبر ثبت شده است؛ نتیجهٔ انتقال قطعی نیست و باید با read-back و وضعیت job بررسی شود.';
  }
  if (
    message.includes('marketplace_stock_push_wait_timeout') ||
    details.includes('marketplace_stock_push_wait_timeout')
  ) {
    return 'زمان انتظار برای پایان ارسال موجودی تمام شده است؛ این نتیجه قطعی نیست و نباید موفق اعلام شود. سیستم عملیات را در صف نگه می‌دارد تا بعداً با read-back مشخص شود مقدار واقعاً در مارکت‌پلیس ثبت شده یا نه.';
  }
  if (message.includes('readback_mismatch') || details.includes('readback_mismatch')) {
    return 'مارکت‌پلیس پاسخ اولیه را پذیرفته، اما مقدار واقعی برگشتی با مقدار درخواستی یکی نیست؛ این مورد باید ناموفق یا ناقص بماند و با تلاش بعدی اصلاح شود.';
  }

  if (source.includes('orphan-fail-closed') || details.includes('orphan_marketplace')) {
    return 'این آگهی در مارکت‌پلیس موجودی مثبت دارد، اما در سایت هیچ واریانت یکتایی برای آن پیدا نشده است. سیستم عمداً موجودی را تغییر نداده تا موجودی به کالای اشتباه وصل نشود. ابتدا نگاشت barcode یا شناسه واریانت را اصلاح کنید.';
  }
  if (
    source === 'digikala.stock-update' &&
    (details.includes('marketplace.stock.not.updated.zero') || message.includes('not.updated.zero'))
  ) {
    return 'دیجی‌کالا مقدار صفر را نپذیرفته است. سیستم دوباره مقدار را حدس نمی‌زند؛ ابتدا از دیجی‌کالا read-back می‌گیرد. اگر مقدار واقعی صفر باشد، این خطا بی‌خطر و هم‌معنای «قبلاً صفر بوده» است؛ اگر بیشتر از صفر باشد، این واریانت واقعاً هنوز اصلاح نشده است.';
  }
  if (source === 'digikala.stock-update' && item.statusCode === 400) {
    return 'دیجی‌کالا درخواست موجودی را رد کرده است؛ بنابراین این واریانت را موفق حساب نکنید. علت دقیق باید در «پاسخ سرویس» و «خطاها» بررسی شود؛ معمولاً مربوط به وضعیت واریانت، قیمت، activation یا قوانین listing است.';
  }
  if (item.statusCode === 401 || item.statusCode === 403) {
    return 'مارکت‌پلیس اجازه انجام عملیات را نداده است. تا refresh شدن توکن یا اصلاح دسترسی، موجودی را موفق حساب نکنید.';
  }
  if (item.statusCode === 429) {
    return 'مارکت‌پلیس به‌دلیل تعداد زیاد درخواست‌ها پاسخ نداده است. این مورد «اعمال نشدن قطعی» نیست؛ باید بعد از زمان محدودیت دوباره با read-back بررسی شود.';
  }
  if (item.level === 'info' && item.statusCode && item.statusCode < 300) {
    return 'این رکورد خطا نیست؛ فقط ثبت موفق یک درخواست است. برای فهمیدن اعمال موجودی باید نتیجه sync و مقدار read-back همان واریانت را بررسی کنید.';
  }
  return statusCodeExplanation(item.statusCode);
}

export function buildUrl(filters: {
  page: number;
  q: string;
  level: string;
  category: string;
  resolved: string;
  source?: string;
  userId?: string;
  requestId?: string;
  fingerprint?: string;
  from?: string;
  to?: string;
  grouped?: boolean;
}) {
  // Date inputs are calendar dates in Tehran, not dates in the Node/browser
  // machine timezone. Keep the API boundary deterministic in every runtime.
  const tehranBoundary = (date: string, endOfDay: boolean) =>
    new Date(`${date}T${endOfDay ? '23:59:59.999' : '00:00:00'}+03:30`).toISOString();
  const params = new URLSearchParams();
  params.set('page', String(filters.page));
  params.set('limit', '25');
  if (filters.q.trim()) params.set('q', filters.q.trim());
  if (filters.level) params.set('level', filters.level);
  if (filters.category) params.set('category', filters.category);
  if (filters.resolved) params.set('resolved', filters.resolved);
  if (filters.source?.trim()) params.set('source', filters.source.trim());
  if (filters.userId?.trim()) params.set('userId', filters.userId.trim());
  if (filters.requestId?.trim()) params.set('requestId', filters.requestId.trim());
  if (filters.fingerprint?.trim()) params.set('fingerprint', filters.fingerprint.trim());
  if (filters.from) params.set('from', tehranBoundary(filters.from, false));
  if (filters.to) params.set('to', tehranBoundary(filters.to, true));
  if (filters.grouped) params.set('grouped', 'true');
  return `/api/admin/error-logs?${params.toString()}`;
}

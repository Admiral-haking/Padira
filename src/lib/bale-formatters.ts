import type { InvoiceDocument } from '@/models/orders/Invoice';
import type {
  BalePhotoMessage,
  BaleReplyMarkup,
  MarketplacePurchaseNotification,
} from '@/lib/bale-types';

function clean(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function money(value: unknown): string {
  const amount = Number(value);
  return `${new Intl.NumberFormat('fa-IR').format(Number.isFinite(amount) ? amount : 0)} تومان`;
}

function date(value: unknown): string {
  const parsed = value ? new Date(value as string | number | Date) : new Date();
  if (Number.isNaN(parsed.getTime())) return '';
  return new Intl.DateTimeFormat('fa-IR', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Tehran',
  }).format(parsed);
}

function label(value: unknown, labels: Record<string, string>): string {
  const key = clean(value);
  return labels[key] ?? key ?? 'نامشخص';
}

type BaleMarketplaceMeta = {
  title: string;
  headline: string;
  variantLabel: string;
  orderLabel: string;
  vendorLabel: string;
  note: string;
};

function marketplaceMeta(serviceId: unknown): BaleMarketplaceMeta {
  const key = clean(serviceId);
  const map: Record<string, BaleMarketplaceMeta> = {
    website: {
      title: 'فروشگاه سایت',
      headline: 'خرید سایت ثبت شد',
      variantLabel: 'شناسه واریانت سایت',
      orderLabel: 'شماره سفارش سایت',
      vendorLabel: 'شعبه/فروشنده',
      note: 'این سفارش از فروشگاه سایت ثبت شده و مبنای اصلی موجودی سایت است.',
    },
    dgk: {
      title: 'دیجی‌کالا',
      headline: 'سفارش جدید دیجی‌کالا ثبت شد',
      variantLabel: 'کد تنوع دیجی‌کالا',
      orderLabel: 'شماره سفارش دیجی‌کالا',
      vendorLabel: 'فروشنده دیجی‌کالا',
      note: 'پس از آماده‌سازی، موجودی آزاد دیجی‌کالا را با رزرو سفارش اشتباه نگیرید.',
    },
    basalaam: {
      title: 'باسلام',
      headline: 'سفارش جدید باسلام ثبت شد',
      variantLabel: 'شناسه محصول/تنوع باسلام',
      orderLabel: 'شماره سفارش باسلام',
      vendorLabel: 'غرفه/فروشنده باسلام',
      note: 'مبالغ دریافتی باسلام در پنل به تومان نمایش داده می‌شود.',
    },
    snapp: {
      title: 'اسنپ‌شاپ',
      headline: 'سفارش جدید اسنپ‌شاپ ثبت شد',
      variantLabel: 'بارکد/شناسه اسنپ‌شاپ',
      orderLabel: 'شماره سفارش اسنپ‌شاپ',
      vendorLabel: 'فروشنده اسنپ‌شاپ',
      note: 'شناسه آیتم تا جای ممکن با بارکد سایت یکسان نگه داشته می‌شود.',
    },
  };
  return (
    map[key] ?? {
      title: key || 'مارکت‌پلیس',
      headline: 'سفارش جدید مارکت‌پلیس ثبت شد',
      variantLabel: 'شناسه کالا/تنوع',
      orderLabel: 'شماره سفارش',
      vendorLabel: 'شناسه فروشنده',
      note: '',
    }
  );
}

function compactLines(lines: Array<string | false | null | undefined>): string[] {
  return lines
    .map((line) => (typeof line === 'string' ? line.trim() : ''))
    .filter((line) => line.length > 0);
}

function row(title: string, value: unknown, fallback = 'نامشخص'): string {
  const rendered = renderValue(value);
  return `${title}: ${rendered || fallback}`;
}

function section(title: string, lines: Array<string | false | null | undefined>): string {
  const body = compactLines(lines);
  return [`---- ${title} ----`, ...body].join('\n');
}

function renderValue(value: unknown): string {
  if (value === null || typeof value === 'undefined') return '';
  if (Array.isArray(value)) return value.map(renderValue).filter(Boolean).join('، ');
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const preferred = record.label ?? record.title ?? record.name ?? record.value;
    if (preferred !== value && typeof preferred !== 'undefined') return renderValue(preferred);
    return Object.entries(record)
      .map(([key, raw]) => {
        const rendered = renderValue(raw);
        return rendered ? `${key}: ${rendered}` : '';
      })
      .filter(Boolean)
      .join('، ');
  }
  return String(value).trim();
}

function invoiceItems(invoice: InvoiceDocument): string {
  return invoice.lines
    .map((line, index) => {
      const qty = line.requestedQty ?? line.qty ?? 0;
      const unit = line.requestedUnit || line.unitOfMeasure || 'عدد';
      return compactLines([
        `${index + 1}. ${line.title}`,
        line.variantSummary ? `واریانت: ${line.variantSummary}` : '',
        line.sku ? `SKU: ${line.sku}` : '',
        `تعداد: ${qty} ${unit}`,
        row('قیمت واحد', money(line.unitPriceEffective)),
        row('مبلغ ردیف', money(line.lineTotal)),
        line.weightGrams ? `وزن: ${line.weightGrams} گرم` : '',
        attributesText(line.attributesSnapshot),
      ]).join('\n');
    })
    .join('\n\n');
}

function attributesText(value: unknown): string {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return '';
  const entries = Object.entries(value as Record<string, unknown>)
    .map(([key, raw]) => {
      const rendered = renderValue(raw);
      return rendered.trim() ? `${key}: ${rendered}` : '';
    })
    .filter(Boolean);
  return entries.length ? [`مشخصات واریانت:`, ...entries].join('\n') : '';
}

function marketplaceItems(
  items: MarketplacePurchaseNotification['items'],
  variantLabel = 'شناسه کالا/تنوع',
): string {
  return items
    .map((item, index) => {
      const location = [item.state, item.city].filter(Boolean).join(' / ');
      return compactLines([
        `${index + 1}. ${item.title || item.serviceVariantId}`,
        `${variantLabel}: ${item.serviceVariantId}`,
        item.variantId ? `واریانت سایت: ${item.variantId}` : '',
        `تعداد: ${item.quantity}`,
        location ? `موقعیت آیتم: ${location}` : '',
        item.trackingCode ? `کد رهگیری ارسال: ${item.trackingCode}` : '',
        item.url ? `لینک کالا: ${item.url}` : '',
      ]).join('\n');
    })
    .join('\n\n');
}

function compactCaption(lines: string[]): string {
  return lines.filter(Boolean).join('\n').slice(0, 1000);
}

function bestPhotoUrl(value: string): string {
  const photo = clean(value);
  if (!photo) return photo;
  if (/\/api\/media\//.test(photo)) {
    try {
      const url = photo.startsWith('http')
        ? new URL(photo)
        : new URL(photo, 'https://local.invalid');
      url.searchParams.set('type', 'original');
      return photo.startsWith('http') ? url.toString() : `${url.pathname}${url.search}`;
    } catch {
      return photo.includes('?') ? `${photo}&type=original` : `${photo}?type=original`;
    }
  }
  if (/dkstatics-public\.digikala\.com|dkstatics\.digikala\.com/i.test(photo)) {
    try {
      const url = new URL(photo);
      for (const key of Array.from(url.searchParams.keys())) {
        if (/size|width|height|quality|x-oss-process|resize/i.test(key)) {
          url.searchParams.delete(key);
        }
      }
      return url.toString();
    } catch {
      return photo;
    }
  }
  return photo;
}

export function buildBaleInvoicePhotoMessages(invoice: InvoiceDocument): BalePhotoMessage[] {
  return invoice.lines
    .filter((line) => line.mediaId)
    .map((line, index) => ({
      photo: `/api/media/${line.mediaId}?type=original`,
      caption: compactCaption([
        `---- کالا ${index + 1} ----`,
        row('نام', line.title),
        line.variantSummary ? row('واریانت', line.variantSummary) : '',
        `SKU: ${line.sku}`,
        `تعداد: ${line.requestedQty ?? line.qty ?? 0} ${line.requestedUnit || line.unitOfMeasure || 'عدد'}`,
        `قیمت واحد: ${money(line.unitPriceEffective)}`,
        `مبلغ ردیف: ${money(line.lineTotal)}`,
        attributesText(line.attributesSnapshot),
      ]),
    }));
}

export function buildBaleMarketplacePhotoMessages(
  order: MarketplacePurchaseNotification,
): BalePhotoMessage[] {
  const meta = marketplaceMeta(order.serviceId);
  return order.items
    .filter((item) => item.src)
    .map((item, index) => ({
      photo: bestPhotoUrl(item.src as string),
      caption: compactCaption([
        `---- ${meta.title} | کالا ${index + 1} ----`,
        row('نام', item.title || item.serviceVariantId),
        `${meta.variantLabel}: ${item.serviceVariantId}`,
        item.variantId ? `واریانت سایت: ${item.variantId}` : '',
        `تعداد: ${item.quantity}`,
        item.trackingCode ? `کد رهگیری ارسال: ${item.trackingCode}` : '',
        item.url ? `لینک کالا: ${item.url}` : '',
      ]),
    }));
}

export function buildBaleSuccessfulPurchaseMessage(invoice: InvoiceDocument): string {
  const address = invoice.addressSnapshot;
  const customerName = [address?.fname, address?.lname].filter(Boolean).join(' ') || 'نامشخص';
  const deferred =
    Number(invoice.shippingDeferred ?? 0) > 0
      ? `\nپس‌کرایه/پرداخت در مقصد: ${money(invoice.shippingDeferred)}`
      : '';
  const offer = invoice.appliedOfferCode
    ? `کد تخفیف: ${invoice.appliedOfferCode} (${money(invoice.appliedOfferDiscount ?? 0)})`
    : '';
  const torob = invoice.torobClid ? `شناسه ترب: ${invoice.torobClid}` : '';
  const location = [address?.state, address?.city].filter(Boolean).join(' / ') || 'نامشخص';

  return [
    'خرید موفق ثبت شد',
    section('سفارش', [
      row('شماره سفارش', invoice.number),
      row('زمان', date(invoice.updatedAt ?? invoice.createdAt)),
      'وضعیت: پرداخت شده',
      row(
        'روش پرداخت',
        label(invoice.paymentMethod, {
          zarinpal: 'زرین‌پال',
          torobpay: 'ترب‌پی',
          azkivam: 'ازکی‌وام',
          digipay: 'دیجی‌پی',
          snapppay: 'اسنپ‌پی',
        }),
      ),
      torob,
    ]),
    section('مشتری', [
      row('نام', customerName),
      row('موبایل', address?.phone),
      row('استان/شهر', location),
      row('کد پستی', address?.postalCode),
      row('آدرس', address?.address),
    ]),
    section('اقلام سفارش', [invoiceItems(invoice) || 'بدون آیتم']),
    section('مالی و ارسال', [
      row('جمع کالاها', money(invoice.subtotal)),
      row('تخفیف کل', money(invoice.discountTotal)),
      `ارسال: ${money(invoice.shippingTotal)} (${invoice.transportName || 'نامشخص'})${deferred}`,
      row('مبلغ نهایی پرداخت‌شده', money(invoice.grandTotal)),
      offer,
    ]),
  ].join('\n\n');
}

export function buildBaleInvoiceReplyMarkup(invoice: InvoiceDocument): BaleReplyMarkup {
  const id = String(invoice._id);
  const adminUrl = absoluteAdminUrl(`/admin/orders/${id}`);
  const rows: BaleReplyMarkup['inline_keyboard'] = [];
  if (adminUrl) rows.push([{ text: 'مشاهده سفارش', url: adminUrl }]);
  rows.push([{ text: 'شروع پردازش', callback_data: `invoice_progress:${id}:in-progress` }]);
  return { inline_keyboard: rows };
}

export function buildBaleMarketplaceReplyMarkup(
  order: MarketplacePurchaseNotification,
): BaleReplyMarkup {
  const adminUrl = absoluteAdminUrl(
    `/admin/tracking?q=${encodeURIComponent(order.orderId.replace(/^(dgk|bsl|snp)-/, ''))}`,
  );
  return adminUrl
    ? { inline_keyboard: [[{ text: 'مشاهده رهگیری', url: adminUrl }]] }
    : { inline_keyboard: [] };
}

function absoluteAdminUrl(path: string): string | undefined {
  const base = (process.env.APP_BASE_URL || process.env.NEXT_PUBLIC_SITE_URL || '').trim();
  if (!base) return undefined;
  return new URL(path, base.endsWith('/') ? base : `${base}/`).toString();
}

export function buildBaleMarketplacePurchaseMessage(
  order: MarketplacePurchaseNotification,
): string {
  const meta = marketplaceMeta(order.serviceId);
  const address = [
    order.customerState,
    order.customerCity,
    order.customerAddress,
    order.customerHouseNumber ? `پلاک ${order.customerHouseNumber}` : '',
    order.customerHouseUnit ? `واحد ${order.customerHouseUnit}` : '',
  ].filter(Boolean);
  // Basalam order amounts arrive in ریال (one digit more than تومان). The bot
  // shows تومان, so convert ÷10 for Basalam only. (Bot-display fix only — does
  // not change how amounts are stored.)
  const isBasalaamOrder = clean(order.serviceId) === 'basalaam';
  const toDisplayMoney = (value: unknown) => {
    const n = Number(value ?? 0);
    if (!Number.isFinite(n)) return 0;
    return isBasalaamOrder ? Math.round(n / 10) : n;
  };
  const discount = toDisplayMoney(order.discount);
  const shipping = [order.shippingServiceName, order.shippingServiceId].filter(Boolean).join(' / ');

  return [
    meta.headline,
    section('سفارش', [
      row('پلتفرم', meta.title),
      row(meta.orderLabel, order.orderId),
      order.vendorId ? row(meta.vendorLabel, order.vendorId) : '',
      order.orderStatus ? row('وضعیت سفارش در پلتفرم', order.orderStatus) : '',
      order.progressState ? row('مرحله/وضعیت پردازش', order.progressState) : '',
      row('زمان', date(order.createdAt)),
      meta.note,
    ]),
    section('مشتری', [
      row('نام', order.customerName),
      row('موبایل', order.customerPhone),
      row('کد پستی', order.customerPostalCode),
      row('آدرس', address.join('، ')),
    ]),
    section('اقلام سفارش', [marketplaceItems(order.items, meta.variantLabel) || 'بدون آیتم']),
    section('مالی و ارسال', [
      row('مبلغ سفارش', money(toDisplayMoney(order.amount))),
      discount > 0 ? row('تخفیف', money(discount)) : '',
      shipping ? row('روش ارسال', shipping) : '',
    ]),
  ].join('\n\n');
}

export function buildBaleInvoiceProgressMessage(
  invoice: InvoiceDocument,
  progressLabel: string,
): string {
  const customerName =
    [invoice.addressSnapshot?.fname, invoice.addressSnapshot?.lname].filter(Boolean).join(' ') ||
    'نامشخص';
  return [
    'مرحله سفارش تغییر کرد',
    '',
    `شماره سفارش: ${invoice.number}`,
    `مرحله جدید: ${progressLabel}`,
    `مشتری: ${customerName}`,
    `موبایل: ${invoice.addressSnapshot?.phone || 'نامشخص'}`,
  ].join('\n');
}

export function buildBaleInvoiceStatusMessage(
  invoice: InvoiceDocument,
  statusLabel: string,
): string {
  const customerName =
    [invoice.addressSnapshot?.fname, invoice.addressSnapshot?.lname].filter(Boolean).join(' ') ||
    'نامشخص';
  return [
    'وضعیت سفارش تغییر کرد',
    '',
    `شماره سفارش: ${invoice.number}`,
    `وضعیت جدید: ${statusLabel}`,
    `مبلغ: ${money(invoice.grandTotal)}`,
    `مشتری: ${customerName}`,
  ].join('\n');
}

export function buildBaleLowStockMessage(
  orderNumber: string,
  items: Array<{ title: string; sku?: string; quantity: number; threshold: number }>,
): string {
  return [
    'هشدار کمبود موجودی بعد از خرید',
    '',
    `شماره سفارش: ${orderNumber}`,
    '',
    ...items.map((item, index) =>
      [
        `${index + 1}. ${item.title}`,
        item.sku ? `SKU: ${item.sku}` : '',
        `موجودی فعلی: ${item.quantity}`,
        `آستانه هشدار: ${item.threshold}`,
      ]
        .filter(Boolean)
        .join('\n'),
    ),
  ].join('\n');
}

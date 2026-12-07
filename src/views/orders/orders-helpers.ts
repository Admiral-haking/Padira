import { axiosRequest } from '@/utils/axios-request';
import Inventory2RoundedIcon from '@mui/icons-material/Inventory2Rounded';
import LocalShippingRoundedIcon from '@mui/icons-material/LocalShippingRounded';
import TaskAltRoundedIcon from '@mui/icons-material/TaskAltRounded';
import type { CartLine } from '@/components/cart/CartProvider';
import { roundInventoryQuantity } from '@/lib/inventory-state';

import type { Invoice, InvoiceLine, InvoiceStatus, SiteInfo } from './orders-types';

export const tomanFormatter = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 0 });
export const dateTimeFormatter = new Intl.DateTimeFormat('fa-IR', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export const statusMeta: Record<
  InvoiceStatus,
  {
    label: string;
    helper: string;
    palette: 'warning' | 'success' | 'error' | 'info';
    progress: number;
  }
> = {
  draft: {
    label: 'پیش‌نویس',
    helper: 'این سفارش هنوز نهایی نشده است.',
    palette: 'info',
    progress: 15,
  },
  pending: {
    label: 'در انتظار پرداخت',
    helper: 'لطفاً پرداخت را تکمیل کنید تا سفارش نهایی شود.',
    palette: 'warning',
    progress: 40,
  },
  paid: {
    label: 'پرداخت شده',
    helper: 'سفارش شما در صف آماده‌سازی و ارسال قرار دارد.',
    palette: 'success',
    progress: 25,
  },
  canceled: {
    label: 'لغو شده',
    helper: 'این سفارش لغو شده است.',
    palette: 'error',
    progress: 100,
  },
  refunded: {
    label: 'مرجوع شده',
    helper: 'وجه سفارش به شما بازگردانده می‌شود.',
    palette: 'info',
    progress: 100,
  },
};

export const progressSteps = [
  {
    key: 'in-progress',
    label: 'آماده‌سازی',
    helper: 'سفارش در حال آماده‌سازی و بسته‌بندی است.',
    icon: Inventory2RoundedIcon,
  },
  {
    key: 'packaged-posted',
    label: 'تحویل به پست',
    helper: 'مرسوله تحویل پست شده و قابل پیگیری است.',
    icon: LocalShippingRoundedIcon,
  },
  {
    key: 'order-finished',
    label: 'تحویل شده',
    helper: 'سفارش با موفقیت تکمیل شده است.',
    icon: TaskAltRoundedIcon,
  },
] as const;

export function getProgressIndex(current?: string | null) {
  if (!current) {
    return -1;
  }
  const index = progressSteps.findIndex((step) => step.key === current);
  return index >= 0 ? index : -1;
}

export function getProgressFallback(order: Invoice) {
  if (order.status === 'pending' || order.status === 'draft') {
    return {
      label: 'در انتظار تکمیل پرداخت',
      helper: 'بعد از پرداخت، سفارش وارد جریان آماده‌سازی می‌شود.',
    };
  }
  if (order.status === 'paid') {
    return {
      label: 'ثبت شده و منتظر بررسی',
      helper: 'پرداخت انجام شده و مرحله آماده‌سازی به‌زودی آغاز می‌شود.',
    };
  }
  return {
    label: statusMeta[order.status]?.label ?? 'وضعیت سفارش',
    helper: statusMeta[order.status]?.helper ?? 'وضعیت سفارش در حال بررسی است.',
  };
}

export function buildDekapostTrackingUrl(trackingCode?: string) {
  const code = trackingCode?.trim();
  if (!code) {
    return null;
  }
  return `https://tracking.dekapost.ir/?pc=${encodeURIComponent(code)}`;
}

export function stringifyId(value: unknown) {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (
    typeof value === 'object' &&
    '$oid' in value &&
    typeof (value as { $oid?: string }).$oid === 'string'
  ) {
    return (value as { $oid: string }).$oid;
  }
  return String(value);
}

export function getLineImageSrc(line: InvoiceLine) {
  const mediaId = stringifyId(line.mediaId);
  return mediaId ? `/api/media/${mediaId}` : '/placeholder.jpg';
}

const paymentMethodLabels: Record<string, string> = {
  zarinpal: 'زرین‌پال',
  torob: 'ترب‌پی',
  torobpay: 'ترب‌پی',
  azkivam: 'ازکی‌وام',
  digipay: 'دیجی‌پی',
  snapppay: 'اسنپ‌پی',
  bajetpay: 'باجت‌پی',
};

export function getPaymentGatewayLabel(method?: string | null) {
  const normalized = method?.trim().toLowerCase();
  if (!normalized) return 'نامشخص';
  return paymentMethodLabels[normalized] ?? method ?? 'نامشخص';
}

export function getShippingPaymentLabel(method?: string) {
  return method === 'on_delivery' ? 'پرداخت هزینه ارسال هنگام تحویل' : 'پرداخت آنلاین هزینه ارسال';
}

export function getOrderSettlementLabel(order: Invoice) {
  if (order.shippingPaymentMethod === 'on_delivery') {
    return order.status === 'paid'
      ? 'سفارش ثبت شده و هزینه ارسال هنگام تحویل دریافت می‌شود.'
      : 'برای نهایی‌شدن سفارش، پرداخت آنلاین را تکمیل کنید.';
  }
  return order.status === 'paid'
    ? 'پرداخت با موفقیت نهایی شده است.'
    : 'پرداخت این سفارش هنوز کامل نشده است.';
}

export function getOrderAmountLabel(order: Invoice) {
  if (order.shippingPaymentMethod === 'on_delivery') {
    return {
      totalLabel: 'مبلغ کالا',
      payableLabel: 'هزینه ارسال در تحویل',
      payableAmount: order.shippingPrice ?? order.shippingTotal ?? 0,
    };
  }

  return {
    totalLabel: 'مبلغ پرداختی',
    payableLabel: 'قابل پرداخت',
    payableAmount: order.grandTotal ?? 0,
  };
}

export function formatPrice(value: number | undefined | null): string {
  const normalized = Math.max(0, Math.round(value ?? 0));
  return `${tomanFormatter.format(normalized)} تومان`;
}

export function formatDateTime(value?: string): string {
  if (!value) {
    return 'زمان نامشخص';
  }
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) {
    return 'زمان نامشخص';
  }
  return dateTimeFormatter.format(date);
}

export function convertQuantity(
  value: number,
  fromUnit?: InvoiceLine['unitOfMeasure'],
  toUnit?: InvoiceLine['unitOfMeasure'],
) {
  if (!Number.isFinite(value) || value <= 0) {
    return 0;
  }

  if (!fromUnit || !toUnit || fromUnit === toUnit) {
    return value;
  }

  const isWeightUnit = (unit: InvoiceLine['unitOfMeasure'] | undefined) =>
    unit === 'g' || unit === 'kg';
  const isVolumeUnit = (unit: InvoiceLine['unitOfMeasure'] | undefined) =>
    unit === 'ml' || unit === 'l';

  if (isWeightUnit(fromUnit) && isWeightUnit(toUnit)) {
    if (fromUnit === 'kg' && toUnit === 'g') {
      return value * 1000;
    }
    if (fromUnit === 'g' && toUnit === 'kg') {
      return value / 1000;
    }
  }

  if (isVolumeUnit(fromUnit) && isVolumeUnit(toUnit)) {
    if (fromUnit === 'l' && toUnit === 'ml') {
      return value * 1000;
    }
    if (fromUnit === 'ml' && toUnit === 'l') {
      return value / 1000;
    }
  }

  return value;
}

export function computeLineBaseUnits(line: InvoiceLine): number {
  if (line.priceModel === 'fixed') {
    return Math.max(0, line.qty ?? 0);
  }

  if (!line.requestedQty) {
    return 0;
  }

  const fromUnit = line.requestedUnit ?? line.unitOfMeasure;
  return convertQuantity(line.requestedQty, fromUnit as any, line.unitOfMeasure);
}

export function computeLineOfferSavings(line: InvoiceLine): number {
  const baseUnits = computeLineBaseUnits(line);
  if (!baseUnits || !Number.isFinite(baseUnits)) {
    return 0;
  }

  const unitPriceBase = line.unitPriceBase ?? line.unitPriceEffective;
  if (!Number.isFinite(unitPriceBase)) {
    return 0;
  }

  const baseTotal = Math.round(unitPriceBase * baseUnits);
  const effectiveTotal = line.lineTotal;
  const savings = baseTotal - effectiveTotal;
  return savings > 0 ? savings : 0;
}

export const fetcher = async (url: string): Promise<Invoice[]> => {
  const response = await axiosRequest(url, { credentials: 'include' });
  if (!response.ok) {
    const message = (await response.text().catch(() => '')) || response.statusText;
    throw new Error(message || 'Failed to load orders');
  }
  const json = (await response.json()) as { data?: Invoice[] };
  return (json.data ?? []).map((invoice) => ({
    ...invoice,
    _id:
      typeof invoice._id === 'string'
        ? invoice._id
        : ((invoice._id as unknown as { $oid?: string })?.$oid ?? ''),
    createdAt: invoice.createdAt ?? (invoice as { createdAt?: string }).createdAt,
    updatedAt: invoice.updatedAt ?? (invoice as { updatedAt?: string }).updatedAt,
    reviewExpiresAt:
      typeof invoice.reviewExpiresAt === 'string'
        ? invoice.reviewExpiresAt
        : (invoice as { reviewExpiresAt?: { $date?: string } })?.reviewExpiresAt?.$date,
  }));
};

export const siteInfoFetcher = async (url: string): Promise<SiteInfo> => {
  const res = await axiosRequest(url);
  if (!res.ok) return {};
  const json = await res.json();
  return json.data ?? {};
};

export function buildAddressText(addr: Invoice['addressSnapshot']): string {
  if (!addr) return '';
  const parts: string[] = [];
  const name = [addr.fname, addr.lname].filter(Boolean).join(' ');
  if (name) parts.push(name);
  if (addr.phone) parts.push(`تلفن: ${addr.phone}`);
  const location = [addr.state, addr.city, addr.address].filter(Boolean).join('، ');
  if (location) parts.push(location);
  if (addr.postalCode) parts.push(`کد پستی: ${addr.postalCode}`);
  return parts.join('\n');
}

export function cleanVariantSummary(summary: string): string {
  return summary
    .replace(/ \/ weightGrams:\s*[0-9]+(\.[0-9]+)?/g, '')
    .replace(/^weightGrams:\s*[0-9]+(\.[0-9]+)?\s*(\/\s*)?/, '')
    .trim()
    .replace(/\s*\/\s*$/, '');
}

export function mapInvoiceLineToCartLine(line: InvoiceLine): CartLine | null {
  const productId = stringifyId(line.productId);
  const variantId = stringifyId(line.variantId);
  if (!productId || !variantId) {
    return null;
  }

  const fixedQty = line.priceModel === 'fixed' ? Math.max(0, Math.round(line.qty ?? 0)) : undefined;
  const perUnitQtyRaw = line.priceModel === 'per_unit' ? Number(line.requestedQty ?? 0) : undefined;

  if (line.priceModel === 'fixed' && (!fixedQty || fixedQty <= 0)) {
    return null;
  }
  if (
    line.priceModel === 'per_unit' &&
    (!Number.isFinite(perUnitQtyRaw) || (perUnitQtyRaw ?? 0) <= 0)
  ) {
    return null;
  }
  const perUnitQty = line.priceModel === 'per_unit' ? (perUnitQtyRaw ?? 0) : undefined;

  const requestedUnit =
    line.requestedUnit === 'unit' ||
    line.requestedUnit === 'pair' ||
    line.requestedUnit === 'kg' ||
    line.requestedUnit === 'g' ||
    line.requestedUnit === 'lb' ||
    line.requestedUnit === 'oz' ||
    line.requestedUnit === 'l' ||
    line.requestedUnit === 'ml'
      ? line.requestedUnit
      : undefined;

  return {
    productId,
    productSlug: line.productSlug ?? '',
    title: line.title,
    variantId,
    sku: variantId,
    priceModel: line.priceModel,
    unitOfMeasure: line.unitOfMeasure,
    qty: fixedQty,
    requestedQty: line.priceModel === 'per_unit' ? roundInventoryQuantity(perUnitQty) : undefined,
    requestedUnit,
    unitPriceBase: line.unitPriceBase ?? line.unitPriceEffective ?? 0,
    variantOfferAmount: line.variantOfferAmount,
    mediaThumbId: stringifyId(line.mediaId) || undefined,
    attributesSummary: line.variantSummary ? cleanVariantSummary(line.variantSummary) : undefined,
  };
}

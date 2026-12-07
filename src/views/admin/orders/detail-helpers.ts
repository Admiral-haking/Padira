import { axiosRequest } from '@/utils/axios-request';
import { type InvoiceLineView } from './components/InvoiceLinesTable';
import { type InvoiceProgressView } from './components/ProgressUpdateForm';
import { INVOICE_STATUSES, type InvoiceStatus } from './constants';

export const dateFormatter = new Intl.DateTimeFormat('fa-IR', {
  dateStyle: 'full',
  timeStyle: 'short',
});

export const receiptDateFormatter = new Intl.DateTimeFormat('fa-IR', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export interface InvoiceView {
  id: string;
  number: string;
  status: InvoiceStatus;
  createdAt: string;
  updatedAt: string;
  subtotal: number;
  discountTotal: number;
  shippingTotal: number;
  grandTotal: number;
  transportName: string;
  shippingBreakdown: Record<string, any> | null;
  addressSnapshot: Record<string, any> | null;
  appliedOfferCode?: string;
  offerType?: string;
  shippingPaymentMethod: string;
  shippingDeferred: number;
  shippingPrice: number;
  lines: InvoiceLineView[];
  progress?: InvoiceProgressView | null;
  paymentMethod?: string;
  paymentMethodData?: Record<string, any> | null;
  tapinShipment?: {
    id: string;
    orderId: number;
    barcode?: string;
    status: number;
    totalPrice?: number;
    sendPrice?: number;
    registeredAt: string;
    syncedAt?: string;
    provinceCode?: number;
    cityCode?: number;
    boxId?: number;
    packetType?: number;
    packageWeight?: number;
    orderType?: number;
    contentType?: number;
    hasInsurance?: boolean;
    shopId?: string;
    payType?: number;
    employeeCode?: number;
    prePaidPrice?: number;
    packagingPrice?: number;
    presenterCode?: number;
    kioskId?: number;
    duration?: number;
    parcelTurning?: boolean;
    itemWeights?: Array<{ variantId: string; weightGrams: number }>;
  } | null;
}

export type InvoiceResponse = {
  data?: Record<string, any> | null;
};

export type FetchError = Error & { status?: number };

/**
 * Some old marketplace/checkout records contain a missing or malformed date.
 * `Date#toISOString()` throws for those values and used to turn an otherwise
 * viewable order into the generic Next.js Server Components error screen.
 * Keep the existing "now" fallback for missing values, but make malformed
 * legacy values safe as well.
 */
function safeIsoDate(value: unknown): string {
  const date = value ? new Date(value as string | number | Date) : new Date();
  return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
}

function safeOptionalIsoDate(value: unknown): string | undefined {
  if (!value) return undefined;
  const date = new Date(value as string | number | Date);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

export function serializeInvoice(invoice: any): InvoiceView {
  const lines: InvoiceLineView[] = Array.isArray(invoice?.lines)
    ? invoice.lines.map((line: any, index: number) => ({
        id: `${invoice?._id}-${line?.sku}-${index}`,
        productId:
          typeof line?.productId === 'string'
            ? line.productId
            : (line?.productId?.toString?.() ?? ''),
        productSlug: typeof line?.productSlug === 'string' ? line.productSlug : undefined,
        variantId:
          typeof line?.variantId === 'string'
            ? line.variantId
            : (line?.variantId?.toString?.() ?? undefined),
        title: line?.title ?? '',
        sku: line?.sku ?? '',
        variantSummary: normalizeVariantSummary(line?.variantSummary, line?.attributesSnapshot),
        quantity: line?.qty ?? undefined,
        requestedQty: line?.requestedQty ?? undefined,
        requestedUnit: line?.requestedUnit ?? undefined,
        unitOfMeasure: line?.unitOfMeasure ?? undefined,
        unitPriceBase: line?.unitPriceBase ?? 0,
        unitPriceEffective: line?.unitPriceEffective ?? line?.unitPriceBase ?? 0,
        lineTotal: line?.lineTotal ?? 0,
        offerAmount: line?.variantOfferAmount ?? undefined,
        priceModel: line?.priceModel,
        mediaId:
          typeof line?.mediaId === 'string'
            ? line.mediaId
            : (line?.mediaId?.toString?.() ?? undefined),
        weightGrams: typeof line?.weightGrams === 'number' ? line.weightGrams : undefined,
      }))
    : [];

  const progress: InvoiceProgressView | null = invoice?.progress
    ? {
        current: invoice.progress.current ?? undefined,
        inProgressAt: safeOptionalIsoDate(invoice.progress.inProgressAt),
        packagedPostedAt: safeOptionalIsoDate(invoice.progress.packagedPostedAt),
        orderFinishedAt: safeOptionalIsoDate(invoice.progress.orderFinishedAt),
        packagedPostedTrackingNumber: invoice.progress.packagedPostedTrackingNumber ?? undefined,
      }
    : null;

  return {
    id: invoice?._id?.toString?.() ?? '',
    number: invoice?.number ?? '',
    status: invoice?.status as InvoiceStatus,
    createdAt: safeIsoDate(invoice?.createdAt),
    updatedAt: safeIsoDate(invoice?.updatedAt),
    subtotal: invoice?.subtotal ?? 0,
    discountTotal: invoice?.discountTotal ?? 0,
    shippingTotal: invoice?.shippingTotal ?? 0,
    grandTotal: invoice?.grandTotal ?? 0,
    transportName: invoice?.transportName ?? '—',
    shippingBreakdown: invoice?.shippingBreakdown ?? null,
    addressSnapshot: invoice?.addressSnapshot ?? null,
    appliedOfferCode: invoice?.appliedOfferCode ?? undefined,
    offerType: invoice?.appliedOfferType ?? undefined,
    shippingPaymentMethod: invoice?.shippingPaymentMethod ?? 'online',
    shippingDeferred: invoice?.shippingDeferred ?? 0,
    shippingPrice: invoice?.shippingPrice ?? invoice?.shippingTotal ?? 0,
    lines,
    progress,
    paymentMethod: invoice?.paymentMethod ?? undefined,
    paymentMethodData: invoice?.paymentMethodData ?? null,
    tapinShipment: invoice?.tapinShipment
      ? {
          ...invoice.tapinShipment,
          registeredAt: safeIsoDate(invoice.tapinShipment.registeredAt),
          syncedAt: invoice.tapinShipment.syncedAt
            ? safeIsoDate(invoice.tapinShipment.syncedAt)
            : undefined,
        }
      : null,
  };
}

export function statusProgress(current: InvoiceStatus) {
  const index = INVOICE_STATUSES.indexOf(current);
  if (index === -1) return new Set<InvoiceStatus>();
  return new Set(INVOICE_STATUSES.slice(0, index + 1));
}

export function formatAttributeValue(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }
  if (typeof value === 'string') {
    return value;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value.toString() : '';
  }
  if (typeof value === 'boolean') {
    return value ? 'بله' : 'خیر';
  }
  if (Array.isArray(value)) {
    return value
      .map((item) => formatAttributeValue(item))
      .map((item) => item.trim())
      .filter((item) => item.length > 0)
      .join('، ');
  }
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    if (typeof record.name === 'string' && record.name.trim().length > 0) {
      return record.name;
    }
    if (typeof record.label === 'string' && record.label.trim().length > 0) {
      return record.label;
    }
    if (typeof record.title === 'string' && record.title.trim().length > 0) {
      return record.title;
    }
    if (typeof record.key === 'string' && record.key.trim().length > 0) {
      return record.key;
    }
    if (typeof record.value === 'string' && record.value.trim().length > 0) {
      return record.value;
    }
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}

export function normalizeVariantSummary(
  summary: string | undefined | null,
  attributesSnapshot: Record<string, unknown> | undefined,
): string | undefined {
  const cleanSummary = summary?.includes('[object Object]') ? undefined : (summary ?? undefined);
  if (cleanSummary) {
    return cleanSummary;
  }
  if (!attributesSnapshot || typeof attributesSnapshot !== 'object') {
    return undefined;
  }
  const entries = Object.entries(attributesSnapshot)
    .map(([key, value]) => {
      const formatted = formatAttributeValue(value);
      if (!formatted) {
        return undefined;
      }
      return `${key}: ${formatted}`;
    })
    .filter((item): item is string => typeof item === 'string' && item.length > 0);
  if (entries.length === 0) {
    return undefined;
  }
  return entries.join(' / ');
}

export const fetchInvoice = async (url: string): Promise<InvoiceResponse> => {
  const response = await axiosRequest(url, { credentials: 'include' });
  if (!response.ok) {
    const message = (await response.text().catch(() => '')) || response.statusText;
    const error = new Error(message || 'خطا در دریافت سفارش') as FetchError;
    error.status = response.status;
    throw error;
  }
  return response.json();
};

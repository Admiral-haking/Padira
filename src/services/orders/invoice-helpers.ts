import { Types } from 'mongoose';
import { type InvoiceDocument } from '@/models/orders/Invoice';
import type { OfferDocument } from '@/models/orders/Offer';
import type {
  InvoiceLineInput,
  OfferSnapshot,
  ProductLean,
  VariantLean,
} from '@/services/orders/invoiceTypes';
import { isOfferActive, resolveSitePrice } from '@/services/catalog/sitePricing';
import { currentSiteKey } from '@/services/settings/siteScope';

export function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

export function toObjectId(id: string): Types.ObjectId {
  return new Types.ObjectId(id);
}

export function sanitizeTrackingCode(value?: string | null): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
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
    const formatted = value
      .map((item) => formatAttributeValue(item))
      .map((item) => item.trim())
      .filter((item) => item.length > 0);
    return formatted.join('، ');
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

export function variantSummary(
  variant: VariantLean,
  attributeLabels?: Map<string, string>,
): string | undefined {
  const attributes = variant.attributeValues ?? [];
  if (attributes.length === 0) {
    return undefined;
  }
  const pieces = attributes
    // Skip internal-only attributes (e.g. weightGrams) so they never leak into
    // customer-facing summaries or shipping copy text.
    .filter((attr) => !/weightgrams/i.test(attr.key))
    .map((attr) => {
      const formatted = formatAttributeValue(attr.value);
      if (!formatted) {
        return undefined;
      }
      const label = attributeLabels?.get(attr.key) ?? attr.key;
      return `${label}: ${formatted}`;
    })
    .filter((item): item is string => typeof item === 'string' && item.length > 0);
  if (pieces.length === 0) {
    return undefined;
  }
  return pieces.join(' / ');
}

export function attributesSnapshot(variant: VariantLean): Record<string, string> | undefined {
  const attributes = variant.attributeValues ?? [];
  if (attributes.length === 0) {
    return undefined;
  }
  return attributes.reduce<Record<string, string>>((acc, attr) => {
    const formatted = formatAttributeValue(attr.value);
    if (formatted) {
      acc[attr.key] = formatted;
    }
    return acc;
  }, {});
}

export function convertQuantity(
  value: number,
  fromUnit: string | undefined,
  toUnit: string | undefined,
): number {
  if (!fromUnit || !toUnit || fromUnit === toUnit) {
    return value;
  }

  const weightUnits = new Set(['g', 'kg']);
  const volumeUnits = new Set(['ml', 'l']);

  if (weightUnits.has(fromUnit) && weightUnits.has(toUnit)) {
    if (fromUnit === 'kg' && toUnit === 'g') {
      return value * 1000;
    }
    if (fromUnit === 'g' && toUnit === 'kg') {
      return value / 1000;
    }
  }

  if (volumeUnits.has(fromUnit) && volumeUnits.has(toUnit)) {
    if (fromUnit === 'l' && toUnit === 'ml') {
      return value * 1000;
    }
    if (fromUnit === 'ml' && toUnit === 'l') {
      return value / 1000;
    }
  }

  throw new Error(`Unsupported unit conversion from ${fromUnit} to ${toUnit}`);
}

export function convertQuantitySafely(
  value: number,
  fromUnit: string | undefined,
  toUnit: string | undefined,
): number {
  if (!fromUnit || !toUnit || fromUnit === toUnit) {
    return value;
  }
  return convertQuantity(value, fromUnit, toUnit);
}

export function normalizeNumeric(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string' && value.trim().length > 0) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return undefined;
}

export function buildInvoiceSmsData(invoice: InvoiceDocument): Record<string, unknown> {
  const nameParts = [invoice.addressSnapshot?.fname, invoice.addressSnapshot?.lname]
    .filter((part) => typeof part === 'string' && part.trim().length > 0)
    .map((part) => part!.trim());

  return {
    name: nameParts.join(' ') || undefined,
    fname: invoice.addressSnapshot?.fname,
    lname: invoice.addressSnapshot?.lname,
    order: invoice.number,
    invoice: invoice.number,
    total: invoice.grandTotal,
    subtotal: invoice.subtotal,
    discount: invoice.discountTotal,
    shipping: invoice.shippingTotal,
    transport: invoice.transportName,
    trackingCode: invoice.progress?.packagedPostedTrackingNumber,
  } satisfies Record<string, unknown>;
}

export const DEFAULT_WEIGHT_GRAMS = 200;

export function extractWeightPerUnit(product: ProductLean, variant: VariantLean): number {
  const variantAttributes = variant.attributeValues ?? [];
  const productAttributes = product.attributeValues ?? [];

  const fromVariant = variantAttributes.find((attr) => attr.key === 'weightGrams')?.value;
  const fromVariantAlt = variantAttributes.find((attr) => attr.key === 'weight')?.value;
  const fromProduct = productAttributes.find((attr) => attr.key === 'weightGrams')?.value;
  const fromAttrs =
    product.attrs instanceof Map
      ? product.attrs.get('weightGrams')
      : typeof product.attrs === 'object' && product.attrs !== null
        ? (product.attrs as Record<string, unknown>).weightGrams
        : undefined;

  const sources = [fromVariant, fromVariantAlt, fromProduct, fromAttrs];

  for (const source of sources) {
    const numeric = normalizeNumeric(source);
    if (numeric !== undefined) {
      const rounded = Math.round(numeric);
      if (rounded > 0) {
        return rounded;
      }
    }
  }

  return DEFAULT_WEIGHT_GRAMS;
}

export function resolvePrimaryMediaId(variant: VariantLean): Types.ObjectId | undefined {
  const mediaIds = Array.isArray(variant.mediaIds) ? variant.mediaIds : [];
  if (mediaIds.length === 0) {
    return undefined;
  }
  const primary = mediaIds[0];
  if (primary instanceof Types.ObjectId) {
    return primary;
  }
  if (typeof primary === 'string' && Types.ObjectId.isValid(primary)) {
    return new Types.ObjectId(primary);
  }
  return undefined;
}

/**
 * What this variant costs on the storefront placing the order.
 *
 * Resolves the per-site price (see `sitePricing.ts`) — پادیرا and پادیرا price
 * the shared catalog independently, and this is the number the customer is actually
 * charged, so it must agree with what the storefront displayed.
 */
export function computeVariantPricing(
  variant: VariantLean,
  now: Date,
  siteKey: string = currentSiteKey(),
): {
  unitPriceBase: number;
  variantOfferAmount?: number;
  unitPriceEffective: number;
  unitCostSnapshot?: number;
} {
  const { amount: base, offer, costPrice } = resolveSitePrice(variant, siteKey);
  const discount = isOfferActive(offer, now) ? (offer?.amount ?? 0) : 0;
  const effective = Math.max(0, base - discount);
  return {
    unitPriceBase: base,
    variantOfferAmount: discount ? discount : undefined,
    unitPriceEffective: effective,
    unitCostSnapshot: costPrice,
  };
}

export function toStringId(value: unknown): string | undefined {
  if (!value) return undefined;
  if (typeof value === 'string') return value;
  if (value instanceof Types.ObjectId) return value.toString();
  return undefined;
}

export function ensureQuantityForModel(line: InvoiceLineInput, variant: VariantLean) {
  if (variant.price.model === 'fixed') {
    assert(line.qty !== undefined && line.qty > 0, 'Quantity required for fixed price variant');
  } else {
    assert(
      line.requestedQty !== undefined && line.requestedQty > 0,
      'requestedQty required for per-unit variants',
    );
  }
}

export function buildOfferSnapshot(offer?: OfferDocument | null): OfferSnapshot | undefined {
  if (!offer) {
    return undefined;
  }

  const snapshot: OfferSnapshot = {
    _id: offer._id,
    code: offer.code,
    type: offer.type,
    amount: offer.amount,
    startsAt: offer.startsAt,
    endsAt: offer.endsAt,
    usageLimitTotal: offer.usageLimitTotal,
    usageLimitPerUser: offer.usageLimitPerUser,
    minOrderSubtotal: offer.minOrderSubtotal,
  };

  return snapshot;
}

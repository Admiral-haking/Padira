import { roundInventoryQuantity } from '@/lib/inventory-state';

export type Unit = 'unit' | 'pair' | 'kg' | 'g' | 'lb' | 'oz' | 'l' | 'ml';

export type CartLine = {
  productId: string;
  productSlug: string;
  title: string;
  variantId: string;
  sku: string;
  priceModel: 'fixed' | 'per_unit';
  unitOfMeasure?: Unit;
  qty?: number;
  requestedQty?: number;
  requestedUnit?: Unit;
  unitPriceBase: number;
  variantOfferAmount?: number;
  mediaThumbId?: string;
  attributesSummary?: string;
  weightGramsPerUnit?: number;
  minimumOrderQuantity?: number;
  maximumOrderQuantity?: number;
};

export type CartAddress = {
  fname: string;
  lname: string;
  phone: string;
  state?: string;
  city?: string;
  address?: string;
  postalCode?: string;
};

export type ShippingPaymentMethod = 'online' | 'on_delivery';
export type CartAttribution = { campaign?: string; source?: string; medium?: string };

export type CartState = {
  lines: CartLine[];
  savedLines: CartLine[];
  offerCode?: string | null;
  transportId?: string | null;
  address?: CartAddress | null;
  shippingPaymentMethod: ShippingPaymentMethod;
  attribution?: CartAttribution;
};

const isPerUnit = (line: CartLine) => line.priceModel === 'per_unit';

const sanitizeConstraint = (value?: number): number | undefined => {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return undefined;
  return value;
};

const normalizeConstraints = (line: CartLine) => {
  const min = sanitizeConstraint(line.minimumOrderQuantity);
  const rawMax = sanitizeConstraint(line.maximumOrderQuantity);
  const max = rawMax !== undefined && min !== undefined && rawMax < min ? min : rawMax;
  return { min, max };
};

/** Preserve the existing storefront quantity contract for discrete and measured goods. */
export function applyQuantityConstraints(line: CartLine): CartLine {
  const { min, max } = normalizeConstraints(line);
  if (isPerUnit(line)) {
    let qty = line.requestedQty ?? 0;
    if (qty <= 0)
      return { ...line, requestedQty: qty, minimumOrderQuantity: min, maximumOrderQuantity: max };
    if (min !== undefined && qty < min) qty = min;
    if (max !== undefined && qty > max) qty = max;
    return {
      ...line,
      requestedQty: roundInventoryQuantity(qty),
      minimumOrderQuantity: min,
      maximumOrderQuantity: max,
    };
  }

  let qty = Math.max(1, Math.floor(line.qty ?? 1));
  if (min !== undefined && qty < min) qty = Math.max(qty, Math.ceil(min));
  if (max !== undefined && qty > max) qty = Math.min(qty, Math.floor(max));
  return { ...line, qty: qty > 0 ? qty : 1, minimumOrderQuantity: min, maximumOrderQuantity: max };
}

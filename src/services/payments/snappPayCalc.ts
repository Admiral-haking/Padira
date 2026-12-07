type SnappPayInvoiceLine = {
  title: string;
  qty?: number | null;
  requestedQty?: number | null;
  lineTotal?: number | null;
  productId?: unknown;
  category?: string | null;
};

// SnappPay requires a Persian category per item; used when a line has no
// resolved product category.
const DEFAULT_CATEGORY_FA = 'عمومی';

type SnappPayInvoiceLike = {
  subtotal?: number;
  shippingTotal?: number;
  discountTotal?: number;
  grandTotal?: number;
  lines?: SnappPayInvoiceLine[];
};

export type SnappPayGatewayCartItem = {
  id: string | number;
  name: string;
  count: number;
  amount: number;
  category: string;
  commissionType: number;
};

export type SnappPayGatewayCart = {
  cartId: string | number;
  totalAmount: number;
  taxAmount: number;
  shippingAmount: number;
  isTaxIncluded: boolean;
  isShipmentIncluded: boolean;
  cartItems: SnappPayGatewayCartItem[];
};

function tomanToRial(amount: number) {
  return Math.max(0, Math.round(amount * 10));
}

/**
 * Per-unit product amounts (IRR). SnappPay validates each line `amount` against
 * the real cart price, so it must equal the genuine unit price (lineTotal/qty)
 * with no discount or rounding baked in. The order discount is carried in the
 * top-level `discountAmount`, and shipping/tax in the cart's own fields.
 */
function computeSnappPayProductItems(invoice: SnappPayInvoiceLike) {
  let productSumRial = 0;
  const items = (invoice.lines ?? []).map((line, index) => {
    const count = Math.max(1, Math.floor(line.qty ?? line.requestedQty ?? 1));
    const lineTotalRial = tomanToRial(line.lineTotal ?? 0);
    const amount = Math.max(0, Math.round(lineTotalRial / count));
    productSumRial += amount * count;
    return { index, count, amount };
  });
  return { items, productSumRial };
}

function computeSnappPayTotals(invoice: SnappPayInvoiceLike) {
  const { productSumRial } = computeSnappPayProductItems(invoice);
  const subtotalRial = tomanToRial(invoice.subtotal ?? 0);
  const shippingBaseRial = tomanToRial(invoice.shippingTotal ?? 0);
  const discountInputRial = tomanToRial(invoice.discountTotal ?? 0);
  const grandTotalRial = tomanToRial(invoice.grandTotal ?? 0);

  // Shipping and tax are reported as included in the cart totalAmount
  // (isShipmentIncluded / isTaxIncluded = true), so the cart total carries the
  // real product sum plus shipping. We have no separate tax line, so taxAmount
  // stays 0 and any tax is already part of product prices.
  const shippingAmountRial = shippingBaseRial;
  const taxAmountRial = 0;
  const totalAmountRial = productSumRial + shippingAmountRial + taxAmountRial;

  // amount (order total) = sum(totalAmount) - discountAmount - externalSource.
  // Resolve discount so the formula lands exactly on grandTotal when known.
  const discountAmountRial =
    grandTotalRial > 0
      ? Math.max(0, totalAmountRial - grandTotalRial)
      : Math.min(discountInputRial, totalAmountRial);
  const amountRial = Math.max(0, totalAmountRial - discountAmountRial);

  return {
    productSumRial,
    shippingAmountRial,
    taxAmountRial,
    totalAmountRial,
    discountAmountRial,
    amountRial,
  };
}

export function buildSnappPayAmounts(invoice: SnappPayInvoiceLike) {
  const t = computeSnappPayTotals(invoice);
  return {
    amountRial: t.amountRial,
    cartItemsTotalRial: t.productSumRial,
    taxAmountRial: t.taxAmountRial,
    shippingAmountRial: t.shippingAmountRial,
    totalAmountRial: t.totalAmountRial,
    discountAmountRial: t.discountAmountRial,
    externalSourceAmountRial: 0,
  };
}

export function buildSnappPayCartList(
  invoice: SnappPayInvoiceLike,
  categoryByProductId?: Map<string, string>,
): SnappPayGatewayCart[] {
  const { items: productItems } = computeSnappPayProductItems(invoice);
  const t = computeSnappPayTotals(invoice);

  const cartItems = (invoice.lines ?? []).map((line, index) => {
    const resolved = productItems[index];
    const resolvedCategory =
      categoryByProductId?.get(String(line.productId)) ??
      (typeof line.category === 'string' ? line.category : '');
    return {
      id: index + 1,
      name: line.title,
      count: resolved.count,
      amount: resolved.amount,
      category: (resolvedCategory && resolvedCategory.trim()) || DEFAULT_CATEGORY_FA,
      commissionType: 100,
    };
  });

  return [
    {
      cartId: 1,
      totalAmount: t.totalAmountRial,
      taxAmount: t.taxAmountRial,
      shippingAmount: t.shippingAmountRial,
      isTaxIncluded: true,
      isShipmentIncluded: true,
      cartItems,
    },
  ];
}

export function normalizeSnappPayMobileNumber(value: string | undefined): string {
  const normalized = (value ?? '').replace(/[^\d+]/g, '');
  if (normalized.startsWith('+98') && normalized.length === 13) {
    return normalized;
  }
  if (normalized.startsWith('98') && normalized.length === 12) {
    return `+${normalized}`;
  }
  if (normalized.startsWith('09') && normalized.length === 11) {
    return `+98${normalized.slice(1)}`;
  }
  return normalized;
}

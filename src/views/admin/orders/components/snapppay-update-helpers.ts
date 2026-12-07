import type { InvoiceLineView } from './InvoiceLinesTable';

export type SnappPayUpdatePayload = {
  discountAmountToman: number;
  externalSourceAmountToman: number;
  cartList: Array<{
    cartId: string | number;
    isShipmentIncluded: boolean;
    isTaxIncluded: boolean;
    shippingAmountToman: number;
    taxAmountToman: number;
    cartItems: Array<{
      id: string | number;
      name: string;
      count: number;
      amountToman: number;
      category: string;
      commissionType: number;
    }>;
  }>;
};

export type SnappPayUpdateSummary = {
  amountToman: number;
  cartsTotalToman: number;
  originalAmountToman: number;
};

export function toNonNegativeInt(value: unknown, fallback = 0): number {
  const parsed =
    typeof value === 'number'
      ? value
      : typeof value === 'string'
        ? Number(value.replace(/,/g, '').trim())
        : NaN;
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return Math.max(0, Math.floor(parsed));
}

export function toPositiveInt(value: unknown, fallback = 1): number {
  const parsed =
    typeof value === 'number'
      ? value
      : typeof value === 'string'
        ? Number(value.replace(/,/g, '').trim())
        : NaN;
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return Math.max(1, Math.floor(parsed));
}

export function buildInitialPayload(input: {
  lines: InvoiceLineView[];
  defaultCartId: string | number;
  defaultDiscountAmountToman: number;
  defaultExternalSourceAmountToman: number;
  defaultShippingAmountToman: number;
  defaultTaxAmountToman: number;
}): SnappPayUpdatePayload {
  const cartItems = input.lines.map((line, index) => {
    const count = toPositiveInt(line.quantity ?? line.requestedQty ?? 1, 1);
    // Derive the per-unit amount from lineTotal/count — the exact basis the token
    // uses (buildSnappPayCartList) — so the update never shows a different item
    // price than the original token. Falling back to lineTotal here also keeps
    // weight-priced lines correct, where unitPriceEffective is per-kg (not per
    // item) and would diverge from what the token sent. Only when lineTotal is
    // absent (legacy lines) do we fall back to the stored unit price.
    const lineTotal = toNonNegativeInt(line.lineTotal, 0);
    const unitFallback =
      toNonNegativeInt(line.unitPriceEffective, 0) || toNonNegativeInt(line.unitPriceBase, 0);
    const amountToman = lineTotal > 0 ? Math.round(lineTotal / count) : unitFallback;

    return {
      id: index + 1,
      name: line.title,
      count,
      amountToman,
      category: 'general',
      commissionType: 100,
    };
  });

  return {
    discountAmountToman: toNonNegativeInt(input.defaultDiscountAmountToman),
    externalSourceAmountToman: toNonNegativeInt(input.defaultExternalSourceAmountToman),
    cartList: [
      {
        cartId: input.defaultCartId,
        // Match the token: shipping/tax are reported as included in totalAmount.
        isShipmentIncluded: true,
        isTaxIncluded: true,
        shippingAmountToman: toNonNegativeInt(input.defaultShippingAmountToman),
        taxAmountToman: toNonNegativeInt(input.defaultTaxAmountToman),
        cartItems,
      },
    ],
  };
}

/** Normalize a parent-provided payload into a clean, editable draft. */
export function sanitizePayload(payload: SnappPayUpdatePayload): SnappPayUpdatePayload {
  return {
    discountAmountToman: toNonNegativeInt(payload.discountAmountToman, 0),
    externalSourceAmountToman: toNonNegativeInt(payload.externalSourceAmountToman, 0),
    cartList: payload.cartList.map((cart) => ({
      cartId: cart.cartId,
      isShipmentIncluded: true,
      isTaxIncluded: true,
      shippingAmountToman: toNonNegativeInt(cart.shippingAmountToman, 0),
      taxAmountToman: toNonNegativeInt(cart.taxAmountToman, 0),
      cartItems: cart.cartItems.map((item, index) => ({
        id: item.id || index + 1,
        name: item.name,
        count: toPositiveInt(item.count, 1),
        amountToman: toNonNegativeInt(item.amountToman, 0),
        category: item.category || 'general',
        commissionType: toPositiveInt(item.commissionType, 100),
      })),
    })),
  };
}

export function seedDraft(input: {
  initialPayload?: SnappPayUpdatePayload | null;
  lines: InvoiceLineView[];
  defaultCartId: string | number;
  defaultDiscountAmountToman: number;
  defaultExternalSourceAmountToman: number;
  defaultShippingAmountToman: number;
  defaultTaxAmountToman: number;
}): SnappPayUpdatePayload {
  if (
    input.initialPayload &&
    input.initialPayload.cartList.some((cart) => cart.cartItems.length > 0)
  ) {
    return sanitizePayload(input.initialPayload);
  }
  return buildInitialPayload(input);
}

import { type InvoiceDocument } from '@/models/orders/Invoice';
import {
  buildSnappPayAmounts,
  buildSnappPayCartList,
  type SnappPayGatewayCart,
  type SnappPayGatewayCartItem,
} from '@/services/payments/snappPayCalc';
import { isRecord, readFiniteNumber, tomanToRial } from '@/services/payments/paymentUtils';

export type SnappPayUpdateCartItemInput = {
  id: string | number;
  name: string;
  count: number;
  amountToman: number;
  category: string;
  commissionType: number;
};

export type SnappPayUpdateCartInput = {
  cartId: string | number;
  isShipmentIncluded: boolean;
  isTaxIncluded: boolean;
  shippingAmountToman: number;
  taxAmountToman: number;
  cartItems: SnappPayUpdateCartItemInput[];
};

export type SnappPayUpdateInput = {
  discountAmountToman: number;
  externalSourceAmountToman: number;
  cartList: SnappPayUpdateCartInput[];
};

export type SnappPayPreparedUpdatePayload = {
  amountRial: number;
  discountAmountRial: number;
  externalSourceAmountRial: number;
  cartList: SnappPayGatewayCart[];
  amountFormula: Record<string, unknown>;
  request: SnappPayUpdateInput;
};

export type SnappPayPreparedUpdateResult =
  | { ok: true; payload: SnappPayPreparedUpdatePayload }
  | { ok: false; reason: string };

export function buildSnappPayUpdatePayloadFromInvoice(
  invoice: InvoiceDocument,
  categoryByProductId?: Map<string, string>,
): SnappPayPreparedUpdatePayload {
  const amounts = buildSnappPayAmounts(invoice);
  const cartList = buildSnappPayCartList(invoice, categoryByProductId);

  const request: SnappPayUpdateInput = {
    discountAmountToman: Math.max(0, Math.floor(amounts.discountAmountRial / 10)),
    externalSourceAmountToman: Math.max(0, Math.floor(amounts.externalSourceAmountRial / 10)),
    cartList: cartList.map((cart) => ({
      cartId: cart.cartId,
      isShipmentIncluded: cart.isShipmentIncluded,
      isTaxIncluded: cart.isTaxIncluded,
      shippingAmountToman: Math.max(0, Math.floor(cart.shippingAmount / 10)),
      taxAmountToman: Math.max(0, Math.floor(cart.taxAmount / 10)),
      cartItems: cart.cartItems.map((item) => ({
        id: item.id,
        name: item.name,
        count: item.count,
        amountToman: Math.max(0, Math.floor(item.amount / 10)),
        category: item.category,
        commissionType: item.commissionType,
      })),
    })),
  };

  return {
    amountRial: amounts.amountRial,
    discountAmountRial: amounts.discountAmountRial,
    externalSourceAmountRial: amounts.externalSourceAmountRial,
    cartList,
    amountFormula: amounts,
    request,
  };
}

export function prepareSnappPayUpdatePayload(rawInput: unknown): SnappPayPreparedUpdateResult {
  if (!isRecord(rawInput)) {
    return { ok: false, reason: 'snapppay_update_invalid_payload' };
  }

  const rawCartList = rawInput.cartList;
  if (!Array.isArray(rawCartList) || rawCartList.length === 0) {
    return { ok: false, reason: 'snapppay_update_cart_list_missing' };
  }

  const parsedCartList: SnappPayGatewayCart[] = [];
  const requestCartList: SnappPayUpdateCartInput[] = [];
  let cartsTotalAmountRial = 0;

  for (let cartIndex = 0; cartIndex < rawCartList.length; cartIndex += 1) {
    const rawCart = rawCartList[cartIndex];
    if (!isRecord(rawCart)) {
      return { ok: false, reason: 'snapppay_update_invalid_payload' };
    }

    const rawItems = rawCart.cartItems;
    if (!Array.isArray(rawItems) || rawItems.length === 0) {
      return { ok: false, reason: 'snapppay_update_cart_items_missing' };
    }

    const shippingAmountToman = readFiniteNumber(rawCart.shippingAmountToman);
    const taxAmountToman = readFiniteNumber(rawCart.taxAmountToman);
    if (
      shippingAmountToman === null ||
      taxAmountToman === null ||
      shippingAmountToman < 0 ||
      taxAmountToman < 0
    ) {
      return { ok: false, reason: 'snapppay_update_invalid_amount' };
    }

    // Mirror the token: shipping and tax are reported as included in the cart
    // totalAmount (totalAmount = items + shipping + tax), so the update never
    // disagrees with the original token on the inclusion flags.
    const isShipmentIncluded = true;
    const isTaxIncluded = true;

    const shippingAmountRial = tomanToRial(shippingAmountToman);
    const taxAmountRial = tomanToRial(taxAmountToman);

    const parsedItems: SnappPayGatewayCartItem[] = [];
    const requestItems: SnappPayUpdateCartItemInput[] = [];
    let cartItemsTotalAmountRial = 0;

    for (let itemIndex = 0; itemIndex < rawItems.length; itemIndex += 1) {
      const rawItem = rawItems[itemIndex];
      if (!isRecord(rawItem)) {
        return { ok: false, reason: 'snapppay_update_invalid_payload' };
      }

      const name = typeof rawItem.name === 'string' ? rawItem.name.trim() : '';
      const countValue = readFiniteNumber(rawItem.count);
      const amountTomanValue = readFiniteNumber(rawItem.amountToman);
      const commissionTypeValue = readFiniteNumber(rawItem.commissionType);
      if (
        !name ||
        countValue === null ||
        amountTomanValue === null ||
        countValue < 1 ||
        amountTomanValue <= 0 ||
        (commissionTypeValue !== null && commissionTypeValue < 1)
      ) {
        return { ok: false, reason: 'snapppay_update_invalid_amount' };
      }

      const count = Math.max(1, Math.floor(countValue));
      const amountToman = Math.max(0, Math.floor(amountTomanValue));
      const amountRial = tomanToRial(amountToman);
      const itemTotalAmountRial = amountRial * count;
      cartItemsTotalAmountRial += itemTotalAmountRial;

      const category =
        typeof rawItem.category === 'string' && rawItem.category.trim().length > 0
          ? rawItem.category.trim()
          : 'general';
      const commissionType =
        commissionTypeValue !== null ? Math.max(1, Math.floor(commissionTypeValue)) : 100;

      const idValue = readFiniteNumber(rawItem.id);
      const normalizedId = idValue !== null && idValue > 0 ? Math.floor(idValue) : itemIndex + 1;

      parsedItems.push({
        id: normalizedId,
        name,
        count,
        amount: amountRial,
        category,
        commissionType,
      });
      requestItems.push({
        id: normalizedId,
        name,
        count,
        amountToman,
        category,
        commissionType,
      });
    }

    // Shipping/tax are always part of totalAmount (flags reported as included).
    const totalAmountRial = cartItemsTotalAmountRial + shippingAmountRial + taxAmountRial;
    cartsTotalAmountRial += totalAmountRial;

    const cartIdValue = readFiniteNumber(rawCart.cartId);
    const normalizedCartId =
      cartIdValue !== null && cartIdValue > 0 ? Math.floor(cartIdValue) : cartIndex + 1;

    parsedCartList.push({
      cartId: normalizedCartId,
      totalAmount: totalAmountRial,
      taxAmount: taxAmountRial,
      shippingAmount: shippingAmountRial,
      isTaxIncluded,
      isShipmentIncluded,
      cartItems: parsedItems,
    });

    requestCartList.push({
      cartId: normalizedCartId,
      isShipmentIncluded,
      isTaxIncluded,
      shippingAmountToman: Math.max(0, Math.floor(shippingAmountToman)),
      taxAmountToman: Math.max(0, Math.floor(taxAmountToman)),
      cartItems: requestItems,
    });
  }

  const discountAmountToman = readFiniteNumber(rawInput.discountAmountToman);
  const externalSourceAmountToman = readFiniteNumber(rawInput.externalSourceAmountToman);
  if (
    discountAmountToman === null ||
    externalSourceAmountToman === null ||
    discountAmountToman < 0 ||
    externalSourceAmountToman < 0
  ) {
    return { ok: false, reason: 'snapppay_update_invalid_amount' };
  }

  const discountAmountRial = tomanToRial(discountAmountToman);
  const externalSourceAmountRial = tomanToRial(externalSourceAmountToman);
  const amountRial = cartsTotalAmountRial - discountAmountRial - externalSourceAmountRial;
  if (amountRial <= 0) {
    return { ok: false, reason: 'snapppay_update_invalid_amount' };
  }

  return {
    ok: true,
    payload: {
      amountRial,
      discountAmountRial,
      externalSourceAmountRial,
      cartList: parsedCartList,
      amountFormula: {
        cartsTotalAmountRial,
        discountAmountRial,
        externalSourceAmountRial,
        amountRial,
      },
      request: {
        discountAmountToman: Math.max(0, Math.floor(discountAmountToman)),
        externalSourceAmountToman: Math.max(0, Math.floor(externalSourceAmountToman)),
        cartList: requestCartList,
      },
    },
  };
}

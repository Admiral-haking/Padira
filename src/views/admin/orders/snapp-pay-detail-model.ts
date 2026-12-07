import type { InvoiceLineView } from './components/InvoiceLinesTable';
import type { SnappPayUpdatePayload } from './components/SnappPayUpdateDialog';
import type { InvoiceView } from './detail-helpers';

type PaymentData = Record<string, unknown>;

export type SnappPayDetailModel = {
  paymentMethod?: string;
  paymentTransactionId?: string;
  paymentToken?: string;
  paymentStatus?: string;
  canMutateSnappPay: boolean;
  snappPaySingleItem: boolean;
  initialSnappPayAmountToman: number;
  defaultExternalSourceAmountToman: number;
  defaultCartId: string | number;
  defaultTaxAmountToman: number;
  snappPayInitialPayload: SnappPayUpdatePayload | null;
};

function readTextValue(value: unknown): string | undefined {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return undefined;
}

function readNumberValue(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value !== 'string' || !value.trim()) return undefined;
  const parsed = Number(value.trim().replace(/,/g, ''));
  return Number.isFinite(parsed) ? parsed : undefined;
}

function rialToToman(value: number | undefined) {
  return value === undefined ? undefined : Math.max(0, Math.floor(value / 10));
}

function asRecord(value: unknown): PaymentData {
  return typeof value === 'object' && value !== null ? (value as PaymentData) : {};
}

function buildInitialPayload(
  request: PaymentData,
  latestUpdate: boolean,
  invoice: InvoiceView,
  readNumber: (value: unknown) => number | undefined,
  readText: (value: unknown) => string | undefined,
): SnappPayUpdatePayload | null {
  const requestCartList = request.cartList;
  if (!Array.isArray(requestCartList) || requestCartList.length === 0) return null;

  const cartList = requestCartList
    .filter((cart): cart is PaymentData => typeof cart === 'object' && cart !== null)
    .map((cart, cartIndex) => {
      const rawItems = Array.isArray(cart.cartItems) ? cart.cartItems : [];
      const cartItems = rawItems
        .filter((item): item is PaymentData => typeof item === 'object' && item !== null)
        .filter((item) => !['هزینه ارسال', 'مالیات'].includes(readText(item.name) ?? ''))
        .map((item, index) => ({
          id: readNumber(item.id) ?? index + 1,
          name: readText(item.name) ?? '',
          count: Math.max(1, Math.floor(readNumber(item.count) ?? 1)),
          amountToman: latestUpdate
            ? (readNumber(item.amountToman) ?? 0)
            : (rialToToman(readNumber(item.amount)) ?? 0),
          category: readText(item.category) ?? 'general',
          commissionType: Math.max(1, Math.floor(readNumber(item.commissionType) ?? 100)),
        }));

      return {
        cartId: readNumber(cart.cartId) ?? cartIndex + 1,
        isShipmentIncluded: true,
        isTaxIncluded: true,
        shippingAmountToman: latestUpdate
          ? (readNumber(cart.shippingAmountToman) ?? 0)
          : (rialToToman(readNumber(cart.shippingAmount)) ?? 0),
        taxAmountToman: latestUpdate
          ? (readNumber(cart.taxAmountToman) ?? 0)
          : (rialToToman(readNumber(cart.taxAmount)) ?? 0),
        cartItems,
      };
    })
    .filter((cart) => cart.cartItems.length > 0);

  if (cartList.length === 0) return null;

  const discountToman = latestUpdate
    ? (readNumber(request.discountAmountToman) ?? 0)
    : (rialToToman(readNumber(request.discountAmount)) ?? invoice.discountTotal ?? 0);

  return {
    discountAmountToman: discountToman,
    externalSourceAmountToman:
      (latestUpdate
        ? readNumber(request.externalSourceAmountToman)
        : rialToToman(readNumber(request.externalSourceAmount))) ?? 0,
    cartList,
  };
}

export function buildSnappPayDetailModel(invoice: InvoiceView): SnappPayDetailModel {
  const paymentMethod = invoice.paymentMethod?.trim().toLowerCase();
  const paymentData = asRecord(invoice.paymentMethodData);
  const request = asRecord(paymentData.request);
  const updateRequest = asRecord(paymentData.updateRequest);
  const latestUpdate = Array.isArray(updateRequest.cartList) && updateRequest.cartList.length > 0;
  const seedRequest = latestUpdate ? updateRequest : request;
  const providerTransactionId =
    readTextValue(paymentData.providerTransactionId) ??
    readTextValue(paymentData.snappPayProviderTransactionId) ??
    readTextValue(request.providerTransactionId);
  const internalTransactionId = readTextValue(paymentData.transactionId);
  const paymentTransactionId =
    paymentMethod === 'snapppay'
      ? (providerTransactionId ?? internalTransactionId)
      : internalTransactionId;
  const paymentToken =
    readTextValue(paymentData.paymentToken) ?? readTextValue(paymentData.authority);
  const paymentStatus = readTextValue(paymentData.status);
  const totalItems = (invoice.lines ?? []).reduce(
    (sum, line) => sum + Math.max(0, Math.floor(line.quantity ?? line.requestedQty ?? 1)),
    0,
  );
  const defaultExternalSourceAmountToman =
    (latestUpdate
      ? readNumberValue(seedRequest.externalSourceAmountToman)
      : rialToToman(readNumberValue(seedRequest.externalSourceAmount))) ?? 0;
  const requestCartList = seedRequest.cartList;
  const firstCart = Array.isArray(requestCartList) ? asRecord(requestCartList[0]) : {};
  const defaultCartId = readNumberValue(firstCart.cartId) ?? readTextValue(firstCart.cartId) ?? 1;
  const defaultTaxAmountToman = Math.max(
    0,
    invoice.grandTotal - (invoice.subtotal - invoice.discountTotal + invoice.shippingTotal),
  );

  return {
    paymentMethod,
    paymentTransactionId,
    paymentToken,
    paymentStatus,
    canMutateSnappPay: paymentMethod === 'snapppay' && paymentStatus === 'paid',
    snappPaySingleItem: totalItems <= 1,
    initialSnappPayAmountToman: invoice.grandTotal,
    defaultExternalSourceAmountToman,
    defaultCartId,
    defaultTaxAmountToman,
    snappPayInitialPayload: buildInitialPayload(
      seedRequest,
      latestUpdate,
      invoice,
      readNumberValue,
      readTextValue,
    ),
  };
}

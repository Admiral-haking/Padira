import mongoose from 'mongoose';
import { type PaymentTransactionDocument } from '@/models/Payment';
import { type InvoiceDocument } from '@/models/orders/Invoice';
import { isRecord, tomanToRial } from '@/services/payments/paymentUtils';

export function buildTorobCartList(invoice: InvoiceDocument): Array<Record<string, unknown>> {
  const items = (invoice.lines ?? []).map((line) => ({
    id: line.variantId?.toString() ?? line.productId?.toString() ?? line.sku,
    name: line.title,
    count: Math.max(1, Math.floor(line.qty ?? line.requestedQty ?? 1)),
    amount: tomanToRial(line.lineTotal ?? 0),
    category: 'general',
    // TorobPay CPG accepts only the numeric commission type 0.
    commissionType: 0,
  }));

  return [
    {
      cartId: invoice._id.toString(),
      totalAmount: tomanToRial(invoice.grandTotal ?? 0),
      taxAmount: 0,
      shippingAmount: tomanToRial(invoice.shippingTotal ?? 0),
      isTaxIncluded: true,
      isShipmentIncluded: true,
      cartItems: items,
    },
  ];
}

export function buildTorobCheckoutFields(invoice: InvoiceDocument) {
  const address = invoice.addressSnapshot;
  return {
    address: address?.address?.trim() ?? '',
    postalCode: address?.postalCode?.trim() ?? '',
    customerFullName: [address?.fname, address?.lname].filter(Boolean).join(' ').trim(),
    city: address?.city?.trim() ?? '',
    province: address?.state?.trim() ?? '',
    registrationPhoneNumber: address?.phone?.trim() ?? '',
  };
}

export function getSnappPayPaymentMethodTypes(): string[] | undefined {
  const raw = process.env.SNAPPPAY_PAYMENT_METHOD_TYPES;
  if (!raw) {
    return undefined;
  }

  const values = raw
    .split(',')
    .map((value) => value.trim().toUpperCase())
    .filter(Boolean);

  return values.length > 0 ? values : undefined;
}

export function buildSnappPayProviderTransactionId(
  transactionId: mongoose.Types.ObjectId | string,
  // Kept for call-site compatibility; the id is now a plain 5-digit number
  // (per request) so the order number is no longer embedded.
  _invoiceNumber?: string | null,
): string {
  const hex =
    transactionId
      .toString()
      .replace(/[^a-fA-F0-9]/g, '')
      .slice(-12) || Date.now().toString(16);
  const numeric = parseInt(hex, 16);
  // Plain 5-digit numeric id (10000–99999), derived deterministically from the
  // transaction id so it stays stable across token creation and every update.
  return String(10_000 + (numeric % 90_000));
}

export function getDigipayPreferredGateway() {
  const raw = process.env.DIGIPAY_PREFERRED_GATEWAY;
  if (!raw) {
    return 2;
  }

  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function resolveTorobPaymentToken(
  transaction: PaymentTransactionDocument,
): string | undefined {
  const meta = (transaction.meta ?? {}) as { paymentToken?: unknown };
  if (typeof meta.paymentToken === 'string' && meta.paymentToken.trim().length > 0) {
    return meta.paymentToken.trim();
  }
  if (typeof transaction.authority === 'string' && transaction.authority.trim().length > 0) {
    return transaction.authority.trim();
  }
  return undefined;
}

export function resolvePaymentToken(transaction: PaymentTransactionDocument): string | undefined {
  const meta = isRecord(transaction.meta) ? transaction.meta : {};
  const paymentToken = meta.paymentToken;
  if (typeof paymentToken === 'string' && paymentToken.trim().length > 0) {
    return paymentToken.trim();
  }
  if (typeof transaction.authority === 'string' && transaction.authority.trim().length > 0) {
    return transaction.authority.trim();
  }
  return undefined;
}

export function resolveSnappPayProviderTransactionId(
  transaction: PaymentTransactionDocument,
): string | undefined {
  const meta = isRecord(transaction.meta) ? transaction.meta : {};
  const value = meta.snappPayProviderTransactionId;
  if (typeof value === 'string' && value.trim().length > 0) {
    return value.trim();
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  return undefined;
}

export function resolveDigipayProviderId(
  transaction: PaymentTransactionDocument,
): string | undefined {
  const meta = isRecord(transaction.meta) ? transaction.meta : {};
  const providerId = meta.providerId;
  if (typeof providerId === 'string' && providerId.trim().length > 0) {
    return providerId.trim();
  }
  return transaction._id.toString();
}

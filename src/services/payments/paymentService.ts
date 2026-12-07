import mongoose from 'mongoose';
import { connectMongoose } from '@/lib/mongoose';
import { buildCallbackUrl, ensureAppBaseUrl } from '@/services/payments/paymentCalc';
import { getZarinpalClient } from '@/services/payments/zarinpalAdapter';
import { getTorobClient } from '@/services/payments/torobAdapter';
import { getAzkivamClient } from '@/services/payments/azkivamAdapter';
import { getDigipayClient } from '@/services/payments/digipayAdapter';
import { getSnappPayClient } from '@/services/payments/snapppayAdapter';
import { getBajetPayClient } from '@/services/payments/bajetpayAdapter';
import { PaymentTransactionModel, type PaymentTransactionDocument } from '@/models/Payment';
import { InvoiceModel, type InvoiceDocument } from '@/models/orders/Invoice';
import ProductModel from '@/models/catalog/Product';
import CategoryModel from '@/models/catalog/Category';
import { updateInvoiceStatus } from '@/services/orders/invoiceService';
import { supportsMongoTransactions } from '@/lib/mongo';
import { logErrorLater } from '@/observability/error-log';
import {
  buildSnappPayAmounts,
  buildSnappPayCartList,
  normalizeSnappPayMobileNumber,
  type SnappPayGatewayCart,
} from '@/services/payments/snappPayCalc';

export { buildSnappPayAmounts, buildSnappPayCartList, normalizeSnappPayMobileNumber };

import type {
  CreatePaymentInput,
  CreatePaymentResult,
  InvoiceLine,
  PaymentGateway,
  SnappPayEligibilityResult,
  SnappPayInvoiceLine,
  SnappPayMutationResult,
  TorobPayEligibilityResult,
  TorobSettleResult,
  VerifyInput,
  VerifyResult,
} from '@/services/payments/paymentTypes';
import {
  buildGatewayCallbackUrl,
  getAzkivamEnv,
  getBajetPayCallbackPath,
  getBajetPayEnv,
  getCallbackBase,
  getDigipayCallbackPath,
  getDigipayEnv,
  getSnappPayCallbackPath,
  getSnappPayEnv,
  getTorobCallbackPath,
  getTorobEnv,
  getZarinpalEnv,
} from '@/services/payments/paymentConfig';
import { delay, isRecord, rialToToman, tomanToRial } from '@/services/payments/paymentUtils';
import {
  buildAzkivamPaymentPayload,
  generateAzkivamProviderId,
  normalizeAzkivamMobileNumber,
  resolveAzkivamTicketId,
} from '@/services/payments/azkivam-payload';
import {
  buildSnappPayUpdatePayloadFromInvoice,
  prepareSnappPayUpdatePayload,
  type SnappPayPreparedUpdatePayload,
  type SnappPayUpdateInput,
} from '@/services/payments/snapppay-update-payload';
import {
  buildSnappPayProviderTransactionId,
  buildTorobCartList,
  getDigipayPreferredGateway,
  resolveDigipayProviderId,
  resolvePaymentToken,
  resolveSnappPayProviderTransactionId,
  buildTorobCheckoutFields,
  resolveTorobPaymentToken,
} from '@/services/payments/payment-resolvers';
import { normalizeIranMobile } from '@/utils/iran-mobile';
import { ensureCheckoutCriticalIndexes } from '@/services/orders/checkout-critical-indexes';
export { checkSnappPayEligibilityForAmount } from '@/services/payments/snapppay-eligibility';
export { checkTorobPayEligibilityForAmount } from '@/services/payments/torob-eligibility';

export type { PaymentGateway, SnappPayEligibilityResult, TorobPayEligibilityResult };

const SNAPPPAY_VERIFY_TIMEOUT_MS = 60_000;
const SNAPPPAY_SETTLE_TIMEOUT_MS = 60_000;

export function normalizeDigipayMobileNumber(value: string | undefined): string {
  return normalizeIranMobile(value ?? '') ?? '';
}

async function updateInvoicePaymentContext(
  invoice: InvoiceDocument,
  paymentMethod: string,
  patch: Record<string, unknown>,
  session?: mongoose.ClientSession,
) {
  const current = isRecord(invoice.paymentMethodData) ? invoice.paymentMethodData : {};
  const paymentMethodData = {
    ...current,
    ...patch,
    paymentMethod,
    updatedAt: new Date(),
  };

  await InvoiceModel.updateOne(
    { _id: invoice._id },
    {
      $set: {
        paymentMethod,
        paymentMethodData,
      },
    },
    session ? { session } : undefined,
  ).exec();

  invoice.paymentMethod = paymentMethod;
  invoice.paymentMethodData = paymentMethodData;
}

async function loadInvoice(invoiceId: string) {
  const invoice = await InvoiceModel.findById(invoiceId).exec();
  if (!invoice) {
    throw new Error('invoice_not_found');
  }
  return invoice;
}

function ensureInvoicePayable(
  invoice: InvoiceDocument,
  amount: number,
  options: { allowCanceled?: boolean } = {},
) {
  if (invoice.inventoryApplicationRequired && !invoice.inventoryAppliedAt) {
    throw new Error('invoice_inventory_not_applied');
  }
  if (invoice.status === 'paid') {
    throw new Error('invoice_already_paid');
  }
  if (invoice.status !== 'pending' && !(options.allowCanceled && invoice.status === 'canceled')) {
    throw new Error('invoice_not_payable');
  }
  if (invoice.grandTotal !== amount) {
    throw new Error('invoice_amount_mismatch');
  }
}

function cloneInvoiceLine(line: InvoiceLine): SnappPayInvoiceLine {
  if (line && typeof (line as { toObject?: () => SnappPayInvoiceLine }).toObject === 'function') {
    return (line as { toObject: () => SnappPayInvoiceLine }).toObject();
  }
  return { ...line } as SnappPayInvoiceLine;
}

function buildInvoiceLinesFromSnappPayUpdate(
  existingLines: InvoiceLine[],
  request: SnappPayUpdateInput,
): SnappPayInvoiceLine[] {
  const firstCart = request.cartList[0];
  if (!firstCart || firstCart.cartItems.length === 0) {
    return existingLines.map(cloneInvoiceLine);
  }

  const templateLine = existingLines[0] ? cloneInvoiceLine(existingLines[0]) : null;
  const updatedLines: SnappPayInvoiceLine[] = [];

  for (const item of firstCart.cartItems) {
    const normalizedId =
      typeof item.id === 'number' ? Math.floor(item.id) : Number.parseInt(String(item.id), 10);
    const sourceIndex = Number.isFinite(normalizedId) && normalizedId > 0 ? normalizedId - 1 : -1;
    const sourceLine =
      sourceIndex >= 0 && sourceIndex < existingLines.length
        ? cloneInvoiceLine(existingLines[sourceIndex])
        : templateLine;

    if (!sourceLine) {
      continue;
    }

    const count = Math.max(1, Math.floor(item.count));
    const unitPriceToman = Math.max(0, Math.floor(item.amountToman));
    const title = item.name?.trim() || sourceLine.title;

    // The edited `amountToman` is the *net* per-unit price (the order discount is
    // folded into it for the gateway). Keep the invoice's own accounting intact:
    // preserve the original line price as the gross unit and let the difference
    // surface as a discount, instead of collapsing the line to the net price and
    // dropping the discount row entirely.
    const matchedExistingLine = sourceIndex >= 0 && sourceIndex < existingLines.length;
    const originalEffective = matchedExistingLine
      ? Math.max(0, Math.floor(sourceLine.unitPriceEffective ?? sourceLine.unitPriceBase ?? 0))
      : unitPriceToman;
    // A new item (no original line) carries no discount; for a matched line the
    // gross never drops below the net so the reconstructed discount stays ≥ 0.
    const grossUnit = Math.max(originalEffective, unitPriceToman);
    const baseUnit = Math.max(
      matchedExistingLine ? Math.floor(sourceLine.unitPriceBase ?? 0) : 0,
      grossUnit,
    );
    const variantOfferAmount = Math.max(0, baseUnit - grossUnit);
    const lineTotal = grossUnit * count;

    if (sourceLine.priceModel === 'per_unit') {
      updatedLines.push({
        ...sourceLine,
        title,
        requestedQty: count,
        unitPriceBase: baseUnit,
        unitPriceEffective: grossUnit,
        variantOfferAmount,
        lineTotal,
      });
    } else {
      updatedLines.push({
        ...sourceLine,
        title,
        qty: count,
        unitPriceBase: baseUnit,
        unitPriceEffective: grossUnit,
        variantOfferAmount,
        lineTotal,
      });
    }
  }

  return updatedLines;
}

async function persistSnappPayUpdateToInvoice(
  invoice: InvoiceDocument,
  transaction: PaymentTransactionDocument,
  payload: SnappPayPreparedUpdatePayload,
) {
  const request = payload.request;
  const firstCart = request.cartList[0];
  const lines = buildInvoiceLinesFromSnappPayUpdate(invoice.lines ?? [], request);
  // Gross product total (lines keep their original per-unit prices).
  const subtotal = lines.reduce((sum, line) => sum + (line.lineTotal ?? 0), 0);
  const shippingTotal = firstCart
    ? firstCart.isShipmentIncluded
      ? 0
      : Math.max(0, Math.floor(firstCart.shippingAmountToman))
    : (invoice.shippingTotal ?? 0);
  // Net product total the customer actually pays (the gateway cart amounts).
  const netProductTotal = (firstCart?.cartItems ?? []).reduce(
    (sum, item) =>
      sum + Math.max(0, Math.floor(item.amountToman)) * Math.max(1, Math.floor(item.count)),
    0,
  );
  // Reconstruct the discount so the breakdown stays consistent and visible:
  // subtotal - discountTotal == net product total. The order-level discount the
  // gateway folded into item prices is added on top of any explicit discount.
  const discountTotal =
    Math.max(0, subtotal - netProductTotal) + Math.max(0, Math.floor(request.discountAmountToman));
  const grandTotal = rialToToman(payload.amountRial);

  await InvoiceModel.updateOne(
    { _id: invoice._id },
    {
      $set: {
        lines,
        subtotal,
        discountTotal,
        shippingTotal,
        shippingPrice: shippingTotal,
        grandTotal,
      },
    },
  ).exec();

  await PaymentTransactionModel.updateOne(
    { _id: transaction._id },
    { $set: { amount: grandTotal } },
  ).exec();

  invoice.lines = lines as unknown as InvoiceDocument['lines'];
  invoice.subtotal = subtotal;
  invoice.discountTotal = discountTotal;
  invoice.shippingTotal = shippingTotal;
  invoice.shippingPrice = shippingTotal;
  invoice.grandTotal = grandTotal;
  transaction.amount = grandTotal;
}

async function ensureSnappPaySettledForUpdate(
  client: ReturnType<typeof getSnappPayClient>,
  paymentToken: string,
): Promise<{ ok: true } | { ok: false; reason: string; code?: number }> {
  const statusResult = await client.getPaymentStatus(paymentToken);
  if (!statusResult.ok) {
    return { ok: false, reason: 'snapppay_status_check_failed', code: statusResult.code };
  }

  const status = statusResult.status?.toUpperCase();
  if (status === 'SETTLE') {
    return { ok: true };
  }

  if (status === 'VERIFY') {
    const settleResult = await settleSnappPayWithStatusFallback(client, paymentToken);
    if (settleResult.ok) {
      return { ok: true };
    }

    return {
      ok: false,
      reason: 'snapppay_settle_before_update_failed',
      code: settleResult.settleResult.code ?? settleResult.retrySettleResult?.code,
    };
  }

  return {
    ok: false,
    reason: 'snapppay_transaction_not_ready_for_update',
    code: statusResult.code,
  };
}

function isSnappPayVerifiedStatus(status?: string) {
  const normalized = status?.trim().toUpperCase();
  return normalized === 'VERIFY' || normalized === 'VERIFIED' || normalized === 'SETTLE';
}

function isSnappPaySettledStatus(status?: string) {
  const normalized = status?.trim().toUpperCase();
  return normalized === 'SETTLE' || normalized === 'SETTLED';
}

async function verifySnappPayWithStatusFallback(
  client: ReturnType<typeof getSnappPayClient>,
  paymentToken: string,
) {
  const verifyResult = await client.verifyPayment(paymentToken, {
    timeoutMs: SNAPPPAY_VERIFY_TIMEOUT_MS,
  });
  if (verifyResult.ok) {
    return { ok: true as const, verifyResult, statusResult: null };
  }

  const statusResult = await client.getPaymentStatus(paymentToken);
  if (statusResult.ok && isSnappPayVerifiedStatus(statusResult.status)) {
    return { ok: true as const, verifyResult, statusResult };
  }

  return { ok: false as const, verifyResult, statusResult };
}

async function settleSnappPayWithStatusFallback(
  client: ReturnType<typeof getSnappPayClient>,
  paymentToken: string,
) {
  const settleResult = await client.settlePayment(paymentToken, {
    timeoutMs: SNAPPPAY_SETTLE_TIMEOUT_MS,
  });
  if (settleResult.ok) {
    return { ok: true as const, settleResult, statusResult: null, retrySettleResult: null };
  }

  const statusResult = await client.getPaymentStatus(paymentToken);
  if (statusResult.ok && isSnappPaySettledStatus(statusResult.status)) {
    return { ok: true as const, settleResult, statusResult, retrySettleResult: null };
  }

  if (statusResult.ok && isSnappPayVerifiedStatus(statusResult.status)) {
    const retrySettleResult = await client.settlePayment(paymentToken, {
      timeoutMs: SNAPPPAY_SETTLE_TIMEOUT_MS,
    });
    if (retrySettleResult.ok) {
      return { ok: true as const, settleResult, statusResult, retrySettleResult };
    }

    const retryStatusResult = await client.getPaymentStatus(paymentToken);
    if (retryStatusResult.ok && isSnappPaySettledStatus(retryStatusResult.status)) {
      return {
        ok: true as const,
        settleResult,
        statusResult: retryStatusResult,
        retrySettleResult,
      };
    }

    return {
      ok: false as const,
      settleResult,
      statusResult: retryStatusResult,
      retrySettleResult,
    };
  }

  return { ok: false as const, settleResult, statusResult, retrySettleResult: null };
}

async function callSnappPayUpdatePayment(
  client: ReturnType<typeof getSnappPayClient>,
  input: {
    paymentToken: string;
    amountRial: number;
    discountAmountRial: number;
    externalSourceAmountRial: number;
    cartList: SnappPayGatewayCart[];
  },
) {
  let result = await client.updatePayment(input);
  if (result.ok || result.code !== 1053) {
    return result;
  }

  await delay(3000);
  result = await client.updatePayment(input);
  if (result.ok || result.code !== 1011) {
    return result;
  }

  const statusResult = await client.getPaymentStatus(input.paymentToken);
  const status = statusResult.status?.toUpperCase();
  if (status === 'VERIFY') {
    const settleResult = await settleSnappPayWithStatusFallback(client, input.paymentToken);
    if (!settleResult.ok) return result;
    await delay(3000);
    return client.updatePayment(input);
  }

  return result;
}

// SnappPay requires each cart item's `category` in Persian. Invoice lines only
// store productId, so resolve the product's primary category name here.
async function resolveSnappPayLineCategories(
  invoice: InvoiceDocument,
): Promise<Map<string, string>> {
  const productIds = [
    ...new Set((invoice.lines ?? []).map((line) => String(line.productId)).filter(Boolean)),
  ];
  if (!productIds.length) return new Map();

  const products = await ProductModel.find({ _id: { $in: productIds } }, { categories: 1 }).lean();
  const categoryIds = [
    ...new Set(products.flatMap((p) => (p.categories ?? []).map((c) => String(c)))),
  ];
  const categories = categoryIds.length
    ? await CategoryModel.find({ _id: { $in: categoryIds } }, { name: 1 }).lean()
    : [];
  const nameById = new Map(categories.map((c) => [String(c._id), String(c.name ?? '')]));

  const byProduct = new Map<string, string>();
  for (const product of products) {
    const firstCategory = (product.categories ?? [])[0];
    const name = firstCategory ? nameById.get(String(firstCategory)) : undefined;
    if (name) byProduct.set(String(product._id), name);
  }
  return byProduct;
}

async function finalizeSuccessfulPayment(
  transaction: PaymentTransactionDocument,
  invoice: InvoiceDocument,
  refId: string | null | undefined,
  verifyPayload: unknown,
) {
  const applyPayment = async (session?: mongoose.ClientSession) => {
    const txDoc = await PaymentTransactionModel.findById(transaction._id).session(session ?? null);
    if (!txDoc) {
      throw new Error('transaction_not_found');
    }
    if (txDoc.status !== 'paid') {
      txDoc.status = 'paid';
      txDoc.paidAt = new Date();
      txDoc.refId = refId ?? txDoc.refId;
      txDoc.verifyPayload = verifyPayload;
      txDoc.errorCode = undefined;
      txDoc.errorMessage = undefined;
      txDoc.meta = {
        ...(isRecord(txDoc.meta) ? txDoc.meta : {}),
        invoiceFinalizationPending: true,
      };
      await txDoc.save({ session });
    }

    await updateInvoicePaymentContext(
      invoice,
      transaction.gateway,
      {
        transactionId: txDoc._id.toString(),
        authority: txDoc.authority ?? undefined,
        refId: txDoc.refId ?? refId ?? undefined,
        status: 'paid',
        paidAt: new Date(),
        verify: verifyPayload,
      },
      session,
    );

    const statusResult = await updateInvoiceStatus(invoice._id.toString(), 'paid', session);
    if (!statusResult.ok) {
      throw new Error(`invoice_status_update_failed:${statusResult.reason}`);
    }
    await PaymentTransactionModel.updateOne(
      { _id: txDoc._id },
      { $unset: { 'meta.invoiceFinalizationPending': 1 } },
      session ? { session } : undefined,
    ).exec();
  };

  if (!supportsMongoTransactions()) {
    await applyPayment();
    return;
  }

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      await applyPayment(session);
    });
  } catch (error) {
    if ((error as { code?: number }).code === 20) {
      await applyPayment();
    } else {
      throw error;
    }
  } finally {
    await session.endSession();
  }
}

async function finalizeVerifiedTorobPayment(
  transaction: PaymentTransactionDocument,
  invoice: InvoiceDocument,
  refId: string | null | undefined,
  verifyPayload: unknown,
) {
  const applyVerification = async (session?: mongoose.ClientSession) => {
    const txDoc = await PaymentTransactionModel.findById(transaction._id).session(session ?? null);
    if (!txDoc) {
      throw new Error('transaction_not_found');
    }

    if (txDoc.status !== 'verified' && txDoc.status !== 'paid') {
      txDoc.status = 'verified';
      txDoc.refId = refId ?? txDoc.refId;
      txDoc.verifyPayload = verifyPayload;
      txDoc.errorCode = undefined;
      txDoc.errorMessage = undefined;
      txDoc.meta = {
        ...(isRecord(txDoc.meta) ? txDoc.meta : {}),
        invoiceFinalizationPending: true,
      };
      await txDoc.save({ session });
    }

    await updateInvoicePaymentContext(
      invoice,
      transaction.gateway,
      {
        transactionId: txDoc._id.toString(),
        authority: txDoc.authority ?? undefined,
        refId: txDoc.refId ?? refId ?? undefined,
        status: txDoc.status === 'paid' ? 'paid' : 'verified',
        verifiedAt: new Date(),
        isSettled: txDoc.status === 'paid',
        verify: verifyPayload,
      },
      session,
    );

    const statusResult = await updateInvoiceStatus(invoice._id.toString(), 'paid', session);
    if (!statusResult.ok) {
      throw new Error(`invoice_status_update_failed:${statusResult.reason}`);
    }
    await PaymentTransactionModel.updateOne(
      { _id: txDoc._id },
      { $unset: { 'meta.invoiceFinalizationPending': 1 } },
      session ? { session } : undefined,
    ).exec();
  };

  if (!supportsMongoTransactions()) {
    await applyVerification();
    return;
  }

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      await applyVerification(session);
    });
  } catch (error) {
    if ((error as { code?: number }).code === 20) {
      await applyVerification();
    } else {
      throw error;
    }
  } finally {
    await session.endSession();
  }
}

export async function createPaymentForInvoice(
  input: CreatePaymentInput,
): Promise<CreatePaymentResult> {
  await connectMongoose();
  await ensureCheckoutCriticalIndexes();

  const invoice = await loadInvoice(input.invoiceId);
  ensureInvoicePayable(invoice, input.amount);

  if (invoice.userId?.toString() !== input.userId) {
    throw new Error('invoice_user_mismatch');
  }

  const gateway: PaymentGateway = input.gateway ?? 'zarinpal';
  const requestKey = input.requestKey?.trim() || undefined;
  if (requestKey) {
    const existing = await PaymentTransactionModel.findOne({
      invoiceId: input.invoiceId,
      gateway,
      requestKey,
    }).exec();
    if (existing) {
      if (
        existing.gatewayUrl &&
        existing.authority &&
        ['requested', 'redirected'].includes(existing.status)
      ) {
        return {
          gatewayUrl: existing.gatewayUrl,
          authority: existing.authority,
          transactionId: existing._id.toString(),
        };
      }
      if (existing.status === 'initiated') throw new Error('payment_request_in_progress');
      throw new Error('payment_attempt_already_failed');
    }
  }
  const { baseUrl, callbackPath } = getCallbackBase();

  const transactionId = new mongoose.Types.ObjectId();
  const snappPayProviderTransactionId =
    gateway === 'snapppay'
      ? buildSnappPayProviderTransactionId(transactionId, invoice.number)
      : undefined;
  const callbackURL = buildCallbackUrl(baseUrl, callbackPath, input.invoiceId, transactionId);
  const torobReturnURL = buildCallbackUrl(
    baseUrl,
    getTorobCallbackPath(),
    input.invoiceId,
    transactionId,
  );
  const snappPayReturnURL = buildCallbackUrl(
    baseUrl,
    getSnappPayCallbackPath(),
    input.invoiceId,
    transactionId,
  );
  const digipayCallbackURL = buildGatewayCallbackUrl({
    baseUrl,
    path: getDigipayCallbackPath(),
    invoiceId: input.invoiceId,
    transactionId,
    gateway: 'digipay',
  });
  const bajetPayCallbackURL = buildGatewayCallbackUrl({
    baseUrl,
    path: getBajetPayCallbackPath(),
    invoiceId: input.invoiceId,
    transactionId,
    gateway: 'bajetpay',
  });
  const azkivamSuccessURL = buildGatewayCallbackUrl({
    baseUrl,
    path: callbackPath,
    invoiceId: input.invoiceId,
    transactionId,
    gateway: 'azkivam',
    state: 'success',
  });
  const azkivamFailureURL = buildGatewayCallbackUrl({
    baseUrl,
    path: callbackPath,
    invoiceId: input.invoiceId,
    transactionId,
    gateway: 'azkivam',
    state: 'failed',
  });
  const description =
    input.description ?? `Payment for invoice ${invoice.number ?? input.invoiceId}`;

  let transaction: PaymentTransactionDocument;
  try {
    transaction = await PaymentTransactionModel.create({
      _id: transactionId,
      invoiceId: input.invoiceId,
      userId: input.userId,
      amount: input.amount,
      description,
      email: input.email,
      mobile: input.mobile,
      callbackURL:
        gateway === 'torob'
          ? torobReturnURL
          : gateway === 'snapppay'
            ? snappPayReturnURL
            : gateway === 'azkivam'
              ? azkivamSuccessURL
              : gateway === 'digipay'
                ? digipayCallbackURL
                : gateway === 'bajetpay'
                  ? bajetPayCallbackURL
                  : callbackURL,
      gateway,
      requestKey,
      status: 'initiated',
      meta: {
        invoiceNumber: invoice.number,
        ...(snappPayProviderTransactionId ? { snappPayProviderTransactionId } : {}),
      },
    });
  } catch (error) {
    if (requestKey && (error as { code?: number }).code === 11000) {
      const winner = await PaymentTransactionModel.findOne({
        invoiceId: input.invoiceId,
        gateway,
        requestKey,
      }).exec();
      if (
        winner?.gatewayUrl &&
        winner.authority &&
        ['requested', 'redirected'].includes(winner.status)
      ) {
        return {
          gatewayUrl: winner.gatewayUrl,
          authority: winner.authority,
          transactionId: winner._id.toString(),
        };
      }
      throw new Error('payment_request_in_progress');
    }
    throw error;
  }

  await updateInvoicePaymentContext(invoice, gateway, {
    transactionId: transaction._id.toString(),
    callbackURL:
      gateway === 'torob'
        ? torobReturnURL
        : gateway === 'snapppay'
          ? snappPayReturnURL
          : gateway === 'azkivam'
            ? azkivamSuccessURL
            : gateway === 'digipay'
              ? digipayCallbackURL
              : gateway === 'bajetpay'
                ? bajetPayCallbackURL
                : callbackURL,
    amount: transaction.amount,
    status: 'initiated',
    requestedAt: new Date(),
    ...(snappPayProviderTransactionId
      ? { providerTransactionId: snappPayProviderTransactionId }
      : {}),
  });

  try {
    if (gateway === 'snapppay') {
      const env = getSnappPayEnv();
      const client = getSnappPayClient(env);
      const amounts = buildSnappPayAmounts(invoice);
      const snappPayCategories = await resolveSnappPayLineCategories(invoice);
      const snappPayCartList = buildSnappPayCartList(invoice, snappPayCategories);
      const snappPayMobile = normalizeSnappPayMobileNumber(
        transaction.mobile ?? invoice.addressSnapshot?.phone,
      );
      if (!/^\+98\d{10}$/.test(snappPayMobile)) {
        throw new Error('snapppay_mobile_number_invalid');
      }
      if (amounts.amountRial !== tomanToRial(transaction.amount)) {
        throw new Error('snapppay_amount_formula_mismatch');
      }

      const snappPay = await client.requestPayment({
        amountRial: amounts.amountRial,
        discountAmountRial: amounts.discountAmountRial,
        externalSourceAmountRial: amounts.externalSourceAmountRial,
        mobile: snappPayMobile,
        returnURL: snappPayReturnURL,
        transactionId:
          snappPayProviderTransactionId ??
          buildSnappPayProviderTransactionId(transaction._id, invoice.number),
        cartList: snappPayCartList,
        // forcedPaymentMethodTypes intentionally omitted: SnappPay requires it
        // NOT be sent so customers can use every available payment capability.
      });

      await PaymentTransactionModel.updateOne(
        { _id: transaction._id },
        {
          $set: {
            authority: snappPay.paymentToken,
            gatewayUrl: snappPay.paymentPageUrl,
            status: 'requested',
            callbackURL: snappPayReturnURL,
            meta: {
              invoiceNumber: invoice.number,
              paymentToken: snappPay.paymentToken,
              snappPayProviderTransactionId:
                snappPayProviderTransactionId ??
                buildSnappPayProviderTransactionId(transaction._id, invoice.number),
              amountFormula: amounts,
            },
          },
        },
      );

      await updateInvoicePaymentContext(invoice, gateway, {
        authority: snappPay.paymentToken,
        paymentToken: snappPay.paymentToken,
        providerTransactionId:
          snappPayProviderTransactionId ??
          buildSnappPayProviderTransactionId(transaction._id, invoice.number),
        gatewayUrl: snappPay.paymentPageUrl,
        status: 'requested',
        request: {
          paymentToken: snappPay.paymentToken,
          paymentPageUrl: snappPay.paymentPageUrl,
          providerTransactionId:
            snappPayProviderTransactionId ??
            buildSnappPayProviderTransactionId(transaction._id, invoice.number),
          amount: amounts.amountRial,
          cartList: snappPayCartList,
          discountAmount: amounts.discountAmountRial,
          externalSourceAmount: amounts.externalSourceAmountRial,
          amountFormula: amounts,
        },
      });

      return {
        gatewayUrl: snappPay.paymentPageUrl,
        authority: snappPay.paymentToken,
        transactionId: transaction._id.toString(),
      };
    }

    if (gateway === 'digipay') {
      const env = getDigipayEnv();
      const client = getDigipayClient(env);
      const providerId = transaction._id.toString();
      const digipayMobile = normalizeDigipayMobileNumber(
        transaction.mobile ?? invoice.addressSnapshot?.phone,
      );
      if (!digipayMobile) {
        throw new Error('digipay_mobile_number_invalid');
      }
      const digipay = await client.createTicket({
        amountRial: tomanToRial(transaction.amount),
        cellNumber: digipayMobile,
        providerId,
        callbackUrl: digipayCallbackURL,
        preferredGateway: getDigipayPreferredGateway(),
        additionalInfo: {
          invoiceId: input.invoiceId,
          invoiceNumber: invoice.number,
          transactionId: transaction._id.toString(),
        },
      });

      await PaymentTransactionModel.updateOne(
        { _id: transaction._id },
        {
          $set: {
            authority: digipay.ticket,
            gatewayUrl: digipay.redirectUrl,
            status: 'requested',
            callbackURL: digipayCallbackURL,
            meta: {
              invoiceNumber: invoice.number,
              ticket: digipay.ticket,
              providerId,
            },
          },
        },
      );

      await updateInvoicePaymentContext(invoice, gateway, {
        authority: digipay.ticket,
        ticket: digipay.ticket,
        providerId,
        gatewayUrl: digipay.redirectUrl,
        status: 'requested',
        request: digipay.raw,
      });

      return {
        gatewayUrl: digipay.redirectUrl,
        authority: digipay.ticket,
        transactionId: transaction._id.toString(),
      };
    }

    if (gateway === 'bajetpay') {
      const env = getBajetPayEnv();
      const client = getBajetPayClient(env);
      const mobile = normalizeDigipayMobileNumber(
        transaction.mobile ?? invoice.addressSnapshot?.phone,
      );
      if (!mobile) {
        throw new Error('bajetpay_mobile_number_invalid');
      }
      const bajetPay = await client.createOrder({
        orderId: invoice.number ?? input.invoiceId,
        amountRial: tomanToRial(transaction.amount),
        returnUrl: bajetPayCallbackURL,
        mobile,
      });

      await PaymentTransactionModel.updateOne(
        { _id: transaction._id },
        {
          $set: {
            authority: bajetPay.referenceId,
            gatewayUrl: bajetPay.redirectUrl,
            status: 'requested',
            callbackURL: bajetPayCallbackURL,
            meta: { invoiceNumber: invoice.number, referenceId: bajetPay.referenceId },
          },
        },
      );
      await updateInvoicePaymentContext(invoice, gateway, {
        authority: bajetPay.referenceId,
        referenceId: bajetPay.referenceId,
        gatewayUrl: bajetPay.redirectUrl,
        status: 'requested',
        request: bajetPay.raw,
      });
      return {
        gatewayUrl: bajetPay.redirectUrl,
        authority: bajetPay.referenceId,
        transactionId: transaction._id.toString(),
      };
    }

    if (gateway === 'azkivam') {
      const env = getAzkivamEnv();
      const client = getAzkivamClient(env);
      const providerId = generateAzkivamProviderId();
      const mobileNumber = normalizeAzkivamMobileNumber(
        transaction.mobile ?? invoice.addressSnapshot?.phone,
      );
      if (!mobileNumber) {
        throw new Error('azkivam_mobile_number_missing');
      }
      const azkivamPayload = buildAzkivamPaymentPayload(invoice, providerId, mobileNumber);
      const azkivamRequestPayload = {
        ...azkivamPayload.requestSnapshot,
        redirect_uri: azkivamSuccessURL,
        fallback_uri: azkivamFailureURL,
      };
      let azkivam;
      try {
        azkivam = await client.createTicket({
          amountRial: azkivamPayload.amountRial,
          redirectUri: azkivamSuccessURL,
          fallbackUri: azkivamFailureURL,
          providerId,
          mobileNumber,
          items: azkivamPayload.items,
        });
      } catch (azkivamError) {
        // Azkivam rejects (e.g. "User data not valid!") without saying which field
        // is bad. Log exactly what we sent so the offending value is visible. The
        // request snapshot isn't persisted on failure (createTicket threw before
        // updateInvoicePaymentContext), so this is the only record of the payload.
        const fullRequest = {
          amount: azkivamPayload.amountRial,
          redirect_uri: azkivamSuccessURL,
          fallback_uri: azkivamFailureURL,
          provider_id: providerId,
          mobile_number: mobileNumber,
          merchant_id: env.merchantId,
          items: azkivamPayload.items,
        };
        console.error(
          'azkivam createTicket failed:',
          azkivamError instanceof Error ? azkivamError.message : String(azkivamError),
          `| request=${JSON.stringify(fullRequest)}`,
        );
        throw azkivamError;
      }

      await PaymentTransactionModel.updateOne(
        { _id: transaction._id },
        {
          $set: {
            authority: azkivam.ticketId,
            gatewayUrl: azkivam.paymentUri,
            status: 'requested',
            callbackURL: azkivamSuccessURL,
            meta: {
              invoiceNumber: invoice.number,
              ticketId: azkivam.ticketId,
              providerId,
              requestPayload: azkivamRequestPayload,
              failureCallbackURL: azkivamFailureURL,
            },
          },
        },
      );

      await updateInvoicePaymentContext(invoice, gateway, {
        authority: azkivam.ticketId,
        ticketId: azkivam.ticketId,
        providerId,
        gatewayUrl: azkivam.paymentUri,
        status: 'requested',
        request: {
          payload: azkivamRequestPayload,
          response: azkivam.raw,
        },
        successCallbackURL: azkivamSuccessURL,
        failureCallbackURL: azkivamFailureURL,
      });

      return {
        gatewayUrl: azkivam.paymentUri,
        authority: azkivam.ticketId,
        transactionId: transaction._id.toString(),
      };
    }

    if (gateway === 'torob') {
      const env = getTorobEnv();
      const client = getTorobClient(env);
      const torobCheckoutFields = buildTorobCheckoutFields(invoice);
      const torob = await client.requestPayment({
        amountRial: tomanToRial(transaction.amount),
        mobile: transaction.mobile ?? torobCheckoutFields.registrationPhoneNumber,
        returnURL: torobReturnURL,
        transactionId: transaction._id.toString(),
        cartList: buildTorobCartList(invoice),
        ...torobCheckoutFields,
      });

      await PaymentTransactionModel.updateOne(
        { _id: transaction._id },
        {
          $set: {
            authority: torob.paymentToken,
            gatewayUrl: torob.paymentPageUrl,
            status: 'requested',
            callbackURL: torobReturnURL,
            meta: {
              invoiceNumber: invoice.number,
              paymentToken: torob.paymentToken,
            },
          },
        },
      );

      await updateInvoicePaymentContext(invoice, gateway, {
        authority: torob.paymentToken,
        paymentToken: torob.paymentToken,
        gatewayUrl: torob.paymentPageUrl,
        status: 'requested',
        request: {
          paymentToken: torob.paymentToken,
          paymentPageUrl: torob.paymentPageUrl,
        },
      });

      return {
        gatewayUrl: torob.paymentPageUrl,
        authority: torob.paymentToken,
        transactionId: transaction._id.toString(),
      };
    }

    const env = getZarinpalEnv();
    const client = getZarinpalClient(env);
    const metadata: Record<string, string> = {
      invoiceId: input.invoiceId,
      transactionId: transaction._id.toString(),
    };

    const requestEmail = transaction.email ?? undefined;
    const requestMobile = transaction.mobile ?? undefined;

    const { authority, gatewayUrl } = await client.requestPayment({
      amount: transaction.amount,
      description,
      callbackURL,
      email: requestEmail,
      mobile: requestMobile,
      metadata,
    });

    await PaymentTransactionModel.updateOne(
      { _id: transaction._id },
      {
        $set: {
          authority,
          gatewayUrl,
          status: 'requested',
          callbackURL,
        },
      },
    );

    await updateInvoicePaymentContext(invoice, gateway, {
      authority,
      gatewayUrl,
      status: 'requested',
      request: {
        authority,
        gatewayUrl,
      },
    });

    return { gatewayUrl, authority, transactionId: transaction._id.toString() };
  } catch (error) {
    const requestError = error as { code?: number; message?: string };
    logErrorLater({
      category: 'payment',
      source: 'payment.create',
      error,
      metadata: {
        gateway,
        invoiceId: input.invoiceId,
        transactionId: transaction._id.toString(),
        amount: input.amount,
      },
    });
    await PaymentTransactionModel.updateOne(
      { _id: transaction._id },
      {
        $set: {
          status: 'failed',
          errorMessage: error instanceof Error ? error.message : 'request_failed',
          errorCode: requestError.code,
        },
      },
    );
    await updateInvoicePaymentContext(invoice, gateway, {
      status: 'failed',
      lastError: {
        code: requestError.code,
        message: error instanceof Error ? error.message : 'request_failed',
      },
    });
    throw error;
  }
}

export async function markRedirected(transactionId: string) {
  await connectMongoose();
  await PaymentTransactionModel.updateOne(
    { _id: transactionId, status: { $in: ['requested', 'initiated'] } },
    { $set: { status: 'redirected' } },
  ).exec();
}

async function setTransactionStatus(
  transactionId: string,
  status: PaymentTransactionDocument['status'],
  updates: Partial<PaymentTransactionDocument> & {
    verifyPayload?: unknown;
    errorCode?: number;
    errorMessage?: string;
  },
) {
  await PaymentTransactionModel.updateOne(
    { _id: transactionId },
    { $set: { status, ...updates } },
  ).exec();
}

export async function markTransactionFailed(
  transactionId: string,
  authority: string | undefined,
  status: 'failed' | 'canceled',
  errorMessage?: string,
) {
  await connectMongoose();
  const updates: Partial<PaymentTransactionDocument> = {
    status,
    errorMessage,
  };

  if (authority) {
    updates.authority = authority;
  }

  await PaymentTransactionModel.updateOne(
    { _id: transactionId, status: { $ne: 'paid' } },
    { $set: updates },
  ).exec();
}

export async function settleTorobPayment(invoiceId: string): Promise<TorobSettleResult> {
  await connectMongoose();

  const transaction = await PaymentTransactionModel.findOne({
    invoiceId,
    gateway: 'torob',
  })
    .sort({ createdAt: -1 })
    .exec();

  if (!transaction) {
    return { ok: false, reason: 'transaction_not_found' };
  }

  if (transaction.status === 'paid') {
    return { ok: true, alreadySettled: true };
  }

  if (transaction.status !== 'verified') {
    return { ok: false, reason: `transaction_status_${transaction.status}` };
  }

  const invoice = await InvoiceModel.findById(invoiceId).exec();
  if (!invoice) {
    return { ok: false, reason: 'invoice_not_found' };
  }

  const paymentToken = resolveTorobPaymentToken(transaction);
  if (!paymentToken) {
    return { ok: false, reason: 'transaction_payment_token_missing' };
  }

  const env = getTorobEnv();
  const client = getTorobClient(env);

  try {
    const settleResult = await client.settlePayment(paymentToken);

    const applySettlement = async (session?: mongoose.ClientSession) => {
      const txDoc = await PaymentTransactionModel.findById(transaction._id).session(
        session ?? null,
      );
      if (!txDoc) {
        throw new Error('transaction_not_found');
      }

      if (txDoc.status !== 'paid') {
        txDoc.status = 'paid';
        txDoc.paidAt = new Date();
        txDoc.settledAt = new Date();
        txDoc.errorCode = undefined;
        txDoc.errorMessage = undefined;
        txDoc.meta = {
          ...(isRecord(txDoc.meta) ? txDoc.meta : {}),
          settledAt: new Date(),
          settlePayload: settleResult.raw,
        };
        await txDoc.save({ session });
      }

      await updateInvoicePaymentContext(
        invoice,
        'torob',
        {
          transactionId: txDoc._id.toString(),
          authority: txDoc.authority ?? undefined,
          refId: txDoc.refId ?? undefined,
          status: 'paid',
          isSettled: true,
          settledAt: new Date(),
          settle: settleResult.raw,
        },
        session,
      );
    };

    if (!supportsMongoTransactions()) {
      await applySettlement();
      return { ok: true };
    }

    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        await applySettlement(session);
      });
    } catch (error) {
      if ((error as { code?: number }).code === 20) {
        await applySettlement();
      } else {
        throw error;
      }
    } finally {
      await session.endSession();
    }

    return { ok: true };
  } catch (error) {
    const settleError = error as { code?: number };
    logErrorLater({
      category: 'payment',
      source: 'torob.settle',
      error,
      metadata: {
        invoiceId,
        transactionId: transaction._id.toString(),
        code: settleError.code,
      },
    });
    await PaymentTransactionModel.updateOne(
      { _id: transaction._id },
      {
        $set: {
          errorCode: settleError.code,
          errorMessage: error instanceof Error ? error.message : 'torob_settle_failed',
          meta: {
            ...(isRecord(transaction.meta) ? transaction.meta : {}),
            settleFailedAt: new Date(),
          },
        },
      },
    ).exec();

    await updateInvoicePaymentContext(invoice, 'torob', {
      status: 'verified',
      isSettled: false,
      lastError: {
        code: settleError.code,
        message: error instanceof Error ? error.message : 'torob_settle_failed',
      },
    });

    return {
      ok: false,
      reason: error instanceof Error ? error.message : 'torob_settle_failed',
      code: settleError.code,
    };
  }
}

async function loadLatestSnappPayTransaction(invoiceId: string) {
  const transaction = await PaymentTransactionModel.findOne({
    invoiceId,
    gateway: 'snapppay',
  })
    .sort({ createdAt: -1 })
    .exec();

  if (!transaction) {
    return { transaction: null, invoice: null, paymentToken: null };
  }

  const invoice = await InvoiceModel.findById(invoiceId).exec();
  const paymentToken = resolvePaymentToken(transaction);
  return { transaction, invoice, paymentToken };
}

export async function updateSnappPayPayment(
  invoiceId: string,
  updateInput?: unknown,
): Promise<SnappPayMutationResult> {
  await connectMongoose();
  const { transaction, invoice, paymentToken } = await loadLatestSnappPayTransaction(invoiceId);

  if (!transaction) return { ok: false, reason: 'transaction_not_found' };
  if (!invoice) return { ok: false, reason: 'invoice_not_found' };
  if (!paymentToken) return { ok: false, reason: 'transaction_payment_token_missing' };
  if (transaction.status !== 'paid') {
    return { ok: false, reason: 'transaction_status_' + transaction.status };
  }

  const currentItemCount = (invoice.lines ?? []).reduce(
    (sum, line) => sum + Math.max(0, Math.floor(line.qty ?? line.requestedQty ?? 1)),
    0,
  );
  if (currentItemCount <= 1) {
    return { ok: false, reason: 'snapppay_update_single_item_only_cancel' };
  }

  const env = getSnappPayEnv();
  const client = getSnappPayClient(env);
  const prepared =
    updateInput === undefined || updateInput === null
      ? {
          ok: true as const,
          payload: buildSnappPayUpdatePayloadFromInvoice(
            invoice,
            await resolveSnappPayLineCategories(invoice),
          ),
        }
      : prepareSnappPayUpdatePayload(updateInput);

  if (!prepared.ok) {
    return { ok: false, reason: prepared.reason };
  }

  const originalAmountRial = tomanToRial(transaction.amount ?? 0);
  if (prepared.payload.amountRial >= originalAmountRial) {
    return { ok: false, reason: 'snapppay_update_amount_not_reduced' };
  }

  const settleReady = await ensureSnappPaySettledForUpdate(client, paymentToken);
  if (!settleReady.ok) {
    return { ok: false, reason: settleReady.reason, code: settleReady.code };
  }

  const currentPaymentData = isRecord(invoice.paymentMethodData) ? invoice.paymentMethodData : {};
  const updateHistory = Array.isArray(currentPaymentData.snappPayUpdateHistory)
    ? currentPaymentData.snappPayUpdateHistory.filter((entry) => isRecord(entry)).slice(-9)
    : [];

  const result = await callSnappPayUpdatePayment(client, {
    paymentToken,
    amountRial: prepared.payload.amountRial,
    discountAmountRial: prepared.payload.discountAmountRial,
    externalSourceAmountRial: prepared.payload.externalSourceAmountRial,
    cartList: prepared.payload.cartList,
  });

  if (!result.ok) {
    await updateInvoicePaymentContext(invoice, 'snapppay', {
      lastError: {
        code: result.code,
        message: 'snapppay_update_failed',
      },
      updateFailedAt: new Date(),
      failedUpdateRequest: prepared.payload.request,
      update: result.raw,
      amountFormula: prepared.payload.amountFormula,
      snappPayUpdateHistory: [
        ...updateHistory,
        {
          at: new Date(),
          status: 'failed',
          request: prepared.payload.request,
          response: result.raw,
          code: result.code,
        },
      ],
    });
    return { ok: false, reason: 'snapppay_update_failed', code: result.code };
  }

  // The ID sent during token creation is the shared merchant/SnappPay reference
  // and must stay stable across every update. Do not replace it with an update
  // response identifier.
  const providerTransactionId =
    resolveSnappPayProviderTransactionId(transaction) ?? result.transactionId ?? undefined;

  await persistSnappPayUpdateToInvoice(invoice, transaction, prepared.payload);

  await updateInvoicePaymentContext(invoice, 'snapppay', {
    status: 'paid',
    lastError: null,
    failedUpdateRequest: null,
    updatedPaymentAt: new Date(),
    providerTransactionId,
    snappPayProviderTransactionId: providerTransactionId,
    updateRequest: prepared.payload.request,
    update: result.raw,
    amountFormula: prepared.payload.amountFormula,
    amount: rialToToman(prepared.payload.amountRial),
    snappPayUpdateHistory: [
      ...updateHistory,
      {
        at: new Date(),
        status: 'success',
        request: prepared.payload.request,
        response: result.raw,
        transactionId: providerTransactionId,
        updateTransactionId: result.transactionId,
      },
    ],
  });

  return { ok: true, transactionId: providerTransactionId };
}

export async function cancelSnappPayPayment(invoiceId: string): Promise<SnappPayMutationResult> {
  await connectMongoose();
  const { transaction, invoice, paymentToken } = await loadLatestSnappPayTransaction(invoiceId);

  if (!transaction) return { ok: false, reason: 'transaction_not_found' };
  if (!invoice) return { ok: false, reason: 'invoice_not_found' };
  if (!paymentToken) return { ok: false, reason: 'transaction_payment_token_missing' };
  if (transaction.status !== 'paid') {
    return { ok: false, reason: `transaction_status_${transaction.status}` };
  }

  const env = getSnappPayEnv();
  const client = getSnappPayClient(env);
  const result = await client.cancelPayment(paymentToken);

  if (!result.ok) {
    await updateInvoicePaymentContext(invoice, 'snapppay', {
      lastError: {
        code: result.code,
        message: 'snapppay_cancel_failed',
      },
      cancelFailedAt: new Date(),
      cancel: result.raw,
    });
    return { ok: false, reason: 'snapppay_cancel_failed', code: result.code };
  }

  await setTransactionStatus(transaction._id.toString(), 'canceled', {
    verifyPayload: {
      ...(isRecord(transaction.verifyPayload) ? transaction.verifyPayload : {}),
      cancel: result.raw,
    },
  });
  await updateInvoicePaymentContext(invoice, 'snapppay', {
    status: 'canceled',
    canceledAt: new Date(),
    cancel: result.raw,
  });
  const statusResult = await updateInvoiceStatus(invoice._id.toString(), 'canceled');
  if (!statusResult.ok) {
    return { ok: false, reason: 'invoice_status_update_failed:' + statusResult.reason };
  }

  return { ok: true, transactionId: result.transactionId };
}

export async function verifyAndFinalize(input: VerifyInput): Promise<VerifyResult> {
  await connectMongoose();

  const query = input.authority
    ? { $or: [{ _id: input.transactionId }, { authority: input.authority }] }
    : { _id: input.transactionId };

  const transaction = await PaymentTransactionModel.findOne(query).exec();
  if (!transaction) {
    throw new Error('transaction_not_found');
  }

  if (transaction.invoiceId.toString() !== input.invoiceId) {
    throw new Error('transaction_invoice_mismatch');
  }

  const invoice = await InvoiceModel.findById(transaction.invoiceId).exec();
  if (!invoice) {
    throw new Error('invoice_not_found');
  }

  const finalizationPending =
    isRecord(transaction.meta) && transaction.meta.invoiceFinalizationPending === true;
  if (
    finalizationPending &&
    ['paid', 'verified'].includes(transaction.status) &&
    invoice.status !== 'paid'
  ) {
    const statusResult = await updateInvoiceStatus(invoice._id.toString(), 'paid');
    if (!statusResult.ok) {
      throw new Error(`invoice_status_update_failed:${statusResult.reason}`);
    }
    await PaymentTransactionModel.updateOne(
      { _id: transaction._id },
      { $unset: { 'meta.invoiceFinalizationPending': 1 } },
    ).exec();
    invoice.status = 'paid';
  }

  if (transaction.status === 'paid') {
    return {
      ok: true,
      code: 100,
      refId:
        (transaction.gateway === 'snapppay'
          ? resolveSnappPayProviderTransactionId(transaction)
          : undefined) ??
        transaction.refId ??
        undefined,
    };
  }

  if (transaction.gateway === 'torob' && transaction.status === 'verified') {
    return {
      ok: true,
      code: 100,
      refId: transaction.refId ?? undefined,
    };
  }

  if (transaction.gateway === 'snapppay' && transaction.status === 'verified') {
    return {
      ok: true,
      code: 100,
      refId: resolveSnappPayProviderTransactionId(transaction) ?? transaction.refId ?? undefined,
    };
  }

  if (!['requested', 'redirected'].includes(transaction.status)) {
    return {
      ok: false,
      code: transaction.errorCode ?? 0,
      refId: transaction.refId ?? undefined,
      message: transaction.errorMessage ?? `transaction_status_${transaction.status}`,
    };
  }

  // A valid callback may arrive after the pending-invoice expiry sweep. The
  // canceled -> paid transition safely re-reserves stock or fails closed when
  // stock is no longer available, so verification must still be attempted.
  ensureInvoicePayable(invoice, transaction.amount, { allowCanceled: true });

  if (transaction.gateway === 'torob') {
    const paymentToken = resolveTorobPaymentToken(transaction);
    if (!paymentToken) {
      throw new Error('transaction_payment_token_missing');
    }

    const env = getTorobEnv();
    const client = getTorobClient(env);
    if (input.torobAmountRial !== undefined) {
      if (!Number.isInteger(input.torobAmountRial) || input.torobAmountRial <= 0) {
        throw new Error('torob_amount_invalid');
      }
      if (input.torobAmountRial !== tomanToRial(transaction.amount)) {
        throw new Error('torob_amount_mismatch');
      }
    }
    const verifyResult = await client.verifyPayment(paymentToken);
    if (!verifyResult.ok) {
      await setTransactionStatus(transaction._id.toString(), 'failed', {
        verifyPayload: verifyResult.raw,
        errorCode: verifyResult.code,
        errorMessage: 'torob_verify_failed',
      });
      await updateInvoicePaymentContext(invoice, transaction.gateway, {
        status: 'failed',
        verify: verifyResult.raw,
        lastError: {
          code: verifyResult.code,
          message: 'torob_verify_failed',
        },
      });
      return {
        ok: false,
        code: verifyResult.code ?? 0,
        message: 'torob_verify_failed',
      };
    }

    const refId = verifyResult.transactionId ?? transaction.refId;
    await finalizeVerifiedTorobPayment(transaction, invoice, refId ?? undefined, verifyResult.raw);

    return {
      ok: true,
      code: 100,
      refId: refId ?? undefined,
    };
  }

  if (transaction.gateway === 'snapppay') {
    const paymentToken = resolvePaymentToken(transaction);
    if (!paymentToken) {
      throw new Error('transaction_payment_token_missing');
    }

    const callbackState = input.snapppay?.state?.toUpperCase();
    if (callbackState && callbackState !== 'OK') {
      await setTransactionStatus(transaction._id.toString(), 'failed', {
        errorMessage: `snapppay_gateway_status_${callbackState}`,
      });
      await updateInvoicePaymentContext(invoice, transaction.gateway, {
        status: 'failed',
        lastError: {
          message: `snapppay_gateway_status_${callbackState}`,
        },
      });
      return {
        ok: false,
        code: 0,
        message: `snapppay_gateway_status_${callbackState}`,
      };
    }

    const callbackAmount = input.snapppay?.amount ? Number(input.snapppay.amount) : undefined;
    if (
      Number.isFinite(callbackAmount) &&
      callbackAmount !== undefined &&
      callbackAmount !== tomanToRial(transaction.amount)
    ) {
      throw new Error('snapppay_amount_mismatch');
    }

    const env = getSnappPayEnv();
    const client = getSnappPayClient(env);
    const verifyAttempt = await verifySnappPayWithStatusFallback(client, paymentToken);
    if (!verifyAttempt.ok) {
      const { verifyResult, statusResult } = verifyAttempt;
      if (!isSnappPayVerifiedStatus(statusResult?.status)) {
        await setTransactionStatus(transaction._id.toString(), 'failed', {
          verifyPayload: {
            verify: verifyResult.raw,
            status: statusResult?.raw,
          },
          errorCode: verifyResult.code ?? statusResult?.code,
          errorMessage: 'snapppay_verify_failed',
        });
        await updateInvoicePaymentContext(invoice, transaction.gateway, {
          status: 'failed',
          verify: verifyResult.raw,
          statusCheck: statusResult?.raw,
          lastError: {
            code: verifyResult.code ?? statusResult?.code,
            message: 'snapppay_verify_failed',
          },
        });
        return {
          ok: false,
          code: verifyResult.code ?? statusResult?.code ?? 0,
          message: 'snapppay_verify_failed',
        };
      }
    }

    const settleAttempt = await settleSnappPayWithStatusFallback(client, paymentToken);
    if (!settleAttempt.ok) {
      const { settleResult, statusResult, retrySettleResult } = settleAttempt;
      if (!isSnappPaySettledStatus(statusResult?.status)) {
        await setTransactionStatus(transaction._id.toString(), 'verified', {
          verifyPayload: {
            verify: verifyAttempt.verifyResult.raw,
            settle: settleResult.raw,
            status: statusResult?.raw,
            retrySettle: retrySettleResult?.raw,
          },
          errorCode: settleResult.code ?? statusResult?.code,
          errorMessage: 'snapppay_settle_failed',
        });
        await updateInvoicePaymentContext(invoice, transaction.gateway, {
          status: 'verified',
          isSettled: false,
          verify: verifyAttempt.verifyResult.raw,
          settle: settleResult.raw,
          statusCheck: statusResult?.raw,
          retrySettle: retrySettleResult?.raw,
          lastError: {
            code: settleResult.code ?? statusResult?.code,
            message: 'snapppay_settle_failed',
          },
        });
        return {
          ok: false,
          code: settleResult.code ?? statusResult?.code ?? 0,
          message: 'snapppay_settle_failed',
        };
      }
    }

    const providerTransactionId = resolveSnappPayProviderTransactionId(transaction);
    const refId =
      settleAttempt.settleResult.transactionId ??
      settleAttempt.retrySettleResult?.transactionId ??
      verifyAttempt.verifyResult.transactionId ??
      transaction.refId ??
      providerTransactionId;
    await finalizeSuccessfulPayment(transaction, invoice, refId ?? undefined, {
      verify: verifyAttempt.verifyResult.raw,
      settle: settleAttempt.settleResult.raw,
      verifyStatus: verifyAttempt.statusResult?.raw,
      settleStatus: settleAttempt.statusResult?.raw,
      retrySettle: settleAttempt.retrySettleResult?.raw,
    });

    await updateInvoicePaymentContext(invoice, transaction.gateway, {
      status: 'paid',
      isSettled: true,
      settledAt: new Date(),
      settle: settleAttempt.settleResult.raw,
      settleStatus: settleAttempt.statusResult?.raw,
      retrySettle: settleAttempt.retrySettleResult?.raw,
      ...(providerTransactionId ? { providerTransactionId } : {}),
    });

    return {
      ok: true,
      code: 100,
      refId: providerTransactionId ?? refId ?? undefined,
    };
  }

  if (transaction.gateway === 'azkivam') {
    const ticketId = resolveAzkivamTicketId(transaction);
    if (!ticketId) {
      throw new Error('transaction_ticket_id_missing');
    }

    const env = getAzkivamEnv();
    const client = getAzkivamClient(env);
    const verifyResult = await client.verifyTicket(ticketId);
    if (verifyResult.ok) {
      await finalizeSuccessfulPayment(
        transaction,
        invoice,
        verifyResult.ticketId ?? transaction.refId ?? ticketId,
        verifyResult.raw,
      );
      return {
        ok: true,
        code: 100,
        refId: verifyResult.ticketId ?? ticketId,
      };
    }

    await setTransactionStatus(transaction._id.toString(), 'failed', {
      verifyPayload: verifyResult.raw,
      errorCode: verifyResult.code,
      errorMessage: `azkivam_verification_failed_${verifyResult.code}`,
    });

    await updateInvoicePaymentContext(invoice, transaction.gateway, {
      status: 'failed',
      verify: verifyResult.raw,
      lastError: {
        code: verifyResult.code,
        message: `azkivam_verification_failed_${verifyResult.code}`,
      },
    });

    return {
      ok: false,
      code: verifyResult.code,
      message: `azkivam_verification_failed_${verifyResult.code}`,
    };
  }

  if (transaction.gateway === 'digipay') {
    const providerId = input.digipay?.providerId ?? resolveDigipayProviderId(transaction);
    const trackingCode = input.digipay?.trackingCode;
    const callbackResult = input.digipay?.result?.toUpperCase();

    if (callbackResult && callbackResult !== 'SUCCESS') {
      await setTransactionStatus(transaction._id.toString(), 'failed', {
        errorMessage: `digipay_gateway_status_${callbackResult}`,
      });
      await updateInvoicePaymentContext(invoice, transaction.gateway, {
        status: 'failed',
        lastError: {
          message: `digipay_gateway_status_${callbackResult}`,
        },
      });
      return {
        ok: false,
        code: 0,
        message: `digipay_gateway_status_${callbackResult}`,
      };
    }

    if (!trackingCode) {
      throw new Error('digipay_tracking_code_missing');
    }
    if (!providerId) {
      throw new Error('digipay_provider_id_missing');
    }

    const callbackAmount = input.digipay?.amount ? Number(input.digipay.amount) : undefined;
    if (
      Number.isFinite(callbackAmount) &&
      callbackAmount !== undefined &&
      callbackAmount !== tomanToRial(transaction.amount)
    ) {
      throw new Error('digipay_amount_mismatch');
    }

    const env = getDigipayEnv();
    const client = getDigipayClient(env);
    const verifyResult = await client.verifyPurchase({
      trackingCode,
      providerId,
      type: input.digipay?.type,
    });

    if (verifyResult.ok) {
      await finalizeSuccessfulPayment(
        transaction,
        invoice,
        verifyResult.trackingCode ?? transaction.refId ?? trackingCode,
        verifyResult.raw,
      );
      return {
        ok: true,
        code: 100,
        refId: verifyResult.trackingCode ?? trackingCode,
      };
    }

    await setTransactionStatus(transaction._id.toString(), 'failed', {
      verifyPayload: verifyResult.raw,
      errorCode: verifyResult.code,
      errorMessage: `digipay_verification_failed_${verifyResult.code}`,
    });

    await updateInvoicePaymentContext(invoice, transaction.gateway, {
      status: 'failed',
      verify: verifyResult.raw,
      lastError: {
        code: verifyResult.code,
        message: verifyResult.message ?? `digipay_verification_failed_${verifyResult.code}`,
      },
    });

    return {
      ok: false,
      code: verifyResult.code,
      message: verifyResult.message ?? `digipay_verification_failed_${verifyResult.code}`,
    };
  }

  if (transaction.gateway === 'bajetpay') {
    const referenceId = input.bajetpay?.referenceId ?? transaction.authority;
    if (!referenceId) throw new Error('bajetpay_reference_id_missing');
    const verifyResult = await getBajetPayClient(getBajetPayEnv()).verify(referenceId);
    if (verifyResult.ok) {
      await finalizeSuccessfulPayment(
        transaction,
        invoice,
        verifyResult.referenceId ?? referenceId,
        verifyResult.raw,
      );
      return { ok: true, code: 100, refId: verifyResult.referenceId ?? referenceId };
    }
    await setTransactionStatus(transaction._id.toString(), 'failed', {
      verifyPayload: verifyResult.raw,
      errorCode: verifyResult.code,
      errorMessage: verifyResult.message ?? `bajetpay_verification_failed_${verifyResult.code}`,
    });
    await updateInvoicePaymentContext(invoice, transaction.gateway, {
      status: 'failed',
      verify: verifyResult.raw,
      lastError: {
        code: verifyResult.code,
        message: verifyResult.message ?? `bajetpay_verification_failed_${verifyResult.code}`,
      },
    });
    return {
      ok: false,
      code: verifyResult.code,
      message: verifyResult.message ?? `bajetpay_verification_failed_${verifyResult.code}`,
    };
  }

  const env = getZarinpalEnv();
  const client = getZarinpalClient(env);
  if (!transaction.authority && input.authority) {
    transaction.authority = input.authority;
    await transaction.save();
  }

  const authority = transaction.authority;
  if (!authority) {
    throw new Error('transaction_authority_missing');
  }

  const verifyResult = await client.verifyPayment({ authority, amount: transaction.amount });
  if (verifyResult.ok || verifyResult.code === 101) {
    await finalizeSuccessfulPayment(
      transaction,
      invoice,
      verifyResult.refId ?? transaction.refId,
      verifyResult.raw,
    );
    return {
      ok: true,
      code: verifyResult.code === 101 ? 101 : 100,
      refId: verifyResult.refId ?? transaction.refId ?? undefined,
    };
  }

  await setTransactionStatus(transaction._id.toString(), 'failed', {
    verifyPayload: verifyResult.raw,
    errorCode: verifyResult.code,
    errorMessage: `verification_failed_${verifyResult.code}`,
  });

  await updateInvoicePaymentContext(invoice, transaction.gateway, {
    status: 'failed',
    verify: verifyResult.raw,
    lastError: {
      code: verifyResult.code,
      message: `verification_failed_${verifyResult.code}`,
    },
  });

  return {
    ok: false,
    code: verifyResult.code,
    message: `verification_failed_${verifyResult.code}`,
  };
}

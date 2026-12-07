'use server';

import { cookies } from 'next/headers';
import { z } from 'zod';

import { AUTH_COOKIE_NAME, verifyJwt } from '@/lib/auth';
import { connectMongoose } from '@/lib/mongoose';
import UserModel from '@/business/model-access/User';
import {
  previewInvoice,
  createInvoice,
  updateInvoiceStatus,
  latestAddressSnapshotForUser,
  type AddressInput,
  type InvoicePricingInput,
} from '@/services/orders/invoiceService';
import {
  checkSnappPayEligibilityForAmount,
  checkTorobPayEligibilityForAmount,
  createPaymentForInvoice,
  type PaymentGateway,
} from '@/services/payments/paymentService';
import {
  getVisiblePaymentGateways,
  isPaymentGatewayEnabled,
} from '@/services/payments/paymentGatewayControls';
import {
  checkInvoiceInventoryAvailability,
  type InvoiceInventoryPreflightItem,
} from '@/services/orders/invoice-inventory';
import { evaluateOfferForCartLines } from '@/services/orders/invoice-pricing';
import {
  describeOfferRejection,
  describeOfferRestrictions,
  formatTomanFa,
} from '@/services/orders/offer-messages';
import type { InvoiceDocument } from '@/business/model-access/orders/Invoice';
import { normalizeIranMobile } from '@/utils/iran-mobile';
import { getVariantAvailability } from '@/services/inventory/cart-availability';

const cartLineSchema = z.object({
  productId: z.string().min(1),
  productSlug: z.string().optional(),
  title: z.string(),
  variantId: z.string().min(1),
  sku: z.string().min(1),
  priceModel: z.enum(['fixed', 'per_unit']),
  unitOfMeasure: z.string().optional(),
  qty: z.number().optional(),
  requestedQty: z.number().optional(),
  requestedUnit: z.string().optional(),
  unitPriceBase: z.number().nonnegative(),
  variantOfferAmount: z.number().optional(),
  mediaThumbId: z.string().optional(),
  attributesSummary: z.string().optional(),
  weightGramsPerUnit: z.number().optional(),
});

const cartAddressSchema = z.object({
  fname: z.string().optional(),
  lname: z.string().optional(),
  phone: z.string().optional(),
  state: z.string().optional(),
  city: z.string().optional(),
  address: z.string().optional(),
  postalCode: z.string().optional(),
});

const shippingPaymentSchema = z.enum(['online', 'on_delivery']);
const attributionSchema = z.object({
  campaign: z.string().trim().max(160).optional(),
  source: z.string().trim().max(120).optional(),
  medium: z.string().trim().max(120).optional(),
});

const cartStateSchema = z.object({
  lines: z.array(cartLineSchema),
  savedLines: z.array(cartLineSchema).optional().default([]),
  offerCode: z.string().nullable().optional(),
  transportId: z.string().nullable().optional(),
  address: cartAddressSchema.nullable().optional(),
  shippingPaymentMethod: shippingPaymentSchema.default('online'),
  attribution: attributionSchema.optional(),
});

type CartStateInput = z.infer<typeof cartStateSchema>;

type Estimate = {
  subtotal: number;
  discount: number;
};

type PricingTotals = {
  subtotal: number;
  discountTotal: number;
  shippingTotal: number;
  grandTotal: number;
};

type PriceCartSuccess = {
  status: 'success';
  estimate: Estimate;
  totals: PricingTotals;
  offer?: {
    code: string;
    discount: number;
  };
  shipping: {
    transportId: string;
    transportName: string;
    price: number;
    chargedPrice: number;
    deferredPrice: number;
    paymentMethod: z.infer<typeof shippingPaymentSchema>;
    rowLabel?: string;
    eta?: { minDays: number; maxDays: number; rangeLabel: string; dateLabel: string };
  };
};

export type PriceCartResult =
  | { status: 'empty'; estimate: Estimate }
  | { status: 'incomplete'; estimate: Estimate; message?: string }
  | PriceCartSuccess
  | { status: 'error'; estimate: Estimate; message: string };

export type CheckoutResult =
  | { ok: true; redirectTo: string; redirectDelayMs?: number }
  | { ok: false; error: string; authRequired?: boolean };

export type CartAvailabilityRow = {
  variantId: string;
  available: number;
  frozen: boolean;
  sellable: boolean;
};

export type CartReconciliationResult =
  | { ok: true; unavailableVariantIds: string[] }
  | { ok: false };

export type CheckoutInventoryPreflightIssue = {
  variantId: string;
  title: string;
  requestedQuantity: number;
  availableQuantity: number;
  unitLabel: string;
  message: string;
};

export type CheckoutInventoryPreflightResult =
  | { ok: true }
  | {
      ok: false;
      error: string;
      unavailableCount?: number;
      issues?: CheckoutInventoryPreflightIssue[];
    };

export type SnappPayEligibilityResult = {
  enabled: boolean;
  title?: string;
  description?: string;
  reason?: string;
};

export type TorobPayEligibilityResult = {
  enabled: boolean;
  title?: string;
  description?: string;
  reason?: string;
};

export type OfferCodeCheckResult =
  | { status: 'idle' }
  | {
      status: 'applied';
      code: string;
      /** Empty for a free-shipping code, which discounts the carrier fee instead. */
      discountLabel: string;
      transportFree: boolean;
      restrictions: string[];
    }
  | {
      status: 'rejected';
      code: string;
      message: string;
      hint?: string;
      restrictions: string[];
    }
  | { status: 'error'; message: string };

function hasPersianText(value: string): boolean {
  return /[\u0600-\u06FF]/.test(value);
}

function translateCartError(raw: string | null | undefined, fallback: string): string {
  const message = raw?.trim();
  if (!message) return fallback;
  if (hasPersianText(message)) return message;

  const lower = message.toLowerCase();

  if (lower === 'auth_required' || lower.includes('authentication required')) {
    return 'برای ادامه، لطفاً وارد حساب کاربری شوید.';
  }
  if (lower.includes('invoice_user_required')) {
    return 'برای نهایی‌کردن سفارش، شماره موبایل معتبر وارد کنید یا وارد حساب کاربری شوید.';
  }
  if (lower.includes('insufficient inventory') || lower.includes('insufficient_inventory')) {
    return 'موجودی بعضی از کالاهای سبد خرید کافی نیست. لطفاً تعداد را اصلاح کنید.';
  }
  if (lower.includes('cart_lines_invalid')) {
    return 'تعداد اقلام سبد خرید نامعتبر است.';
  }
  if (lower.includes('transport_required')) {
    return 'لطفاً روش ارسال را انتخاب کنید.';
  }
  if (lower.includes('address_required')) {
    return 'لطفاً اطلاعات آدرس را تکمیل کنید.';
  }
  if (lower.includes('guest_phone_invalid')) {
    return 'برای خرید مهمان، شماره موبایل معتبر وارد کنید.';
  }
  if (lower.includes('guest_user_create_failed')) {
    return 'ایجاد حساب مهمان موقت ناموفق بود. لطفاً دوباره تلاش کنید.';
  }
  if (lower.includes('product') && lower.includes('not found')) {
    return 'محصول انتخاب‌شده یافت نشد.';
  }
  if (lower.includes('variant') && lower.includes('not found')) {
    return 'تنوع انتخاب‌شده یافت نشد.';
  }
  if (lower.includes('is not active')) {
    return 'تنوع انتخاب‌شده فعال نیست.';
  }
  if (lower.includes('quantity required for fixed price variant')) {
    return 'تعداد برای این کالا معتبر نیست.';
  }
  if (lower.includes('requestedqty required for per-unit variants')) {
    return 'مقدار درخواستی برای این کالا معتبر نیست.';
  }
  if (
    lower.includes('invalid inventory quantity') ||
    lower.includes('invalid requested inventory quantity') ||
    lower.includes('invalid inventory unit conversion')
  ) {
    return 'مقدار سفارش با واحد موجودی این کالا سازگار نیست.';
  }
  if (lower.includes('per-unit pricing requires unitofmeasure on variant')) {
    return 'واحد اندازه‌گیری این کالا نامعتبر است.';
  }
  if (lower.includes('at least one line required')) {
    return 'سبد خرید شما خالی است.';
  }
  if (lower.startsWith('offer invalid:')) {
    // The reason codes here are exactly what `validateForCart` returns — the
    // discount panel shows the detailed version of the same verdict (with the
    // minimum amount and how far short the cart is).
    const reason = lower.split(':')[1]?.trim();
    const { message, hint } = describeOfferRejection(reason);
    return hint ? `${message} ${hint}` : message;
  }
  if (lower.startsWith('offer redemption failed:')) {
    const reason = lower.split(':')[1]?.trim();
    const { message, hint } = describeOfferRejection(reason);
    return hint ? `${message} ${hint}` : message;
  }
  if (lower.startsWith('transport quote failed:')) {
    const reason = lower.split(':')[1]?.trim();
    if (reason === 'transport_not_found' || reason === 'not_found')
      return 'روش ارسال انتخاب‌شده معتبر نیست.';
    if (reason === 'inactive') return 'روش ارسال انتخاب‌شده در حال حاضر فعال نیست.';
    if (reason === 'out_of_range') return 'برای این آدرس، روش ارسال انتخاب‌شده قابل استفاده نیست.';
    return 'محاسبه هزینه ارسال با خطا مواجه شد.';
  }
  if (lower.includes('invoice creation failed')) {
    return 'ثبت سفارش با خطا مواجه شد.';
  }
  if (lower.includes('zarinpal_merchant_id is not configured')) {
    return 'تنظیمات درگاه پرداخت کامل نیست. لطفاً با پشتیبانی تماس بگیرید.';
  }
  if (lower.includes('torobpay credentials are not configured')) {
    return 'تنظیمات درگاه ترب‌پی کامل نیست. لطفاً با پشتیبانی تماس بگیرید.';
  }
  if (lower.includes('azkivam credentials are not configured')) {
    return 'تنظیمات درگاه ازکی‌وام کامل نیست. لطفاً با پشتیبانی تماس بگیرید.';
  }
  if (lower.includes('digipay credentials are not configured')) {
    return 'تنظیمات درگاه دیجی‌پی کامل نیست. لطفاً با پشتیبانی تماس بگیرید.';
  }
  if (lower.includes('snapppay credentials are not configured')) {
    return 'تنظیمات درگاه اسنپ‌پی کامل نیست. لطفاً با پشتیبانی تماس بگیرید.';
  }
  if (lower.includes('invoice_not_found')) {
    return 'سفارش یافت نشد.';
  }
  if (lower.includes('invoice_already_paid')) {
    return 'این سفارش قبلاً پرداخت شده است.';
  }
  if (lower.includes('invoice_not_payable')) {
    return 'این سفارش لغو یا بسته شده و دیگر قابل پرداخت نیست.';
  }
  if (
    lower.includes('invoice_inventory_finalization_pending') ||
    lower.includes('invoice_inventory_not_applied')
  ) {
    return 'ثبت موجودی سفارش کامل نشده است؛ لطفاً کمی بعد دوباره تلاش کنید.';
  }
  if (lower.includes('invoice_amount_mismatch')) {
    return 'مبلغ سفارش تغییر کرده است. لطفاً دوباره تلاش کنید.';
  }
  if (lower.includes('invoice_user_mismatch')) {
    return 'این سفارش متعلق به حساب کاربری شما نیست.';
  }
  if (lower.includes('invoice_status_update_failed')) {
    return 'پرداخت انجام شد اما به‌روزرسانی وضعیت سفارش ناموفق بود. لطفاً با پشتیبانی تماس بگیرید.';
  }
  if (lower.includes('transaction_not_found') || lower.includes('transaction_')) {
    return 'تراکنش پرداخت با خطا مواجه شد. لطفاً دوباره تلاش کنید.';
  }
  if (lower.includes('azkivam_verification_failed_')) {
    return 'تایید پرداخت ازکی‌وام ناموفق بود. در صورت کسر مبلغ با پشتیبانی تماس بگیرید.';
  }
  if (lower.includes('digipay_verification_failed_') || lower.includes('digipay_')) {
    return 'تایید پرداخت دیجی‌پی ناموفق بود. در صورت کسر مبلغ با پشتیبانی تماس بگیرید.';
  }
  if (lower.includes('snapppay_settle_failed')) {
    return 'پرداخت اسنپ‌پی تایید شد اما نهایی‌سازی آن ناموفق بود. لطفاً با پشتیبانی تماس بگیرید.';
  }
  if (lower.includes('snapppay_verify_failed') || lower.includes('snapppay_')) {
    return 'تایید پرداخت اسنپ‌پی ناموفق بود. در صورت کسر مبلغ با پشتیبانی تماس بگیرید.';
  }
  if (lower.includes('verification_failed_') || lower.includes('verify_failed')) {
    return 'تایید پرداخت ناموفق بود. در صورت کسر مبلغ با پشتیبانی تماس بگیرید.';
  }

  return fallback;
}

function computeEstimate(lines: CartStateInput['lines']): Estimate {
  return lines.reduce(
    (acc, line) => {
      const quantity =
        line.priceModel === 'per_unit'
          ? Math.max(0, line.requestedQty ?? 0)
          : Math.max(0, Math.floor(line.qty ?? 0));
      const base = (line.unitPriceBase ?? 0) * quantity;
      const discount = (line.variantOfferAmount ?? 0) * quantity;
      acc.subtotal += base - discount;
      acc.discount += discount;
      return acc;
    },
    { subtotal: 0, discount: 0 },
  );
}

function normalizeLines(lines: CartStateInput['lines']) {
  return lines
    .map((line) => {
      if (line.priceModel === 'per_unit') {
        const qty = line.requestedQty ?? 0;
        if (qty <= 0) return null;
        return {
          productId: line.productId,
          variantId: line.variantId,
          requestedQty: qty,
          requestedUnit: line.requestedUnit ?? line.unitOfMeasure,
        };
      }
      const qty = Math.floor(line.qty ?? 0);
      if (qty <= 0) return null;
      return {
        productId: line.productId,
        variantId: line.variantId,
        qty,
      };
    })
    .filter(Boolean) as Array<{
    productId: string;
    variantId: string;
    qty?: number;
    requestedQty?: number;
    requestedUnit?: string;
  }>;
}

function isAddressComplete(address: CartStateInput['address']): address is {
  fname: string;
  lname: string;
  phone: string;
  state?: string;
  city?: string;
  address?: string;
  postalCode: string;
} {
  if (!address) return false;
  const { fname, lname, phone, state, city, address: addr, postalCode } = address;
  return Boolean(
    fname?.trim() &&
    lname?.trim() &&
    phone?.trim() &&
    state?.trim() &&
    city?.trim() &&
    addr?.trim() &&
    /^\d{10}$/.test(postalCode?.trim() ?? ''),
  );
}

function normalizeAddress(address: CartStateInput['address']) {
  if (!address) return undefined;
  const { fname, lname, phone, state, city, address: addr, postalCode } = address;
  return {
    fname: fname?.trim() ?? '',
    lname: lname?.trim() ?? '',
    phone: phone?.trim() ?? '',
    state: state?.trim() || undefined,
    city: city?.trim() || undefined,
    address: addr?.trim() || undefined,
    postalCode: postalCode?.trim() || undefined,
  };
}

function checkoutIncompleteMessage(input: { hasTransport: boolean; hasAddress: boolean }): string {
  if (!input.hasAddress && !input.hasTransport) {
    return 'آدرس و روش ارسال را انتخاب کنید.';
  }
  if (!input.hasAddress) {
    return 'اطلاعات آدرس را کامل کنید.';
  }
  return 'روش ارسال را انتخاب کنید.';
}

async function getAuthUserId(): Promise<string | null> {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const payload = verifyJwt(token);
    return payload.sub;
  } catch {
    return null;
  }
}

async function requireAuthUserId(): Promise<string> {
  const userId = await getAuthUserId();
  if (!userId) {
    throw new Error('auth_required');
  }
  return userId;
}

function normalizeGuestPhoneToE164(raw: string | null | undefined): string | null {
  const normalized = normalizeIranMobile(String(raw ?? ''));
  if (!normalized) return null;
  return `+98${normalized.slice(1)}`;
}

async function resolveOfferPreviewUserId(
  address: CartStateInput['address'],
): Promise<string | undefined> {
  const authUserId = await getAuthUserId();
  if (authUserId) return authUserId;

  const guestPhone = normalizeGuestPhoneToE164(address?.phone);
  if (!guestPhone) return undefined;

  const user = await UserModel.findOne({ phone: guestPhone }, { _id: 1 }).lean();
  return user?._id?.toString();
}

async function resolveCheckoutUser(
  address: CartStateInput['address'],
): Promise<{ userId: string; guest: boolean }> {
  const authUserId = await getAuthUserId();
  if (authUserId) {
    return { userId: authUserId, guest: false };
  }

  const guestPhone = normalizeGuestPhoneToE164(address?.phone);
  if (!guestPhone) {
    throw new Error('guest_phone_invalid');
  }

  const trimmedFname = address?.fname?.trim() || undefined;
  const trimmedLname = address?.lname?.trim() || undefined;
  const trimmedState = address?.state?.trim() || undefined;
  const trimmedCity = address?.city?.trim() || undefined;
  const trimmedAddress = address?.address?.trim() || undefined;

  const user = await UserModel.findOneAndUpdate(
    { phone: guestPhone },
    {
      $setOnInsert: {
        phone: guestPhone,
        fname: trimmedFname,
        lname: trimmedLname,
        state: trimmedState,
        city: trimmedCity,
        address: trimmedAddress,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  ).exec();

  if (!user) {
    throw new Error('guest_user_create_failed');
  }

  const patch: Record<string, string> = {};
  if (trimmedFname && !user.fname) patch.fname = trimmedFname;
  if (trimmedLname && !user.lname) patch.lname = trimmedLname;
  if (trimmedState && !user.state) patch.state = trimmedState;
  if (trimmedCity && !user.city) patch.city = trimmedCity;
  if (trimmedAddress && !user.address) patch.address = trimmedAddress;
  if (Object.keys(patch).length > 0) {
    await UserModel.updateOne({ _id: user._id }, { $set: patch }).exec();
  }

  return { userId: user._id.toString(), guest: true };
}

async function buildCheckoutInvoiceInput(parsed: CartStateInput): Promise<{
  invoiceInput: InvoicePricingInput;
  normalizedLines: ReturnType<typeof normalizeLines>;
}> {
  const normalizedLines = normalizeLines(parsed.lines);
  if (normalizedLines.length === 0) {
    throw new Error('cart_lines_invalid');
  }

  if (!parsed.transportId) {
    throw new Error('transport_required');
  }

  if (!isAddressComplete(parsed.address)) {
    throw new Error('address_required');
  }

  const { userId } = await resolveCheckoutUser(parsed.address);
  return {
    normalizedLines,
    invoiceInput: {
      userId,
      lines: normalizedLines,
      hasSavedCartRecovery: parsed.savedLines.length > 0,
      transportId: parsed.transportId,
      address: normalizeAddress(parsed.address)!,
      offerCode: parsed.offerCode?.trim() ? parsed.offerCode.trim().toUpperCase() : undefined,
      shippingPaymentMethod: parsed.shippingPaymentMethod,
      attribution: parsed.attribution,
    },
  };
}

// Prefill checkout for returning customers: the address they last ordered
// with, or null when logged out / no completed orders yet.
export async function loadSavedAddressAction(): Promise<AddressInput | null> {
  const userId = await getAuthUserId();
  if (!userId) return null;
  try {
    return await latestAddressSnapshotForUser(userId);
  } catch (error) {
    console.error('loadSavedAddressAction failed', error);
    return null;
  }
}

export async function priceCartAction(rawState: CartStateInput): Promise<PriceCartResult> {
  const parsed = cartStateSchema.parse(rawState);

  const estimate = computeEstimate(parsed.lines);

  if (parsed.lines.length === 0) {
    return { status: 'empty', estimate };
  }

  const normalizedLines = normalizeLines(parsed.lines);
  if (normalizedLines.length === 0) {
    return { status: 'empty', estimate };
  }

  const hasTransport = Boolean(parsed.transportId);
  const hasAddress = isAddressComplete(parsed.address);
  if (!hasTransport || !hasAddress) {
    return {
      status: 'incomplete',
      estimate,
      message: checkoutIncompleteMessage({ hasTransport, hasAddress }),
    };
  }
  const transportId = parsed.transportId!;

  let userId: string | undefined;
  try {
    await connectMongoose();
    userId = (await getAuthUserId()) ?? undefined;
  } catch (error) {
    const message = translateCartError(
      error instanceof Error ? error.message : null,
      'خطا در آماده‌سازی محاسبه سفارش.',
    );
    return {
      status: 'error',
      estimate,
      message,
    };
  }

  const invoiceInput: InvoicePricingInput = {
    userId,
    lines: normalizedLines,
    hasSavedCartRecovery: parsed.savedLines.length > 0,
    transportId,
    address: normalizeAddress(parsed.address)!,
    offerCode: parsed.offerCode?.trim() ? parsed.offerCode.trim().toUpperCase() : undefined,
    shippingPaymentMethod: parsed.shippingPaymentMethod,
  };

  try {
    const pricing = await previewInvoice(invoiceInput);
    return {
      status: 'success',
      estimate,
      totals: {
        subtotal: pricing.subtotal,
        discountTotal: pricing.discountTotal,
        shippingTotal: pricing.shippingTotal,
        grandTotal: pricing.grandTotal,
      },
      offer: pricing.offer
        ? {
            code: pricing.offer.code,
            discount: pricing.offer.discount,
          }
        : undefined,
      shipping: {
        transportId: pricing.shipping.transportId.toString(),
        transportName: pricing.shipping.transportName,
        price: pricing.shipping.price,
        chargedPrice: pricing.shipping.chargedPrice,
        deferredPrice: pricing.shipping.deferredPrice,
        paymentMethod: pricing.shipping.paymentMethod,
        rowLabel: pricing.shipping.rowLabel,
        eta: pricing.shipping.eta,
      },
    } satisfies PriceCartSuccess;
  } catch (error) {
    console.error('priceCartAction failed', error);
    const message = translateCartError(
      error instanceof Error ? error.message : null,
      'خطا در محاسبه مبلغ سفارش',
    );
    return {
      status: 'error',
      estimate,
      message,
    };
  }
}

/**
 * Judge the cart's discount code on its own, independently of pricing.
 * `priceCartAction` stays silent until an address and a carrier exist, but the
 * customer types the code long before that — and a code that is turned down has
 * to name the rule it missed (minimum spend, expiry, first order only…) instead
 * of failing as "کد تخفیف معتبر نیست".
 */
export async function checkOfferCodeAction(
  rawState: CartStateInput,
): Promise<OfferCodeCheckResult> {
  const parsed = cartStateSchema.parse(rawState);
  const code = parsed.offerCode?.trim().toUpperCase();
  if (!code) {
    return { status: 'idle' };
  }

  const normalizedLines = normalizeLines(parsed.lines);
  if (normalizedLines.length === 0) {
    return { status: 'idle' };
  }

  try {
    await connectMongoose();
    const userId = await resolveOfferPreviewUserId(parsed.address);
    const result = await evaluateOfferForCartLines({
      code,
      lines: normalizedLines,
      userId,
      hasSavedCartRecovery: parsed.savedLines.length > 0,
    });
    const restrictions = describeOfferRestrictions(result.restrictions);

    if (!result.ok) {
      const { message, hint } = describeOfferRejection(result.reason, {
        restrictions: result.restrictions,
        subtotal: result.subtotal,
      });
      return { status: 'rejected', code, message, hint, restrictions };
    }

    return {
      status: 'applied',
      code,
      discountLabel: result.discountToman > 0 ? formatTomanFa(result.discountToman) : '',
      transportFree: result.transportFree,
      restrictions,
    };
  } catch (error) {
    console.error('checkOfferCodeAction failed', error);
    return { status: 'error', message: 'بررسی کد تخفیف با خطا مواجه شد. لطفاً دوباره تلاش کنید.' };
  }
}

/**
 * Separate server action to check SnappPay eligibility.
 * Runs independently AFTER priceCartAction so it doesn't block pricing display.
 */
export async function checkSnappPayEligibilityAction(
  amountToman: number,
): Promise<SnappPayEligibilityResult> {
  try {
    await connectMongoose();
    const result = await checkSnappPayEligibilityForAmount(amountToman);
    if (result.enabled) {
      return {
        enabled: true,
        title: result.title,
        description: result.description,
      };
    }
    return { enabled: false, reason: result.reason };
  } catch (error) {
    console.error('checkSnappPayEligibilityAction failed', error);
    return { enabled: false, reason: 'eligibility_failed' };
  }
}

/**
 * TorobPay requires a live eligibility check before its option is shown.
 * The server action keeps provider credentials and the provider response off
 * the browser while the checkout controller gets only display-safe fields.
 */
export async function checkTorobPayEligibilityAction(
  amountToman: number,
): Promise<TorobPayEligibilityResult> {
  try {
    const result = await checkTorobPayEligibilityForAmount(amountToman);
    return {
      enabled: result.enabled,
      title: result.title,
      description: result.description,
      reason: result.enabled ? undefined : result.reason,
    };
  } catch (error) {
    console.error('TorobPay eligibility check failed', error);
    return { enabled: false, reason: 'eligibility_failed' };
  }
}

/**
 * Live sellable stock for the variants sitting in a cart. The cart itself only
 * knows the quantity that was on the page when the item was added, so without
 * this the customer can raise the quantity past what the server can actually
 * ship and only find out at the payment step.
 */
export async function loadCartAvailabilityAction(
  variantIds: string[],
): Promise<CartAvailabilityRow[]> {
  if (variantIds.length === 0) return [];

  try {
    await connectMongoose();
    return await getVariantAvailability(variantIds);
  } catch (error) {
    // Availability is an enhancement over the client-side cap: if it fails the
    // cart keeps working with the old behaviour instead of blocking checkout.
    console.error('loadCartAvailabilityAction failed', error);
    return [];
  }
}

/**
 * Authoritative cart cleanup check.  It deliberately treats a missing variant
 * as unavailable: a deleted variation cannot be purchased and must not remain
 * in a customer's saved browser cart.
 */
export async function reconcileCartAvailabilityAction(
  variantIds: string[],
): Promise<CartReconciliationResult> {
  const ids = Array.from(new Set(variantIds.filter((id) => typeof id === 'string' && id.trim())));
  if (ids.length === 0) return { ok: true, unavailableVariantIds: [] };

  try {
    await connectMongoose();
    const rows = await getVariantAvailability(ids);
    const byId = new Map(rows.map((row) => [row.variantId, row]));
    return {
      ok: true,
      unavailableVariantIds: ids.filter((id) => {
        const row = byId.get(id);
        return !row || !row.sellable || row.available <= 0;
      }),
    };
  } catch (error) {
    // Never empty a cart when the availability service itself is unavailable.
    console.error('reconcileCartAvailabilityAction failed', error);
    return { ok: false };
  }
}

function formatCartQuantity(value: number): string {
  const rounded = Math.round(value * 1000) / 1000;
  return rounded.toLocaleString('fa-IR', { maximumFractionDigits: 3 });
}

/**
 * Turn the raw availability rows into per-item Persian messages the cart can
 * show next to the offending line ("only X left"), instead of the generic
 * "one of your items is out of stock" that forced the customer to guess which.
 */
function buildPreflightIssues(
  parsed: CartStateInput,
  items: InvoiceInventoryPreflightItem[],
): CheckoutInventoryPreflightIssue[] {
  const lineByVariant = new Map(parsed.lines.map((line) => [line.variantId, line]));

  return items
    .filter((item) => !item.ok)
    .map((item) => {
      const line = lineByVariant.get(item.variantId);
      const title = line?.title?.trim() || 'این کالا';
      const unitLabel =
        line?.priceModel === 'per_unit' ? (line.requestedUnit ?? line.unitOfMeasure ?? '') : 'عدد';
      const available = Math.max(0, Number(item.availableQuantity) || 0);

      let message: string;
      if (item.reason === 'inventory_frozen') {
        message = `«${title}»: فروش این کالا موقتاً متوقف شده است. لطفاً آن را از سبد حذف کنید.`;
      } else if (available <= 0) {
        message = `«${title}»: در حال حاضر موجود نیست. لطفاً آن را از سبد حذف کنید.`;
      } else {
        message = `«${title}»: فقط ${formatCartQuantity(available)} ${unitLabel} قابل خرید است.`;
      }

      return {
        variantId: item.variantId,
        title,
        requestedQuantity: Number(item.requestedQuantity) || 0,
        availableQuantity: available,
        unitLabel,
        message,
      };
    });
}

export async function preflightCheckoutInventoryAction(
  rawState: CartStateInput,
): Promise<CheckoutInventoryPreflightResult> {
  const parsed = cartStateSchema.parse(rawState);

  if (parsed.lines.length === 0) {
    return { ok: false, error: 'سبد خرید شما خالی است.' };
  }

  try {
    await connectMongoose();
    const { invoiceInput } = await buildCheckoutInvoiceInput(parsed);
    const pricing = await previewInvoice(invoiceInput);
    const inventory = await checkInvoiceInventoryAvailability(
      pricing.lines as InvoiceDocument['lines'],
    );

    if (inventory.ok) {
      return { ok: true };
    }

    const issues = buildPreflightIssues(parsed, inventory.items);
    return {
      ok: false,
      unavailableCount: issues.length,
      issues,
      error:
        issues.length > 1
          ? `${issues.length} قلم از کالاهای سبد خرید موجودی کافی ندارد. لطفاً تعداد را اصلاح کنید.`
          : (issues[0]?.message ??
            'یکی از کالاهای سبد خرید موجودی کافی ندارد. لطفاً تعداد را اصلاح کنید.'),
    };
  } catch (error) {
    const message = translateCartError(
      error instanceof Error ? error.message : null,
      'خطا در بررسی موجودی سفارش',
    );
    return { ok: false, error: message };
  }
}

export async function checkoutAndPayAction(
  rawState: CartStateInput,
  gateway: PaymentGateway = 'zarinpal',
  checkoutAttemptKey?: string,
): Promise<CheckoutResult> {
  const parsed = cartStateSchema.parse(rawState);

  if (parsed.lines.length === 0) {
    return { ok: false, error: 'سبد خرید شما خالی است.' };
  }

  let userId: string;
  let invoiceInput: InvoicePricingInput;
  try {
    await connectMongoose();
    ({ invoiceInput } = await buildCheckoutInvoiceInput(parsed));
    invoiceInput.checkoutAttemptKey = checkoutAttemptKey?.trim() || undefined;
    userId = invoiceInput.userId!;
  } catch (error) {
    const message = translateCartError(
      error instanceof Error ? error.message : null,
      'خطا در آماده‌سازی سفارش',
    );
    return { ok: false, error: message };
  }

  try {
    if (!(await isPaymentGatewayEnabled(gateway))) {
      return { ok: false, error: 'این درگاه پرداخت در حال حاضر در دسترس نیست.' };
    }

    const pricing = await previewInvoice(invoiceInput);
    // When the customer chose to settle shipping on delivery, the shipping fee is
    // already excluded from `grandTotal` (deferred to delivery). The product amount
    // itself is still paid online here, so we always go through the payment gateway
    // for `grandTotal`; the invoice keeps `shippingPaymentMethod: 'on_delivery'` and
    // `shippingDeferred` so the courier collects only the shipping fee on delivery.
    if (pricing.grandTotal <= 0) {
      return { ok: false, error: 'مبلغ سفارش نامعتبر است.' };
    }
    if (gateway === 'snapppay') {
      const snapppayEligibility = await checkSnappPayEligibilityForAmount(pricing.grandTotal);
      if (!snapppayEligibility.enabled) {
        return { ok: false, error: 'در حال حاضر پرداخت با اسنپ‌پی برای این سفارش فعال نیست.' };
      }
    }
    if (gateway === 'torob') {
      const torobEligibility = await checkTorobPayEligibilityForAmount(pricing.grandTotal);
      if (!torobEligibility.enabled) {
        return { ok: false, error: 'در حال حاضر پرداخت با ترب‌پی برای این سفارش فعال نیست.' };
      }
    }

    const invoice = await createInvoice(invoiceInput);
    let payment;
    try {
      payment = await createPaymentForInvoice({
        invoiceId: invoice._id.toString(),
        userId,
        amount: invoice.grandTotal,
        description: `پرداخت سفارش ${invoice.number ?? invoice._id.toString()}`,
        mobile: invoice.addressSnapshot?.phone,
        gateway,
        requestKey: checkoutAttemptKey?.trim() || undefined,
      });
    } catch (error) {
      if (!(error instanceof Error && error.message === 'payment_request_in_progress')) {
        await updateInvoiceStatus(invoice._id.toString(), 'canceled');
      }
      throw error;
    }

    return {
      ok: true,
      redirectTo: payment.gatewayUrl,
      redirectDelayMs: gateway === 'azkivam' ? 5_000 : undefined,
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : '';
    // Expected business rejections (out of stock) are not system failures — log
    // them at warn so real errors aren't buried under them. NOTE: "User data not
    // valid!" is a gateway-side rejection from Azkivam, not a local validation, so
    // it deliberately falls through to the detailed branch below to surface the
    // gateway's rsCode + payload (which field Azkivam rejected).
    const expected =
      (error instanceof Error && error.name === 'InventoryAdjustmentError') ||
      /insufficient inventory/i.test(msg);
    if (expected) {
      console.warn('checkoutAndPayAction rejected:', msg);
    } else {
      // Surface the gateway's real error details (code + body) instead of the
      // useless "[Object]" — e.g. SnappPay's errorData so we know exactly why a
      // payment request was rejected.
      const e = error as { code?: unknown; error?: unknown; payload?: unknown };
      const details = e?.error ?? e?.payload;
      console.error(
        'checkoutAndPayAction failed:',
        msg,
        e?.code !== undefined ? `| code=${String(e.code)}` : '',
        details !== undefined
          ? `| details=${(() => {
              try {
                return JSON.stringify(details);
              } catch {
                return String(details);
              }
            })()}`
          : '',
      );
    }
    const message = translateCartError(msg || null, 'خطا در ثبت سفارش و پرداخت');
    return { ok: false, error: message };
  }
}

export async function getAvailablePaymentGatewaysAction(): Promise<PaymentGateway[]> {
  return getVisiblePaymentGateways();
}

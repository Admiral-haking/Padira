import type { Metadata } from 'next';
import { ReactElement } from 'react';
import { connectMongoose } from '@/lib/mongoose';
import { markTransactionFailed, verifyAndFinalize } from '@/services/payments/paymentService';
import { InvoiceModel } from '@/business/model-access/orders/Invoice';
import { updateInvoiceStatus } from '@/services/orders/invoiceService';
import PaymentVerificationView from '@/views/payment';
import { generatePageMetadata } from '@/services/seo/metadataGenerator';
import { normalizeBajetPayCallbackStatus } from '@/services/payments/bajetpayCallback';

interface VerifyPageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

type GatewayVerifyInput = {
  gateway: 'zarinpal' | 'torob' | 'azkivam' | 'digipay' | 'snapppay' | 'bajetpay';
  tx: string;
  invoiceId: string;
  authority?: string;
  state?: string;
  amount?: string;
  digipay?: {
    trackingCode?: string;
    providerId?: string;
    result?: string;
    type?: string;
    amount?: string;
  };
  snapppay?: {
    transactionId?: string;
    state?: string;
    amount?: string;
  };
  bajetpay?: {
    referenceId?: string;
    status?: string;
  };
};

function toStringValue(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) {
    return value[0];
  }
  return value;
}

/**
 * Whether a gateway return positively reports a failed payment.
 *
 * A missing state is not one. Return URLs get replayed — a reload, a back
 * button, an in-app browser re-requesting the page — and those arrive with no
 * query at all; treating that absence as failure is what let a replay cancel an
 * order the gateway had already settled. With nothing to go on, callers fall
 * through to `verifyAndFinalize`, which asks the gateway directly and short
 * circuits on an already-paid transaction.
 */
function isFailureState(value: string | undefined, accepted: string[]): boolean {
  const normalized = (value ?? '').trim().toUpperCase();
  if (!normalized) return false;
  return !accepted.includes(normalized);
}

function translateVerifyMessage(raw?: string): string | undefined {
  const message = raw?.trim();
  if (!message) return undefined;
  const lower = message.toLowerCase();

  if (lower.includes('transaction_not_found')) {
    return 'تراکنش پرداخت پیدا نشد. اگر مبلغی کسر شده با پشتیبانی تماس بگیرید.';
  }
  if (lower.includes('transaction_invoice_mismatch')) {
    return 'اطلاعات پرداخت این سفارش نامعتبر است.';
  }
  if (lower.includes('invoice_not_found')) {
    return 'سفارش مربوط به این پرداخت پیدا نشد.';
  }
  if (lower.includes('invoice_amount_mismatch')) {
    return 'مبلغ سفارش با اطلاعات پرداخت تطابق ندارد.';
  }
  if (lower.includes('transaction_status_')) {
    return 'وضعیت این تراکنش برای نهایی‌سازی معتبر نیست.';
  }
  if (lower.includes('transaction_payment_token_missing')) {
    return 'اطلاعات پرداخت ناقص است. لطفاً با پشتیبانی تماس بگیرید.';
  }
  if (lower.includes('transaction_ticket_id_missing')) {
    return 'شناسه اعتبارسنجی پرداخت پیدا نشد.';
  }
  if (lower.includes('transaction_authority_missing')) {
    return 'شناسه مرجع پرداخت پیدا نشد.';
  }
  if (lower.includes('digipay_tracking_code_missing')) {
    return 'کد رهگیری دیجی‌پی دریافت نشد.';
  }
  if (lower.includes('digipay_provider_id_missing')) {
    return 'شناسه پذیرنده دیجی‌پی دریافت نشد.';
  }
  if (lower.includes('digipay_amount_mismatch')) {
    return 'مبلغ برگشتی دیجی‌پی با مبلغ سفارش تطابق ندارد.';
  }
  if (lower.includes('snapppay_amount_mismatch')) {
    return 'مبلغ برگشتی اسنپ‌پی با مبلغ سفارش تطابق ندارد.';
  }
  if (lower.includes('torob_verify_failed')) {
    return 'تایید پرداخت ترب‌پی ناموفق بود.';
  }
  if (lower.includes('torob_amount_mismatch')) {
    return 'مبلغ برگشتی ترب‌پی با مبلغ سفارش تطابق ندارد.';
  }
  if (lower.includes('torob_amount_invalid')) {
    return 'مبلغ برگشتی ترب‌پی معتبر نیست.';
  }
  if (lower.includes('torob_') && lower.includes('_required')) {
    return 'اطلاعات آدرس یا مشتری برای پرداخت ترب‌پی کامل نیست.';
  }
  if (lower.includes('snapppay_verify_failed')) {
    return 'تایید پرداخت اسنپ‌پی ناموفق بود.';
  }
  if (lower.includes('snapppay_settle_failed')) {
    return 'پرداخت اسنپ‌پی تایید شد اما نهایی‌سازی آن کامل نشد.';
  }
  if (lower.includes('azkivam_verification_failed_')) {
    return 'تایید پرداخت ازکی‌وام ناموفق بود.';
  }
  if (lower.includes('digipay_verification_failed_')) {
    return 'تایید پرداخت دیجی‌پی ناموفق بود.';
  }
  if (lower.includes('bajetpay_reference_id_missing')) {
    return 'شناسه مرجع باجت‌پی دریافت نشد.';
  }
  if (lower.includes('bajetpay_mobile_number_invalid')) {
    return 'شماره همراه معتبر برای پرداخت باجت‌پی در سفارش ثبت نشده است.';
  }
  if (lower.includes('bajetpay_verification_failed_')) {
    return 'تایید پرداخت باجت‌پی ناموفق بود.';
  }
  if (lower.includes('verification_failed_')) {
    return 'تایید پرداخت ناموفق بود.';
  }
  if (lower.includes('gateway_status_')) {
    return 'پرداخت توسط درگاه ناموفق یا لغو شده است.';
  }

  return message;
}

/**
 * Releases the stock an unpaid checkout is holding.
 *
 * The `pending` check is the whole point of the function and must stay: a
 * gateway return URL is replayable — a reload or a back button re-runs this page
 * with the same query — and cancelling is not idempotent against an order that
 * has since been paid. Without the guard a replay cancelled a settled order,
 * put the goods back on the shelf and left the customer charged with nothing to
 * show for it.
 */
async function cancelPendingInvoice(invoiceId: string) {
  try {
    const invoice = await InvoiceModel.findById(invoiceId).select('status').lean();
    if (!invoice) return;
    if (invoice.status !== 'pending' && invoice.status !== 'draft') {
      console.warn(
        `Refusing to cancel invoice ${invoiceId} after payment failure: status is ${invoice.status}`,
      );
      return;
    }

    const result = await updateInvoiceStatus(invoiceId, 'canceled');
    if (!result.ok && result.reason !== 'not_found') {
      console.warn(`Failed to cancel invoice ${invoiceId} after payment failure: ${result.reason}`);
    }
  } catch (error) {
    console.error(`Error canceling invoice ${invoiceId} after payment failure`, error);
  }
}

function parseVerifyInput(
  searchParams?: Record<string, string | string[] | undefined>,
): GatewayVerifyInput | null {
  const gatewayRaw = toStringValue(searchParams?.gateway)?.toLowerCase();
  const tx =
    toStringValue(searchParams?.tx) ??
    toStringValue(searchParams?.transactionId) ??
    toStringValue(searchParams?.paymentTransactionId);
  const invoiceId =
    toStringValue(searchParams?.invoiceId) ??
    toStringValue(searchParams?.invoice_id) ??
    toStringValue(searchParams?.orderId);
  const authority = toStringValue(searchParams?.Authority);
  const zarinStatus = toStringValue(searchParams?.Status);
  const torobState = toStringValue(searchParams?.state);
  const torobAmount = toStringValue(searchParams?.amount);
  const snappPayState = toStringValue(searchParams?.state);
  const azkivamState = toStringValue(searchParams?.state);
  const digipayState = toStringValue(searchParams?.result) ?? toStringValue(searchParams?.state);
  const bajetpayReferenceId =
    toStringValue(searchParams?.referenceId) ??
    toStringValue(searchParams?.reference_id) ??
    toStringValue(searchParams?.ref);
  const bajetpayStatus =
    toStringValue(searchParams?.state) ??
    toStringValue(searchParams?.status) ??
    toStringValue(searchParams?.result);

  if (!tx || !invoiceId) return null;
  const objectIdRegex = /^[0-9a-fA-F]{24}$/;
  if (!objectIdRegex.test(tx) || !objectIdRegex.test(invoiceId)) return null;

  if (gatewayRaw === 'torob' || (!gatewayRaw && !!torobState && !authority)) {
    return {
      gateway: 'torob',
      tx,
      invoiceId,
      state: torobState,
      amount: torobAmount,
    };
  }

  if (gatewayRaw === 'snapppay') {
    return {
      gateway: 'snapppay',
      tx,
      invoiceId,
      state: snappPayState,
      snapppay: {
        transactionId: tx,
        state: snappPayState,
        amount: toStringValue(searchParams?.amount),
      },
    };
  }

  if (gatewayRaw === 'azkivam') {
    return {
      gateway: 'azkivam',
      tx,
      invoiceId,
      state: azkivamState,
    };
  }

  if (gatewayRaw === 'digipay') {
    return {
      gateway: 'digipay',
      tx,
      invoiceId,
      state: digipayState,
      digipay: {
        trackingCode: toStringValue(searchParams?.trackingCode),
        providerId: toStringValue(searchParams?.providerId),
        result: digipayState,
        type: toStringValue(searchParams?.type),
        amount: toStringValue(searchParams?.amount),
      },
    };
  }

  if (gatewayRaw === 'bajetpay') {
    return {
      gateway: 'bajetpay',
      tx,
      invoiceId,
      authority: bajetpayReferenceId,
      bajetpay: { referenceId: bajetpayReferenceId, status: bajetpayStatus },
    };
  }

  if (!authority || !zarinStatus) return null;
  return {
    gateway: 'zarinpal',
    tx,
    invoiceId,
    authority,
    state: zarinStatus,
  };
}

async function renderResult(input: GatewayVerifyInput | null): Promise<ReactElement> {
  if (!input) {
    return <PaymentVerificationView status={false} />;
  }

  if (input.gateway === 'torob') {
    const state = (input.state ?? '').toUpperCase();
    if (isFailureState(state, ['OK', 'SUCCESS', 'SUCCEEDED', 'VERIFIED'])) {
      await Promise.all([
        markTransactionFailed(
          input.tx,
          undefined,
          'canceled',
          `gateway_status_${state || 'FAILED'}`,
        ),
        cancelPendingInvoice(input.invoiceId),
      ]);
      return <PaymentVerificationView status={false} />;
    }

    try {
      const result = await verifyAndFinalize({
        invoiceId: input.invoiceId,
        transactionId: input.tx,
        torobAmountRial: input.amount ? Number(input.amount) : undefined,
      });
      if (result.ok) {
        const invoice = await InvoiceModel.findById(input.invoiceId).lean();
        return (
          <PaymentVerificationView
            status
            invoiceNumber={invoice?.number}
            transactionId={result.refId}
          />
        );
      }

      await cancelPendingInvoice(input.invoiceId);
      return (
        <PaymentVerificationView status={false} message={translateVerifyMessage(result.message)} />
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'verification_failed';
      await Promise.all([
        markTransactionFailed(input.tx, undefined, 'failed', message),
        cancelPendingInvoice(input.invoiceId),
      ]);
      return <PaymentVerificationView status={false} message={translateVerifyMessage(message)} />;
    }
  }

  if (input.gateway === 'snapppay') {
    const state = (input.state ?? '').toUpperCase();
    if (isFailureState(state, ['OK', 'SUCCESS', 'SUCCEEDED', 'VERIFIED'])) {
      await Promise.all([
        markTransactionFailed(
          input.tx,
          undefined,
          'canceled',
          `gateway_status_${state || 'FAILED'}`,
        ),
        cancelPendingInvoice(input.invoiceId),
      ]);
      return <PaymentVerificationView status={false} />;
    }

    try {
      const result = await verifyAndFinalize({
        invoiceId: input.invoiceId,
        transactionId: input.tx,
        snapppay: input.snapppay,
      });
      if (result.ok) {
        const invoice = await InvoiceModel.findById(input.invoiceId).lean();
        return (
          <PaymentVerificationView
            status
            invoiceNumber={invoice?.number}
            transactionId={result.refId}
          />
        );
      }

      await cancelPendingInvoice(input.invoiceId);
      return (
        <PaymentVerificationView status={false} message={translateVerifyMessage(result.message)} />
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'verification_failed';
      await Promise.all([
        markTransactionFailed(input.tx, undefined, 'failed', message),
        cancelPendingInvoice(input.invoiceId),
      ]);
      return <PaymentVerificationView status={false} message={translateVerifyMessage(message)} />;
    }
  }

  if (input.gateway === 'azkivam') {
    const state = (input.state ?? '').toLowerCase();
    if (state === 'failed') {
      await Promise.all([
        markTransactionFailed(input.tx, undefined, 'canceled', 'gateway_status_failed'),
        cancelPendingInvoice(input.invoiceId),
      ]);
      return <PaymentVerificationView status={false} />;
    }

    try {
      const result = await verifyAndFinalize({
        invoiceId: input.invoiceId,
        transactionId: input.tx,
      });
      if (result.ok) {
        const invoice = await InvoiceModel.findById(input.invoiceId).lean();
        return (
          <PaymentVerificationView
            status
            invoiceNumber={invoice?.number}
            transactionId={result.refId}
          />
        );
      }

      await cancelPendingInvoice(input.invoiceId);
      return (
        <PaymentVerificationView status={false} message={translateVerifyMessage(result.message)} />
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'verification_failed';
      await Promise.all([
        markTransactionFailed(input.tx, undefined, 'failed', message),
        cancelPendingInvoice(input.invoiceId),
      ]);
      return <PaymentVerificationView status={false} message={translateVerifyMessage(message)} />;
    }
  }

  if (input.gateway === 'digipay') {
    const state = (input.state ?? '').toUpperCase();
    if (state && state !== 'SUCCESS') {
      await Promise.all([
        markTransactionFailed(input.tx, undefined, 'canceled', `gateway_status_${state}`),
        cancelPendingInvoice(input.invoiceId),
      ]);
      return <PaymentVerificationView status={false} />;
    }

    try {
      const result = await verifyAndFinalize({
        invoiceId: input.invoiceId,
        transactionId: input.tx,
        digipay: input.digipay,
      });
      if (result.ok) {
        const invoice = await InvoiceModel.findById(input.invoiceId).lean();
        return (
          <PaymentVerificationView
            status
            invoiceNumber={invoice?.number}
            transactionId={result.refId}
          />
        );
      }

      await cancelPendingInvoice(input.invoiceId);
      return (
        <PaymentVerificationView status={false} message={translateVerifyMessage(result.message)} />
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'verification_failed';
      await Promise.all([
        markTransactionFailed(input.tx, undefined, 'failed', message),
        cancelPendingInvoice(input.invoiceId),
      ]);
      return <PaymentVerificationView status={false} message={translateVerifyMessage(message)} />;
    }
  }

  if (input.gateway === 'bajetpay') {
    const callbackStatus = normalizeBajetPayCallbackStatus(input.bajetpay?.status);
    if (callbackStatus === 'canceled') {
      const rawStatus = input.bajetpay?.status?.trim().toUpperCase() || 'CANCELED';
      await Promise.all([
        markTransactionFailed(
          input.tx,
          input.authority,
          'canceled',
          `bajetpay_gateway_status_${rawStatus}`,
        ),
        cancelPendingInvoice(input.invoiceId),
      ]);
      return <PaymentVerificationView status={false} message="پرداخت باجت‌پی لغو شد." />;
    }

    try {
      const result = await verifyAndFinalize({
        invoiceId: input.invoiceId,
        transactionId: input.tx,
        authority: input.authority,
        bajetpay: input.bajetpay,
      });
      if (result.ok) {
        const invoice = await InvoiceModel.findById(input.invoiceId).lean();
        return (
          <PaymentVerificationView
            status
            invoiceNumber={invoice?.number}
            transactionId={result.refId}
          />
        );
      }

      await cancelPendingInvoice(input.invoiceId);
      return (
        <PaymentVerificationView status={false} message={translateVerifyMessage(result.message)} />
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'verification_failed';
      await Promise.all([
        markTransactionFailed(input.tx, input.authority, 'failed', message),
        cancelPendingInvoice(input.invoiceId),
      ]);
      return <PaymentVerificationView status={false} message={translateVerifyMessage(message)} />;
    }
  }

  const { authority, state, invoiceId, tx } = input;
  if (isFailureState(state, ['OK'])) {
    await Promise.all([
      markTransactionFailed(tx, authority, 'canceled', `gateway_status_${state}`),
      cancelPendingInvoice(invoiceId),
    ]);
    return <PaymentVerificationView status={false} />;
  }

  try {
    const result = await verifyAndFinalize({ authority, invoiceId, transactionId: tx });
    if (result.ok) {
      const invoice = await InvoiceModel.findById(invoiceId).lean();
      return (
        <PaymentVerificationView
          status
          invoiceNumber={invoice?.number}
          transactionId={result.refId}
        />
      );
    }

    await cancelPendingInvoice(invoiceId);
    return (
      <PaymentVerificationView status={false} message={translateVerifyMessage(result.message)} />
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'verification_failed';
    await Promise.all([
      markTransactionFailed(tx, authority, 'failed', message),
      cancelPendingInvoice(invoiceId),
    ]);
    return <PaymentVerificationView status={false} message={translateVerifyMessage(message)} />;
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const { metadata } = await generatePageMetadata({ slug: '/payments/verify' });
  return metadata;
}

export default async function VerifyPage({ searchParams }: VerifyPageProps) {
  await connectMongoose();

  const resolvedSearchParams = await searchParams;
  const input = parseVerifyInput(resolvedSearchParams);
  return renderResult(input);
}

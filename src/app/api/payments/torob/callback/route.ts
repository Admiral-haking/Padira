import { NextRequest, NextResponse } from 'next/server';
import { ensureAppBaseUrl } from '@/services/payments/paymentCalc';
import { logAuditLater, requestContext } from '@/observability/audit-log';

function pickSingle(value: unknown): string | undefined {
  if (Array.isArray(value)) return pickSingle(value[0]);
  if (value === null || value === undefined) return undefined;
  const trimmed = String(value).trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function toVerifyRedirectUrl(input: {
  request: NextRequest;
  transactionId?: string;
  tx?: string;
  invoiceId?: string;
  state?: string;
  amount?: string;
}) {
  const base = ensureAppBaseUrl(process.env.APP_BASE_URL);
  const url = new URL('/payments/verify', base);
  url.searchParams.set('gateway', 'torob');

  const tx = input.tx ?? input.transactionId;
  if (tx) {
    url.searchParams.set('tx', tx);
  }
  if (input.invoiceId) {
    url.searchParams.set('invoiceId', input.invoiceId);
  }
  if (input.state) {
    url.searchParams.set('state', input.state);
  }
  if (input.amount) {
    url.searchParams.set('amount', input.amount);
  }
  return url;
}

async function handleCallback(req: NextRequest) {
  const queryTx = pickSingle(
    req.nextUrl.searchParams.get('tx') ??
      req.nextUrl.searchParams.get('transactionId') ??
      req.nextUrl.searchParams.get('paymentTransactionId'),
  );
  const queryInvoiceId = pickSingle(
    req.nextUrl.searchParams.get('invoiceId') ??
      req.nextUrl.searchParams.get('invoice_id') ??
      req.nextUrl.searchParams.get('orderId'),
  );
  const queryState = pickSingle(req.nextUrl.searchParams.get('state'));
  const queryAmount = pickSingle(req.nextUrl.searchParams.get('amount'));

  let bodyTransactionId: string | undefined;
  let bodyInvoiceId: string | undefined;
  let bodyState: string | undefined;
  let bodyAmount: string | undefined;

  const contentType = req.headers.get('content-type') ?? '';
  if (
    contentType.includes('application/x-www-form-urlencoded') ||
    contentType.includes('multipart/form-data')
  ) {
    const formData = await req.formData();
    bodyTransactionId = pickSingle(
      formData.get('transactionId') ?? formData.get('tx') ?? formData.get('paymentTransactionId'),
    );
    bodyInvoiceId = pickSingle(
      formData.get('invoiceId') ?? formData.get('invoice_id') ?? formData.get('orderId'),
    );
    bodyState = pickSingle(formData.get('state') ?? formData.get('status'));
    bodyAmount = pickSingle(formData.get('amount'));
  } else if (contentType.includes('application/json')) {
    const payload = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    bodyTransactionId = pickSingle(
      payload.transactionId ?? payload.tx ?? payload.paymentTransactionId,
    );
    bodyInvoiceId = pickSingle(payload.invoiceId ?? payload.invoice_id ?? payload.orderId);
    bodyState = pickSingle(payload.state ?? payload.status);
    bodyAmount = pickSingle(payload.amount);
  }

  const redirectUrl = toVerifyRedirectUrl({
    request: req,
    transactionId: bodyTransactionId,
    tx: queryTx,
    invoiceId: queryInvoiceId ?? bodyInvoiceId,
    state: bodyState ?? queryState,
    amount: bodyAmount ?? queryAmount,
  });
  logAuditLater({
    action: 'other',
    entity: 'paymentCallback',
    entityId: queryInvoiceId,
    entityLabel: 'torob',
    summary: 'بازگشت پرداخت ترب‌پی',
    actor: { name: 'TorobPay Callback', roles: ['system'] },
    severity: 'medium',
    metadata: {
      gateway: 'torob',
      tx: queryTx ?? bodyTransactionId,
      invoiceId: queryInvoiceId ?? bodyInvoiceId,
      state: bodyState ?? queryState,
      amount: bodyAmount ?? queryAmount,
    },
    ...requestContext(req),
  });

  return NextResponse.redirect(redirectUrl, 303);
}

export async function POST(req: NextRequest) {
  return handleCallback(req);
}

export async function GET(req: NextRequest) {
  return handleCallback(req);
}

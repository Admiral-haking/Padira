import { NextRequest, NextResponse } from 'next/server';
import { ensureAppBaseUrl } from '@/services/payments/paymentCalc';
import { logAuditLater, requestContext } from '@/observability/audit-log';

function pick(value: string | null | undefined) {
  const v = value?.trim();
  return v || undefined;
}

export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const tx = pick(params.get('tx') ?? params.get('transactionId'));
  const invoiceId = pick(params.get('invoiceId') ?? params.get('orderId'));
  const referenceId = pick(params.get('referenceId') ?? params.get('id') ?? params.get('ref'));
  const status = pick(params.get('status') ?? params.get('Status') ?? params.get('result'));
  const url = new URL('/payments/verify', ensureAppBaseUrl(process.env.APP_BASE_URL));
  url.searchParams.set('gateway', 'bajetpay');
  if (tx) url.searchParams.set('tx', tx);
  if (invoiceId) url.searchParams.set('invoiceId', invoiceId);
  if (referenceId) url.searchParams.set('referenceId', referenceId);
  if (status) url.searchParams.set('state', status);
  logAuditLater({
    action: 'other',
    entity: 'paymentCallback',
    entityId: invoiceId,
    entityLabel: 'bajetpay',
    summary: 'بازگشت پرداخت باجت‌پی',
    actor: { name: 'BajetPay Callback', roles: ['system'] },
    severity: 'medium',
    metadata: { gateway: 'bajetpay', tx, invoiceId, referenceId, status },
    ...requestContext(req),
  });
  return NextResponse.redirect(url, 303);
}

export async function POST(req: NextRequest) {
  const params = new URL(req.url).searchParams;
  const body = await req.formData().catch(() => new FormData());
  const url = new URL('/payments/verify', ensureAppBaseUrl(process.env.APP_BASE_URL));
  url.searchParams.set('gateway', 'bajetpay');
  for (const key of [
    'tx',
    'transactionId',
    'invoiceId',
    'orderId',
    'referenceId',
    'id',
    'ref',
    'status',
    'Status',
    'result',
  ]) {
    const value = params.get(key) ?? body.get(key);
    if (value)
      url.searchParams.set(
        key === 'transactionId'
          ? 'tx'
          : key === 'orderId'
            ? 'invoiceId'
            : key === 'id' || key === 'ref'
              ? 'referenceId'
              : key === 'status' || key === 'Status' || key === 'result'
                ? 'state'
                : key,
        String(value),
      );
  }
  return NextResponse.redirect(url, 303);
}

import { NextResponse } from 'next/server';
import { runInvoiceMaintenanceSweepIfDue } from '@/services/orders/invoiceService';
import { runHolooAutoSyncSweepIfDue } from '@/services/holoo/auto-sync-sweep';
import { executeSiteRequest } from '@/services/sync/site-request-executor';

export const runtime = 'nodejs';
export const maxDuration = 180;

export async function GET() {
  const requestKey = `site:invoice-maintenance:${Math.floor(Date.now() / (2 * 60_000))}`;
  const execution = await executeSiteRequest({
    requestKey,
    kind: 'invoice-maintenance',
    payload: {},
    run: async () => {
      await runInvoiceMaintenanceSweepIfDue();
      await runHolooAutoSyncSweepIfDue();
      return { ok: true };
    },
  });
  return NextResponse.json({
    status: execution.existing ? 'already_processed' : 'succeeded',
    executor: 'site-request',
    requestId: execution.requestId,
    result: execution.result,
  });
}

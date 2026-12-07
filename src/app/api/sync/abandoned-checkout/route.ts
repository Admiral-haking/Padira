import { NextResponse } from 'next/server';
import { runAbandonedCheckoutSweepIfDue } from '@/services/orders/abandoned-checkout-sweep';
import { executeSiteRequest } from '@/services/sync/site-request-executor';

export const runtime = 'nodejs';
export const maxDuration = 120;

export async function GET() {
  const requestKey = `site:abandoned-checkout-sweep:${Math.floor(Date.now() / (2 * 60_000))}`;
  const execution = await executeSiteRequest({
    requestKey,
    kind: 'abandoned-checkout-sweep',
    payload: {},
    run: async () => {
      await runAbandonedCheckoutSweepIfDue();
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

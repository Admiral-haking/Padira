import { NextResponse } from 'next/server';
import { runInventoryRiskSweep } from '@/services/inventory/inventory-risk-sweep';
import { executeSiteRequest } from '@/services/sync/site-request-executor';

export const runtime = 'nodejs';
export const maxDuration = 120;

export async function GET() {
  const requestKey = `site:inventory-risk-sweep:${Math.floor(Date.now() / 60_000)}`;
  const execution = await executeSiteRequest({
    requestKey,
    kind: 'inventory-risk-sweep',
    payload: {},
    run: runInventoryRiskSweep,
  });

  return NextResponse.json({
    status: execution.existing ? 'already_processed' : 'succeeded',
    executor: 'site-request',
    requestId: execution.requestId,
    result: execution.result,
  });
}

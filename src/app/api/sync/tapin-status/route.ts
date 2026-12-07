import { NextResponse } from 'next/server';
import { runTapinStatusSync } from '@/services/tapin/sync';
import { executeSiteRequest } from '@/services/sync/site-request-executor';

export const runtime = 'nodejs';
export const maxDuration = 120;

export async function GET() {
  const requestKey = `site:tapin-status-sync:${Math.floor(Date.now() / (5 * 60_000))}`;
  const execution = await executeSiteRequest({
    requestKey,
    kind: 'tapin-status-sync',
    payload: {},
    run: runTapinStatusSync,
  });
  return NextResponse.json({
    status: execution.existing ? 'already_processed' : 'succeeded',
    executor: 'site-request',
    requestId: execution.requestId,
    result: execution.result,
  });
}

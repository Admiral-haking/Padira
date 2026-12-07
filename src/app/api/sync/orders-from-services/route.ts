import { syncServicesOrders } from '@/sync';
import { executeSiteRequest } from '@/services/sync/site-request-executor';
import { NextResponse } from 'next/server';
import { syncRouteErrorResponse } from '@/services/sync/sync-route-response';

export const runtime = 'nodejs';
export const maxDuration = 300;

export async function GET() {
  const requestKey = `site:orders-from-services:${Math.floor(Date.now() / 120_000)}`;
  try {
    const execution = await executeSiteRequest({
      requestKey,
      kind: 'orders-from-services',
      payload: {},
      run: syncServicesOrders,
    });
    return NextResponse.json({
      status: execution.existing ? 'already_processed' : 'succeeded',
      executor: 'site-request',
      requestId: execution.requestId,
      result: execution.result,
    });
  } catch (error) {
    return syncRouteErrorResponse({ kind: 'orders-from-services', error });
  }
}

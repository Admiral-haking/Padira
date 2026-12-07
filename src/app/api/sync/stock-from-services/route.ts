import { NextResponse } from 'next/server';
import { syncServicesVariants } from '@/sync';
import { executeSiteRequest } from '@/services/sync/site-request-executor';
import { syncRouteErrorResponse } from '@/services/sync/sync-route-response';

export const runtime = 'nodejs';
export const maxDuration = 300;

export async function GET() {
  const requestKey = `site:stock-from-services:${Math.floor(Date.now() / (5 * 60_000))}`;
  try {
    const execution = await executeSiteRequest({
      requestKey,
      kind: 'stock-from-services',
      payload: {},
      run: async () => {
        await syncServicesVariants();
        return { ok: true };
      },
    });
    return NextResponse.json({
      status: execution.existing ? 'already_processed' : 'succeeded',
      executor: 'site-request',
      requestId: execution.requestId,
      result: execution.result,
    });
  } catch (error) {
    return syncRouteErrorResponse({ kind: 'stock-from-services', error });
  }
}

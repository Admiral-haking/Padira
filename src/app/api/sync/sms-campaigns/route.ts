import { NextResponse } from 'next/server';
import { runDueSmsCampaigns } from '@/services/crm/sms-campaigns';
import { executeSiteRequest } from '@/services/sync/site-request-executor';

export const runtime = 'nodejs';
export const maxDuration = 120;

export async function GET() {
  const requestKey = `site:sms-campaigns:${Math.floor(Date.now() / 60_000)}`;
  const execution = await executeSiteRequest({
    requestKey,
    kind: 'sms-campaigns',
    payload: {},
    run: async () => ({ processed: await runDueSmsCampaigns() }),
  });
  return NextResponse.json({
    status: execution.existing ? 'already_processed' : 'succeeded',
    executor: 'site-request',
    requestId: execution.requestId,
    result: execution.result,
  });
}

import { NextRequest, NextResponse } from 'next/server';
import { axiosRequest } from '@/utils/axios-request';
import { aiIntegrationUrl } from '@/lib/ai-integration-url';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_req: NextRequest) {
  const key = process.env.AI_INTEGRATION_API_KEY;
  if (!key || process.env.AI_INTEGRATION_ENABLED === 'false') {
    return NextResponse.json({ error: 'integration_not_configured' }, { status: 503 });
  }

  const response = await axiosRequest(aiIntegrationUrl('health'), {
    headers: { 'x-integration-api-key': key, accept: 'application/json' },
  });
  const body = JSON.parse(await response.text());
  return NextResponse.json(body, {
    status: response.status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

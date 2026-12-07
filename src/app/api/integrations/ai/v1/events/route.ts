import { NextRequest, NextResponse } from 'next/server';
import { requireAiIntegration } from '@/integrations/ai/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function GET(req: NextRequest) {
  const denied = requireAiIntegration(req, 'integration:events');
  if (denied) return denied;
  return NextResponse.json(
    {
      error: 'unsupported_capability',
      capability: 'site_event_delivery',
      supported: false,
      reason:
        'No transactional site outbox is connected to all product, inventory and order write paths yet.',
    },
    { status: 501, headers: { 'Cache-Control': 'no-store' } },
  );
}

import { NextRequest, NextResponse } from 'next/server';
import {
  AI_COMPONENT_ID,
  AI_ECOSYSTEM_ID,
  AI_PROTOCOL_VERSION,
  requireAiIntegration,
} from '@/integrations/ai/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function GET(req: NextRequest) {
  const denied = requireAiIntegration(req, 'integration:health');
  if (denied) return denied;
  return NextResponse.json(
    {
      ok: true,
      status: 'ready',
      ecosystemId: AI_ECOSYSTEM_ID,
      componentId: AI_COMPONENT_ID,
      protocolVersion: AI_PROTOCOL_VERSION,
      timestamp: new Date().toISOString(),
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

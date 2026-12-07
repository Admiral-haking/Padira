import { NextRequest, NextResponse } from 'next/server';
import { aiManifest } from '@/integrations/ai/manifest';
import { requireAiIntegration } from '@/integrations/ai/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function GET(req: NextRequest) {
  const denied = requireAiIntegration(req, 'integration:manifest');
  if (denied) return denied;
  return NextResponse.json(aiManifest(), { headers: { 'Cache-Control': 'no-store' } });
}

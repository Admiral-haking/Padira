import { NextRequest, NextResponse } from 'next/server';
import { requireAiIntegration } from '@/integrations/ai/auth';
import { aiManifest } from '@/integrations/ai/manifest';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function GET(req: NextRequest) {
  const denied = requireAiIntegration(req, 'integration:manifest');
  if (denied) return denied;
  return NextResponse.json(
    {
      ecosystemId: 'unified-commerce-ecosystem',
      componentId: 'padira-site',
      schemaVersion: '1.0.0',
      supported: aiManifest().supportedResources,
      unsupported: [
        { resource: 'Customer', reason: 'excluded-by-default-to-protect-personal-data' },
        { resource: 'Payment', reason: 'sensitive-resource-not-exported' },
        { resource: 'Refund', reason: 'not-yet-implemented' },
        { resource: 'Ledger', reason: 'not-yet-implemented' },
      ],
      readOnly: true,
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import { AI_COMPONENT_ID, AI_ECOSYSTEM_ID, AI_PROTOCOL_VERSION } from '@/integrations/ai/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  await requirePermission(req, 'integrations:admin');
  return NextResponse.json({
    data: {
      protocolVersion: AI_PROTOCOL_VERSION,
      ecosystemId: AI_ECOSYSTEM_ID,
      componentId: AI_COMPONENT_ID,
      enabled: process.env.AI_INTEGRATION_ENABLED !== 'false',
      credentialConfigured: Boolean(process.env.AI_INTEGRATION_API_KEY),
      scopes: (
        process.env.AI_INTEGRATION_SCOPES ??
        'integration:manifest,integration:schema,integration:catalog,integration:orders,integration:inventory,integration:health'
      )
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean),
      rateLimitPerMinute: Number(process.env.AI_INTEGRATION_RATE_LIMIT_PER_MINUTE ?? 60) || 60,
      writesEnabled: false,
      lastSynchronization: null,
      eventDelivery: 'unsupported',
      secretsExposed: false,
      readOnly: true,
      supportedOperations: [
        'manifest',
        'schema',
        'catalog',
        'orders',
        'inventory',
        'health',
        'forecast',
      ],
      blockedOperations: [
        'customer-pii',
        'payment-write',
        'order-write',
        'inventory-write',
        'worker-control',
        'database-query',
      ],
    },
  });
}

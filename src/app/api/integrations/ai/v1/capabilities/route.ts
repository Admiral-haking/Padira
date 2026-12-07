import { NextRequest, NextResponse } from 'next/server';
import { requireAiIntegration } from '@/integrations/ai/auth';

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
      source: 'explicit-code-level-registry',
      processes: {
        product: ['draft', 'active', 'archived'],
        order: ['draft', 'pending', 'paid', 'canceled', 'refunded'],
        payment: ['pending', 'paid', 'refunded'],
        inventory: ['reserve_or_deduct', 'restore_on_verified_cancellation_or_return'],
        marketplaceSync: [
          'queued',
          'running',
          'succeeded',
          'partial',
          'pending_reconciliation',
          'failed',
        ],
        refund: ['requested', 'processed'],
        stockRestorationRule:
          'positive restoration requires a committed, unrestored deduction for the same marketplace/vendor/order/line/variant',
      },
      limitations: [
        'This endpoint describes registered business states; it does not infer all runtime behavior.',
        'AI integration is read-only and cannot mutate checkout, inventory, ledger, or marketplace state.',
      ],
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

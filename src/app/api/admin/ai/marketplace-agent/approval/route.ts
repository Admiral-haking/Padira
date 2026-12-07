import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import {
  createMarketplaceAgentApproval,
  type MarketplaceAgentApprovalAction,
} from '@/services/ai/marketplace-agent-approval';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const actor = await requirePermission(req, 'ai:commerce:write');
  const body = await req.json().catch(() => null);
  const draftId = typeof body?.draftId === 'string' ? body.draftId.trim() : '';
  const action = body?.action as MarketplaceAgentApprovalAction;
  if (
    !draftId ||
    (action !== 'product_creation.submit' &&
      action !== 'transfer.submit' &&
      action !== 'operation.reconcile')
  ) {
    return NextResponse.json({ error: 'approval_payload_invalid' }, { status: 400 });
  }
  const result = await createMarketplaceAgentApproval({
    actorId: String(actor._id),
    draftId,
    action,
    destinations: body?.destinations,
  });
  return NextResponse.json(result, { status: 201 });
}

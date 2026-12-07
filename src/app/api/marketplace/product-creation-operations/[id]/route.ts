import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import {
  buildRetryPreview,
  cancelMarketplaceProductCreationOperation,
  getMarketplaceProductCreationOperation,
  retryMarketplaceProductCreationChildren,
} from '@/services/marketplace/product-creation/orchestration';

export const runtime = 'nodejs';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await requirePermission(req, 'products:write');
  const { id } = await params;
  const operation = await getMarketplaceProductCreationOperation(id);
  if (!operation) return NextResponse.json({ error: 'operation_not_found' }, { status: 404 });
  return NextResponse.json({ ok: true, operation });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await requirePermission(req, 'products:write');
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  try {
    if (body?.action === 'retry_preview') {
      const operation = await getMarketplaceProductCreationOperation(id);
      if (!operation) return NextResponse.json({ error: 'operation_not_found' }, { status: 404 });
      return NextResponse.json({
        operationId: id,
        preview: buildRetryPreview(operation.destinations as any),
      });
    }
    if (body?.action === 'retry_selected') {
      const childJobIds = Array.isArray(body?.childJobIds)
        ? body.childJobIds.map((value: unknown) => String(value).trim()).filter(Boolean)
        : [];
      if (!childJobIds.length)
        return NextResponse.json({ error: 'childJobIds الزامی است' }, { status: 400 });
      return NextResponse.json(
        await retryMarketplaceProductCreationChildren({ operationId: id, childJobIds }),
        { status: 202 },
      );
    }
    if (body?.action === 'cancel') {
      return NextResponse.json(await cancelMarketplaceProductCreationOperation(id), {
        status: 202,
      });
    }
    return NextResponse.json({ error: 'action_invalid' }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'operation_action_failed';
    const status = message.endsWith('_not_found') ? 404 : 409;
    return NextResponse.json({ error: message }, { status });
  }
}

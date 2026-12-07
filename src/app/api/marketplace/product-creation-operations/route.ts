import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import {
  createMarketplaceProductCreationOperation,
  getMarketplaceProductCreationOperation,
} from '@/services/marketplace/product-creation/orchestration';
import { type ProductCreationDestination } from '@/services/marketplace/product-creation/orchestration-contract';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  await requirePermission(req, 'products:write');
  const id = String(req.nextUrl.searchParams.get('id') ?? '').trim();
  if (!id) return NextResponse.json({ error: 'operation id الزامی است' }, { status: 400 });
  const operation = await getMarketplaceProductCreationOperation(id);
  if (!operation) return NextResponse.json({ error: 'operation_not_found' }, { status: 404 });
  return NextResponse.json({ ok: true, operation });
}

export async function POST(req: NextRequest) {
  await requirePermission(req, 'products:write');
  const body = await req.json().catch(() => null);
  const sourceProductId = String(body?.sourceProductId ?? '').trim();
  const payload = body?.payload;
  const destinations = Array.isArray(body?.destinations) ? body.destinations : [];
  if (!sourceProductId || !payload || typeof payload !== 'object' || Array.isArray(payload))
    return NextResponse.json(
      { error: 'sourceProductId و payload معتبر الزامی است' },
      { status: 400 },
    );
  if (!destinations.length)
    return NextResponse.json({ error: 'حداقل یک مقصد الزامی است' }, { status: 400 });
  try {
    const operation = await createMarketplaceProductCreationOperation({
      sourceProductId,
      payload,
      destinations: destinations as ProductCreationDestination[],
    });
    return NextResponse.json({ ok: true, operation }, { status: 202 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'operation_invalid';
    const status = ['source_product_required', 'destination_required'].includes(message)
      ? 400
      : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

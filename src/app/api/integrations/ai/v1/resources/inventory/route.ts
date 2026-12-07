import { NextRequest, NextResponse } from 'next/server';
import { ProductModel } from '@/services/integrations/ai-data';
import { connectMongoose } from '@/lib/mongoose';
import { requireAiIntegration } from '@/integrations/ai/auth';
import { currentSiteKey, siteVisibilityFilter } from '@/services/settings/siteScope';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const denied = requireAiIntegration(req, 'integration:inventory');
  if (denied) return denied;
  const rawLimit = Number(new URL(req.url).searchParams.get('limit') ?? 100);
  const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, Math.floor(rawLimit))) : 100;
  await connectMongoose();
  const rows = await ProductModel.find({ ...siteVisibilityFilter() })
    .select('_id variants updatedAt')
    .sort({ updatedAt: -1, _id: 1 })
    .limit(limit)
    .lean();
  const data = rows.flatMap((product) =>
    product.variants.map((variant) => ({
      ecosystemId: 'unified-commerce-ecosystem',
      componentId: 'padira-site',
      siteId: currentSiteKey(),
      sourceRecordId: String(variant._id),
      productSourceRecordId: String(product._id),
      resourceType: 'Inventory',
      schemaVersion: '1.0.0',
      sku: variant.sku,
      barcode: variant.barcode,
      active: variant.active,
      quantity: variant.inventory.quantity,
      reservations: variant.inventory.reservations ?? {},
      trackingUnit: variant.inventory.trackingUnit,
      inventoryVersion: variant.inventory.inventoryVersion ?? 0,
      lastStockChangeAt: variant.inventory.lastStockChangeAt?.toISOString() ?? null,
      updatedAt: variant.updatedAt.toISOString(),
      provenance: { source: 'product.variant.inventory', mutation: 'read-only' },
    })),
  );
  return NextResponse.json(
    { data, meta: { limit, sourceProducts: rows.length, schemaVersion: '1.0.0' } },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

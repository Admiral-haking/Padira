import { NextRequest, NextResponse } from 'next/server';
import { Types } from 'mongoose';
import { VariantSyncPayloadModel } from '@/services/integrations/ai-data';
import { connectMongoose } from '@/lib/mongoose';
import { requireAiIntegration } from '@/integrations/ai/auth';
import { currentSiteKey } from '@/services/settings/siteScope';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const denied = requireAiIntegration(req, 'integration:catalog');
  if (denied) return denied;
  const url = new URL(req.url);
  const rawLimit = Number(url.searchParams.get('limit') ?? 100);
  const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, Math.floor(rawLimit))) : 100;
  const after = url.searchParams.get('after');
  if (after && !Types.ObjectId.isValid(after))
    return NextResponse.json({ error: 'invalid_after' }, { status: 400 });
  await connectMongoose();
  const filter: Record<string, unknown> = {};
  if (after) filter._id = { $gt: new Types.ObjectId(after) };
  const rows = await VariantSyncPayloadModel.find(filter)
    .select(
      '_id variantId service vendorId barcode verificationStatus operationState expectedStock observedStock observedPrice lastVerifiedAt lastSuccessAt lastFailureAt successCount failureCount createdAt updatedAt',
    )
    .sort({ _id: 1 })
    .limit(limit + 1)
    .lean();
  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  return NextResponse.json(
    {
      data: page.map((row) => ({
        ecosystemId: 'unified-commerce-ecosystem',
        componentId: 'padira-site',
        siteId: currentSiteKey(),
        sourceRecordId: String(row._id),
        resourceType: 'MarketplaceMapping',
        schemaVersion: '1.0.0',
        variantId: String(row.variantId),
        marketplace:
          row.service === 'dgk' ? 'digikala' : row.service === 'bsl' ? 'basalaam' : 'snapp',
        vendorId: row.vendorId,
        barcode: row.barcode,
        verificationStatus: row.verificationStatus,
        operationState: row.operationState,
        expectedStock: row.expectedStock,
        observedStock: row.observedStock,
        observedPrice: row.observedPrice,
        lastVerifiedAt: row.lastVerifiedAt?.toISOString() ?? null,
        lastSuccessAt: row.lastSuccessAt?.toISOString() ?? null,
        lastFailureAt: row.lastFailureAt?.toISOString() ?? null,
        successCount: row.successCount,
        failureCount: row.failureCount,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
        provenance: { source: 'variant_sync_payloads', tokenData: 'excluded' },
      })),
      meta: {
        limit,
        hasMore,
        nextAfter: hasMore && page.at(-1) ? String(page.at(-1)!._id) : null,
        schemaVersion: '1.0.0',
      },
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

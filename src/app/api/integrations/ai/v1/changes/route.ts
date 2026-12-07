import { NextRequest, NextResponse } from 'next/server';
import { ProductModel, InvoiceModel } from '@/services/integrations/ai-data';
import { connectMongoose } from '@/lib/mongoose';
import { requireAiIntegration } from '@/integrations/ai/auth';
import { currentSiteKey, siteVisibilityFilter } from '@/services/settings/siteScope';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const denied = requireAiIntegration(req, 'integration:catalog');
  if (denied) return denied;
  const url = new URL(req.url);
  const sinceRaw = url.searchParams.get('since');
  const since = sinceRaw ? new Date(sinceRaw) : null;
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit') ?? 50) || 50));
  if (!since || Number.isNaN(since.valueOf()))
    return NextResponse.json(
      {
        error: 'since_required',
        detail: 'Use an ISO UTC timestamp; this endpoint is not a full event stream.',
      },
      { status: 400 },
    );
  await connectMongoose();
  const [products, orders] = await Promise.all([
    ProductModel.find({ $and: [siteVisibilityFilter(), { updatedAt: { $gt: since } }] })
      .select('_id updatedAt createdAt')
      .sort({ updatedAt: 1, _id: 1 })
      .limit(limit)
      .lean(),
    InvoiceModel.find({ site: currentSiteKey(), updatedAt: { $gt: since } })
      .select('_id updatedAt createdAt')
      .sort({ updatedAt: 1, _id: 1 })
      .limit(limit)
      .lean(),
  ]);
  const data = [
    ...products.map((row) => ({
      sourceRecordId: String(row._id),
      resourceType: 'Product',
      changeType: row.createdAt > since ? 'created' : 'updated',
      updatedAt: row.updatedAt.toISOString(),
    })),
    ...orders.map((row) => ({
      sourceRecordId: String(row._id),
      resourceType: 'Order',
      changeType: row.createdAt > since ? 'created' : 'updated',
      updatedAt: row.updatedAt.toISOString(),
    })),
  ]
    .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt))
    .slice(0, limit)
    .map((row) => ({
      ...row,
      ecosystemId: 'unified-commerce-ecosystem',
      componentId: 'padira-site',
      siteId: currentSiteKey(),
      schemaVersion: '1.0.0',
      provenance: { source: 'updatedAt-indexed-records', tombstones: false },
    }));
  return NextResponse.json(
    {
      data,
      meta: {
        since: since.toISOString(),
        limit,
        complete: false,
        supportsDeletionTombstones: false,
        supportsDurableEvents: false,
        nextSince: data.at(-1)?.updatedAt ?? since.toISOString(),
        schemaVersion: '1.0.0',
      },
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

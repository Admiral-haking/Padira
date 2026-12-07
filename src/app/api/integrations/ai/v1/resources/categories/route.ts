import { NextRequest, NextResponse } from 'next/server';
import { CategoryModel } from '@/services/integrations/ai-data';
import { connectMongoose } from '@/lib/mongoose';
import { requireAiIntegration } from '@/integrations/ai/auth';
import { currentSiteKey, siteVisibilityFilter } from '@/services/settings/siteScope';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const denied = requireAiIntegration(req, 'integration:catalog');
  if (denied) return denied;
  const rawLimit = Number(new URL(req.url).searchParams.get('limit') ?? 100);
  const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, Math.floor(rawLimit))) : 100;
  await connectMongoose();
  const rows = await CategoryModel.find({ ...siteVisibilityFilter() })
    .select('_id name slug parentId ancestors depth position isActive sites createdAt updatedAt')
    .sort({ depth: 1, position: 1, _id: 1 })
    .limit(limit)
    .lean();
  return NextResponse.json(
    {
      data: rows.map((row) => ({
        ecosystemId: 'unified-commerce-ecosystem',
        componentId: 'padira-site',
        siteId: currentSiteKey(),
        sourceRecordId: String(row._id),
        resourceType: 'Category',
        schemaVersion: '1.0.0',
        name: row.name,
        slug: row.slug,
        parentId: row.parentId ? String(row.parentId) : null,
        ancestors: row.ancestors.map(String),
        depth: row.depth,
        position: row.position,
        isActive: row.isActive,
        sites: row.sites,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      })),
      meta: { limit, truncated: rows.length === limit, schemaVersion: '1.0.0' },
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

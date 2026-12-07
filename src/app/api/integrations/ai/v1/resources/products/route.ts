import { NextRequest, NextResponse } from 'next/server';
import { Types } from 'mongoose';
import { ProductModel } from '@/services/integrations/ai-data';
import { connectMongoose } from '@/lib/mongoose';
import { requireAiIntegration } from '@/integrations/ai/auth';
import {
  decodeCursor,
  encodeCursor,
  serializeProduct,
  siteVisibilityFilter,
} from '@/integrations/ai/resources';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const denied = requireAiIntegration(req, 'integration:catalog');
  if (denied) return denied;
  const url = new URL(req.url);
  const rawLimit = Number(url.searchParams.get('limit') ?? 50);
  const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, Math.floor(rawLimit))) : 50;
  const cursor = decodeCursor(url.searchParams.get('cursor'));
  if (url.searchParams.has('cursor') && !cursor)
    return NextResponse.json({ error: 'invalid_cursor' }, { status: 400 });
  await connectMongoose();
  const filter: Record<string, unknown> = { $and: [siteVisibilityFilter()] };
  if (cursor && Types.ObjectId.isValid(cursor.id))
    (filter.$and as unknown[]).push({
      $or: [
        { updatedAt: { $gt: cursor.updatedAt } },
        { updatedAt: cursor.updatedAt, _id: { $gt: new Types.ObjectId(cursor.id) } },
      ],
    });
  const rows = await ProductModel.find(filter)
    .select('_id title slug brand status sites categories variants createdAt updatedAt')
    .sort({ updatedAt: 1, _id: 1 })
    .limit(limit + 1)
    .lean();
  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const last = page.at(-1);
  return NextResponse.json(
    {
      data: page.map((row) => serializeProduct(row as never)),
      meta: {
        limit,
        hasMore,
        nextCursor:
          hasMore && last
            ? encodeCursor({ updatedAt: last.updatedAt, id: String(last._id) })
            : null,
        schemaVersion: '1.0.0',
      },
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

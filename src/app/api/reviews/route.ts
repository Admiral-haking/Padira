import { NextRequest, NextResponse } from 'next/server';
import { connectMongoose } from '@/lib/mongoose';
import { requirePermission } from '@/lib/auth';
import { ProductReviewModel } from '@/business/model-access/reviews/ProductReview';
import { importAllDigikalaReviews } from '@/services/reviews/digikalaReviewImport';
import { logErrorLater } from '@/observability/error-log';

const ALLOWED_STATUSES = new Set(['pending', 'published']);

function toIso(value: Date | string | undefined | null): string | null {
  if (!value) return null;
  if (value instanceof Date) {
    return value.toISOString();
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

export async function GET(request: NextRequest) {
  await connectMongoose();
  await requirePermission(request, 'orders:read');

  const url = new URL(request.url);
  const status = url.searchParams.get('status');
  const page = Math.max(1, Number(url.searchParams.get('page') ?? 1) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get('pageSize') ?? 20) || 20));

  const query: Record<string, unknown> = {};
  if (status && ALLOWED_STATUSES.has(status)) {
    query.status = status;
  }

  const [items, total] = await Promise.all([
    ProductReviewModel.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .lean(),
    ProductReviewModel.countDocuments(query),
  ]);

  const data = items.map((item) => ({
    id: item._id.toString(),
    productId: item.productId?.toString?.() ?? '',
    productSlug: item.productSlug,
    productTitle: item.productTitle,
    variantSummary: item.variantSummary ?? undefined,
    rating: item.rating,
    comment: item.comment ?? undefined,
    source: item.source ?? 'site',
    sourceReviewId: item.sourceReviewId ?? undefined,
    sourceMeta:
      item.sourceMeta && typeof item.sourceMeta === 'object' ? item.sourceMeta : undefined,
    status: item.status,
    orderNumber: item.orderNumber ?? undefined,
    lineKey: item.lineKey,
    createdAt: toIso(item.createdAt),
    publishedAt: toIso(item.publishedAt),
    publishedBy: item.publishedBy ? item.publishedBy.toString() : undefined,
  }));

  return NextResponse.json({
    data: {
      items: data,
      total,
      page,
      pageSize,
    },
  });
}

export async function POST(request: NextRequest) {
  await connectMongoose();
  await requirePermission(request, 'orders:write');

  let result;
  try {
    result = await importAllDigikalaReviews();
    if (!result.ok) {
      const status = result.reason === 'mapping_not_found' ? 404 : 502;
      console.warn('digikala review import failed', {
        reason: result.reason,
        message: result.message,
      });
      return NextResponse.json({ error: result.message, code: result.reason }, { status });
    }
    if (result.failedProducts.length > 0) {
      console.warn('digikala review import completed with product failures', {
        scannedProducts: result.scannedProducts,
        imported: result.imported,
        skipped: result.skipped,
        totalFetched: result.totalFetched,
        failedProducts: result.failedProducts.slice(0, 10),
      });
    }
  } catch (error) {
    logErrorLater({
      category: 'sync',
      source: 'reviews.digikala.import',
      error,
    });
    return NextResponse.json(
      { error: 'ورود نظرات دیجی‌کالا با خطای داخلی متوقف شد.' },
      { status: 500 },
    );
  }

  return NextResponse.json({ data: result });
}

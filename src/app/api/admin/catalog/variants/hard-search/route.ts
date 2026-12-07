import { searchVariantsWithDisplayName } from '@/services/catalog/variantsService';
import { connectMongoose } from '@/lib/mongoose';
import { logErrorLater } from '@/observability/error-log';
import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    await connectMongoose();
    const params = req.nextUrl.searchParams;
    const q = params.get('q') ?? '';
    const limitParam = params.get('limit');
    const pageParam = params.get('page');
    const limit = limitParam ? Number(limitParam) : 50;
    const page = pageParam ? Number(pageParam) : undefined;

    const res = await Promise.all([
      ...q
        .split(' ')
        .filter((x) => x.length > 1)
        .map((x) => searchVariantsWithDisplayName(x, page, limit)),
      searchVariantsWithDisplayName(q, page, limit),
    ]);

    return NextResponse.json(
      res.filter((x) => x.data.length),
      {
        headers: { 'Cache-Control': 'private, no-store, max-age=0, must-revalidate' },
      },
    );
  } catch (error) {
    logErrorLater({
      category: 'api',
      source: 'admin.catalog.variants.hard-search',
      error,
      statusCode: 500,
      route: req.nextUrl.pathname,
      method: req.method,
      metadata: {
        q: req.nextUrl.searchParams.get('q') ?? '',
        page: req.nextUrl.searchParams.get('page') ?? '',
      },
    });
    return NextResponse.json({ error: 'Variants could not be loaded' }, { status: 500 });
  }
}

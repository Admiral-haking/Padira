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
    const parsedLimit = limitParam ? Number(limitParam) : 50;
    const parsedPage = pageParam ? Number(pageParam) : 1;
    const idsOnly = params.get('idsOnly') === 'true';
    const limit = Number.isFinite(parsedLimit)
      ? Math.min(idsOnly ? 10_000 : 200, Math.max(1, Math.floor(parsedLimit)))
      : 50;
    const page = Number.isFinite(parsedPage) ? Math.max(1, Math.floor(parsedPage)) : 1;

    const num = (key: string) => {
      // IMPORTANT: an absent param is null and Number(null) === 0, so the naive
      // Number(params.get(key)) turned a missing priceMin/priceMax/discount range
      // into 0 — which the service applied as "price BETWEEN 0 AND 0" and returned
      // an EMPTY list. Treat null/empty as "no filter".
      const raw = params.get(key);
      if (raw === null || raw.trim() === '') return undefined;
      const v = Number(raw);
      return Number.isFinite(v) ? v : undefined;
    };
    const oneOf = <T extends string>(key: string, allowed: T[]): T | undefined => {
      const v = params.get(key) as T | null;
      return v && allowed.includes(v) ? v : undefined;
    };
    const connection = (params.get('connection') ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter((s): s is 'dgk' | 'bsl' | 'snp' | 'none' =>
        ['dgk', 'bsl', 'snp', 'none'].includes(s),
      );
    const sortValue = params.get('sort');
    const sort =
      sortValue === 'name-asc' ||
      sortValue === 'price-asc' ||
      sortValue === 'price-desc' ||
      sortValue === 'stock-asc' ||
      sortValue === 'stock-desc' ||
      sortValue === 'updated-desc'
        ? sortValue
        : undefined;

    const res = await searchVariantsWithDisplayName(
      q,
      page,
      limit,
      {
        active: oneOf('active', ['active', 'inactive']),
        stock: oneOf('stock', ['instock', 'outofstock']),
        discount: oneOf('discount', ['has', 'none']),
        stockMismatch: oneOf('stockMismatch', ['has', 'none']),
        connection: connection.length ? connection : undefined,
        priceMin: num('priceMin'),
        priceMax: num('priceMax'),
        discountMin: num('discountMin'),
        discountMax: num('discountMax'),
        sort,
      },
      idsOnly,
    );

    return NextResponse.json(res, {
      headers: {
        'Cache-Control': 'private, no-store, max-age=0, must-revalidate',
      },
    });
  } catch (error) {
    logErrorLater({
      category: 'api',
      source: 'admin.catalog.variants.search',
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

import { NextRequest, NextResponse } from 'next/server';

import { logErrorLater } from '@/observability/error-log';
import { isSnappPayRequestAuthorized } from '@/services/snapppay/auth';
import { SNAPPPAY_JSON_HEADERS } from '@/services/snapppay/constants';
import { getSnappPayProduct } from '@/services/snapppay/search-feed';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * One product by id, slug or SKU — the fast refresh path SnappPay asks for so
 * high-traffic products can be re-read without walking the whole feed.
 * `GET /api/snapppay/products/<id|slug|sku>`
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ key: string }> },
): Promise<NextResponse> {
  if (!isSnappPayRequestAuthorized(req)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const { key } = await context.params;

  try {
    const product = await getSnappPayProduct(decodeURIComponent(key ?? ''));
    if (!product) {
      return NextResponse.json({ error: 'not_found' }, { status: 404 });
    }

    return NextResponse.json({ product }, { headers: SNAPPPAY_JSON_HEADERS });
  } catch (error) {
    logErrorLater({
      category: 'api',
      source: 'snapppay.products.single',
      error,
      statusCode: 500,
      route: req.nextUrl.pathname,
      method: req.method,
    });
    return NextResponse.json({ error: 'feed_unavailable' }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from 'next/server';

import { logErrorLater } from '@/observability/error-log';
import { isSnappPayRequestAuthorized } from '@/services/snapppay/auth';
import { SNAPPPAY_JSON_HEADERS } from '@/services/snapppay/constants';
import {
  getSnappPayFeed,
  normalizePageSize,
  parsePositiveInt,
} from '@/services/snapppay/search-feed';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Product feed for SearchChoice crawlers.
 * `GET /api/searchchoice/products?page=1&size=100`
 */
export async function GET(req: NextRequest): Promise<NextResponse> {
  if (!isSnappPayRequestAuthorized(req)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  try {
    const params = req.nextUrl.searchParams;
    const page = parsePositiveInt(params.get('page'), 1);
    const size = normalizePageSize(params.get('size') ?? params.get('per_page'));

    return NextResponse.json(await getSnappPayFeed(page, size), {
      headers: SNAPPPAY_JSON_HEADERS,
    });
  } catch (error) {
    logErrorLater({
      category: 'api',
      source: 'searchchoice.products.feed',
      error,
      statusCode: 500,
      route: req.nextUrl.pathname,
      method: req.method,
    });
    return NextResponse.json({ error: 'feed_unavailable' }, { status: 500 });
  }
}

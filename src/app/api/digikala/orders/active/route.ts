import { dgkApiRoutes } from '@/digikala/constants/routes';
import {
  upsertDgkActiveOrderTracker,
  type IDgkOrderResponse,
} from '@/services/digikala/sync-active-orders';
import { getDgkSelfTokenHeaders } from '@/digikala/utils/user-agent';
import { jsonError } from '@/lib/http';
import { connectMongoose } from '@/lib/mongoose';
import { logErrorLater } from '@/observability/error-log';
import { Get } from '@/services/http/client';
import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

// Documented filters for GET /orders. Anything else the client sends is dropped
// so the upstream request stays valid.
const FORWARDED_PARAMS = ['size', 'sort', 'order', 'search[search_term]', 'search[created_today]'];

export async function GET(req: NextRequest): Promise<NextResponse> {
  await connectMongoose();

  const url = new URL(req.url);
  const vendorId = url.searchParams.get('vendorId');
  const pageParam = url.searchParams.get('page');

  const page = pageParam ? Number(pageParam) : 1;
  if (!vendorId) return NextResponse.json({ error: 'vendorId is needed' }, { status: 400 });

  // Filtering happens upstream: the panel used to filter only the 50 rows it had
  // already loaded, so an order on page 3 looked like it did not exist.
  const upstream = new URLSearchParams({
    page: String(page),
    size: url.searchParams.get('size') || '50',
    sort: url.searchParams.get('sort') || 'order_created_at',
    order: url.searchParams.get('order') || 'desc',
  });
  for (const key of FORWARDED_PARAMS) {
    const value = url.searchParams.get(key);
    if (value) upstream.set(key, value);
  }

  try {
    const res = await Get<IDgkOrderResponse>(dgkApiRoutes.active_orders.concat(`?${upstream}`), {
      ...(await getDgkSelfTokenHeaders(vendorId)),
    });

    const items = res?.data?.items ?? [];
    const syncResults = await Promise.allSettled(
      items.map((item) => upsertDgkActiveOrderTracker(vendorId, item)),
    );
    const failed = syncResults.filter((result) => result.status === 'rejected');
    if (failed.length > 0) {
      logErrorLater({
        category: 'marketplace',
        source: 'digikala.orders.active.tracking-upsert',
        error: new Error('digikala_active_orders_tracking_upsert_failed'),
        route: req.nextUrl.pathname,
        method: req.method,
        metadata: { vendorId, page, failed: failed.length, total: items.length },
      });
    }

    const response = NextResponse.json(res);
    response.headers.set('Cache-Control', 'private, max-age=20, stale-while-revalidate=40');
    return response;
  } catch (error) {
    logErrorLater({
      category: 'marketplace',
      source: 'digikala.orders.active',
      error,
      statusCode: 502,
      route: req.nextUrl.pathname,
      method: req.method,
      metadata: { vendorId, page },
    });
    return jsonError(502, 'Digikala active orders could not be loaded');
  }
}

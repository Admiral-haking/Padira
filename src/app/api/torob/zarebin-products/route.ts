import { NextRequest, NextResponse } from 'next/server';

import { TOROB_JSON_HEADERS, TOROB_PAGE_SIZE } from '@/services/torob/constants';
import { getTorobLegacyProducts, parseTorobPositiveInt } from '@/services/torob/product-feed';

export const runtime = 'nodejs';

export async function GET(req: NextRequest): Promise<NextResponse> {
  const params = req.nextUrl.searchParams;
  const page = parseTorobPositiveInt(params.get('page'), 1);
  const result = await getTorobLegacyProducts({
    page,
    pageSize: TOROB_PAGE_SIZE,
    productIdOrSlug: params.get('product_id'),
    pageUrl: params.get('page_url') ?? params.get('url'),
  });

  return NextResponse.json(
    {
      count: String(result.total),
      total_pages_count: String(result.totalPages),
      products: result.products,
    },
    { headers: TOROB_JSON_HEADERS },
  );
}

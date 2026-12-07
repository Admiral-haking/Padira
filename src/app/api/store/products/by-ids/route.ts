import { NextRequest, NextResponse } from 'next/server';

import { loadProductCardsByIds } from '@/views/store/components/product-loader';

export const runtime = 'nodejs';

/** Hard cap so a hand-crafted query cannot ask for the whole catalog. */
const MAX_IDS = 20;

/**
 * Public product-card lookup by id, used by the recently-viewed row.
 *
 * Recently-viewed lives in localStorage as ids only, never as cached card data:
 * a price or stock state written weeks ago would be shown as current, and a wrong
 * price on a storefront is worse than no row at all. `loadProductCardsByIds`
 * scopes to the current site, so this cannot surface the other storefront's
 * catalog.
 */
export async function GET(req: NextRequest): Promise<NextResponse> {
  const raw = req.nextUrl.searchParams.get('ids') ?? '';
  const ids = raw
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean)
    .slice(0, MAX_IDS);

  if (ids.length === 0) {
    return NextResponse.json({ products: [] });
  }

  const products = await loadProductCardsByIds(ids);
  return NextResponse.json(
    { products },
    // Per-visitor list, so it must not land in a shared cache; the row is below
    // the fold and off the critical path either way.
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}

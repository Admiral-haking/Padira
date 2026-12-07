import { NextRequest, NextResponse } from 'next/server';

import { requirePermission } from '@/lib/auth';
import { loadDigikalaTransferSourceSnapshot } from '@/services/digikala/transfer-source-snapshot';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  await requirePermission(request, 'products:read');
  const sourceVendorId = String(request.nextUrl.searchParams.get('sourceVendorId') ?? '').trim();
  const productId = String(request.nextUrl.searchParams.get('productId') ?? '').trim();
  const forceRefresh = request.nextUrl.searchParams.get('refresh') === '1';
  if (!sourceVendorId || !/^\d+$/.test(productId))
    return NextResponse.json(
      { ok: false, error: 'sourceVendorId و productId معتبر لازم است' },
      { status: 400 },
    );
  try {
    const result = await loadDigikalaTransferSourceSnapshot({
      sourceVendorId,
      productId,
      forceRefresh,
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        code: 'DIGIKALA_SOURCE_SNAPSHOT_FAILED',
        error: error instanceof Error ? error.message : 'خواندن دادهٔ مبدأ ناموفق بود',
      },
      { status: 502 },
    );
  }
}

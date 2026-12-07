import { NextRequest, NextResponse } from 'next/server';

import { requirePermission } from '@/lib/auth';
import { getTapsiShopClient, TapsiShopError } from '@/tapsishop/client';

export const runtime = 'nodejs';

export async function PUT(req: NextRequest) {
  await requirePermission(req, 'orders:write');
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, code: 'INVALID_JSON' }, { status: 400 });
  }
  const input = body as {
    pickupCode?: unknown;
    isAcceptableCourier?: unknown;
    includeShippingBundleProductDetails?: unknown;
  };
  const pickupCode = String(input.pickupCode ?? '').trim();
  if (
    !pickupCode ||
    typeof input.isAcceptableCourier !== 'boolean' ||
    typeof input.includeShippingBundleProductDetails !== 'boolean'
  ) {
    return NextResponse.json({ ok: false, code: 'TAPSI_INVALID_COURIER_REVIEW' }, { status: 422 });
  }
  try {
    return NextResponse.json(
      await getTapsiShopClient().reviewCourier({
        pickupCode,
        isAcceptableCourier: input.isAcceptableCourier,
        includeShippingBundleProductDetails: input.includeShippingBundleProductDetails,
      }),
    );
  } catch (error) {
    const status = error instanceof TapsiShopError ? error.status : 502;
    return NextResponse.json(
      {
        ok: false,
        code: error instanceof TapsiShopError ? error.code : 'TAPSI_REQUEST_FAILED',
        message: error instanceof Error ? error.message : 'ثبت نتیجه احراز پیک انجام نشد',
      },
      { status },
    );
  }
}

import { NextRequest, NextResponse } from 'next/server';

import { requirePermission } from '@/lib/auth';
import { getTapsiShopClient, TapsiShopError } from '@/tapsishop/client';

export const runtime = 'nodejs';

type Context = { params: Promise<{ pickupCode: string }> };

export async function GET(req: NextRequest, context: Context) {
  await requirePermission(req, 'orders:read');
  const { pickupCode } = await context.params;
  if (!pickupCode?.trim())
    return NextResponse.json({ ok: false, code: 'PICKUP_CODE_REQUIRED' }, { status: 400 });
  try {
    return NextResponse.json(await getTapsiShopClient().courier(pickupCode));
  } catch (error) {
    const status = error instanceof TapsiShopError ? error.status : 502;
    return NextResponse.json(
      {
        ok: false,
        code: error instanceof TapsiShopError ? error.code : 'TAPSI_REQUEST_FAILED',
        message: error instanceof Error ? error.message : 'دریافت اطلاعات پیک انجام نشد',
      },
      { status },
    );
  }
}

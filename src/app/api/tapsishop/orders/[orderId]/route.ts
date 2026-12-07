import { NextRequest, NextResponse } from 'next/server';

import { requirePermission } from '@/lib/auth';
import { getTapsiShopClient, TapsiShopError } from '@/tapsishop/client';

export const runtime = 'nodejs';

type Context = { params: Promise<{ orderId: string }> };

export async function GET(req: NextRequest, context: Context) {
  await requirePermission(req, 'orders:read');
  const { orderId } = await context.params;
  if (!orderId?.trim())
    return NextResponse.json({ ok: false, code: 'ORDER_ID_REQUIRED' }, { status: 400 });
  try {
    return NextResponse.json(await getTapsiShopClient().orderDetails(orderId));
  } catch (error) {
    const status = error instanceof TapsiShopError ? error.status : 502;
    return NextResponse.json(
      {
        ok: false,
        code: error instanceof TapsiShopError ? error.code : 'TAPSI_REQUEST_FAILED',
        message: error instanceof Error ? error.message : 'دریافت جزئیات سفارش انجام نشد',
      },
      { status },
    );
  }
}

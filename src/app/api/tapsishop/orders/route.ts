import { NextRequest, NextResponse } from 'next/server';

import { requirePermission } from '@/lib/auth';
import { getTapsiShopClient, TapsiShopError } from '@/tapsishop/client';
import { TapsiOrderFilterSchema } from '@/tapsishop/contracts';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  await requirePermission(req, 'orders:read');
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, code: 'INVALID_JSON' }, { status: 400 });
  }
  const parsed = TapsiOrderFilterSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, code: 'TAPSI_INVALID_ORDER_FILTER', fields: parsed.error.flatten() },
      { status: 422 },
    );
  }
  try {
    return NextResponse.json(await getTapsiShopClient().listOrders(parsed.data));
  } catch (error) {
    const status = error instanceof TapsiShopError ? error.status : 502;
    return NextResponse.json(
      {
        ok: false,
        code: error instanceof TapsiShopError ? error.code : 'TAPSI_REQUEST_FAILED',
        message: error instanceof Error ? error.message : 'دریافت سفارش‌های تپسی‌شاپ انجام نشد',
      },
      { status },
    );
  }
}

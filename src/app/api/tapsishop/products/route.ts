import { NextRequest, NextResponse } from 'next/server';

import { requirePermission } from '@/lib/auth';
import { getTapsiShopClient, TapsiShopError } from '@/tapsishop/client';
import {
  summarizeTapsiProductUpdate,
  TapsiProductUpdateRequestSchema,
} from '@/tapsishop/contracts';

export const runtime = 'nodejs';

function providerError(error: unknown) {
  const status = error instanceof TapsiShopError ? error.status : 502;
  return NextResponse.json(
    {
      ok: false,
      code: error instanceof TapsiShopError ? error.code : 'TAPSI_REQUEST_FAILED',
      message: error instanceof Error ? error.message : 'ارتباط با تپسی‌شاپ انجام نشد',
    },
    { status: status >= 400 && status < 600 ? status : 502 },
  );
}

export async function GET(req: NextRequest) {
  await requirePermission(req, 'products:read');
  const page = Math.max(1, Math.floor(Number(req.nextUrl.searchParams.get('page') ?? 1) || 1));
  const pageSize = Math.min(
    100,
    Math.max(1, Math.floor(Number(req.nextUrl.searchParams.get('pageSize') ?? 50) || 50)),
  );
  try {
    return NextResponse.json(await getTapsiShopClient().listProducts(page, pageSize));
  } catch (error) {
    return providerError(error);
  }
}

export async function PUT(req: NextRequest) {
  await requirePermission(req, 'products:write');
  const idempotencyKey = req.headers.get('x-idempotency-key')?.trim();
  if (!idempotencyKey || idempotencyKey.length < 16 || idempotencyKey.length > 200) {
    return NextResponse.json(
      { ok: false, code: 'TAPSI_IDEMPOTENCY_KEY_REQUIRED' },
      { status: 400 },
    );
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, code: 'INVALID_JSON' }, { status: 400 });
  }
  const parsed = TapsiProductUpdateRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, code: 'TAPSI_INVALID_PRODUCT_UPDATE', fields: parsed.error.flatten() },
      { status: 422 },
    );
  }
  try {
    const response = await getTapsiShopClient().updateProducts(parsed.data.products);
    const result = summarizeTapsiProductUpdate(parsed.data.products, response);
    return NextResponse.json({
      ok: result.businessStatus === 'verified',
      idempotencyKey,
      ...result,
      providerResponse: response,
    });
  } catch (error) {
    return providerError(error);
  }
}

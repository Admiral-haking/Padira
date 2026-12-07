import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { listBalances, upsertBalance } from '@/services/wms/balanceService';
import { wmsBalanceSchema } from '@/services/wms/request-schemas';

export const runtime = 'nodejs';

function intParam(value: string | null, fallback: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'wms:read');
    const params = req.nextUrl.searchParams;
    return NextResponse.json(
      await listBalances({
        q: params.get('q') ?? undefined,
        status: params.get('status') ?? undefined,
        warehouseCode: params.get('warehouseCode') ?? undefined,
        binCode: params.get('binCode') ?? undefined,
        ownerCode: params.get('ownerCode') ?? undefined,
        page: intParam(params.get('page'), 1),
        limit: intParam(params.get('limit'), 30),
      }),
    );
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(500, error instanceof Error ? error.message : 'خطا در دریافت موجودی مکانی.');
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requirePermission(req, 'wms:write');
    const payload = wmsBalanceSchema.parse(await req.json());
    return NextResponse.json({
      ok: true,
      balance: await upsertBalance({
        ...payload,
        actorId: user._id.toString(),
        source: 'admin-panel',
      }),
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'ورودی موجودی معتبر نیست.', issues: error.issues },
        { status: 422 },
      );
    }
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(400, error instanceof Error ? error.message : 'خطا در ثبت موجودی مکانی.');
  }
}

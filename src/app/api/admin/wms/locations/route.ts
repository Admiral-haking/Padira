import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import {
  generateLocations,
  generateLocationsSchema,
  listLocations,
  locationInputSchema,
  upsertLocation,
} from '@/services/wms/locationService';

export const runtime = 'nodejs';

const requestSchema = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('single'), location: locationInputSchema }),
  z.object({ mode: z.literal('generate'), config: generateLocationsSchema }),
]);

function intParam(value: string | null, fallback: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'wms:read');
    const params = req.nextUrl.searchParams;
    return NextResponse.json(
      await listLocations({
        warehouseCode: params.get('warehouseCode') ?? undefined,
        zoneCode: params.get('zoneCode') ?? undefined,
        aisleCode: params.get('aisleCode') ?? undefined,
        active: params.get('active') ?? undefined,
        q: params.get('q') ?? undefined,
        page: intParam(params.get('page'), 1),
        limit: intParam(params.get('limit'), 50),
      }),
    );
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(500, error instanceof Error ? error.message : 'خطا در دریافت مکان‌های انبار.');
  }
}

export async function POST(req: NextRequest) {
  try {
    await requirePermission(req, 'wms:write');
    const payload = requestSchema.parse(await req.json());
    if (payload.mode === 'single') {
      return NextResponse.json({ ok: true, location: await upsertLocation(payload.location) });
    }
    return NextResponse.json({ ok: true, locations: await generateLocations(payload.config) });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'ورودی مکان انبار معتبر نیست.', issues: error.issues },
        { status: 422 },
      );
    }
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(400, error instanceof Error ? error.message : 'خطا در ثبت مکان انبار.');
  }
}

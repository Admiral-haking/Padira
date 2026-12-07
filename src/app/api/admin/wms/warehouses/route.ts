import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { connectMongoose } from '@/lib/mongoose';
import WmsWarehouseModel from '@/business/model-access/wms/WmsWarehouse';
import WmsLocationModel from '@/business/model-access/wms/WmsLocation';

export const runtime = 'nodejs';

const upsertSchema = z.object({
  code: z.string().trim().min(1),
  name: z.string().trim().min(1),
  address: z.string().trim().optional(),
  ownerCode: z.string().trim().optional(),
  dimensions: z
    .object({
      width: z.coerce.number().positive(),
      depth: z.coerce.number().positive(),
      height: z.coerce.number().positive(),
    })
    .optional(),
  active: z.boolean().optional(),
});

export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'wms:read');
    await connectMongoose();
    const defined = await WmsWarehouseModel.find().sort({ code: 1 }).lean().exec();
    // Always surface warehouse codes that already have locations, even if no
    // WmsWarehouse doc exists yet — so legacy data still shows in the switcher.
    const codesWithLocations: string[] = await WmsLocationModel.distinct('warehouseCode').exec();
    const known = new Set(defined.map((w) => w.code));
    const derived = codesWithLocations
      .filter((code) => code && !known.has(code))
      .map((code) => ({ code, name: code, active: true, derived: true }));
    const list = [...defined, ...derived];
    if (!list.length) list.push({ code: 'MAIN', name: 'انبار اصلی', active: true } as never);
    return NextResponse.json({ data: list });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(500, error instanceof Error ? error.message : 'خطا در دریافت انبارها.');
  }
}

export async function POST(req: NextRequest) {
  try {
    await requirePermission(req, 'wms:admin');
    await connectMongoose();
    const body = upsertSchema.parse(await req.json());
    const code = body.code.trim().toUpperCase();
    const warehouse = await WmsWarehouseModel.findOneAndUpdate(
      { code },
      { $set: { ...body, code } },
      { upsert: true, new: true },
    )
      .lean()
      .exec();
    return NextResponse.json({ data: warehouse });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'ورودی انبار معتبر نیست.', issues: error.issues },
        { status: 422 },
      );
    }
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(400, error instanceof Error ? error.message : 'خطا در ثبت انبار.');
  }
}

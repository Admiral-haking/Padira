import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { analyzeWarehouseImage } from '@/services/wms/warehouseImageAnalysis';
import { upsertLocation } from '@/services/wms/locationService';

export const runtime = 'nodejs';

const imageSchema = z.object({
  imageBase64: z.string().min(1),
  mediaType: z.enum(['image/png', 'image/jpeg', 'image/webp', 'image/gif']),
  name: z.string().trim().max(160).optional(),
});

const requestSchema = z
  .object({
    imageBase64: z.string().min(1).optional(),
    mediaType: z.enum(['image/png', 'image/jpeg', 'image/webp', 'image/gif']).optional(),
    images: z.array(imageSchema).min(1).max(8).optional(),
    warehouseCode: z.string().trim().min(1).default('MAIN'),
    // When true, the analyzed layout is persisted as WMS locations; otherwise it's
    // returned as a preview for the operator to confirm first.
    persist: z.boolean().default(false),
  })
  .superRefine((value, ctx) => {
    if (value.images?.length) return;
    if (value.imageBase64 && value.mediaType) return;
    ctx.addIssue({
      code: 'custom',
      path: ['images'],
      message: 'حداقل یک تصویر برای تحلیل انبار لازم است.',
    });
  });

export async function POST(req: NextRequest) {
  try {
    await requirePermission(req, 'wms:write');
    const body = requestSchema.parse(await req.json());

    const images =
      body.images?.length && Array.isArray(body.images)
        ? body.images
        : [{ imageBase64: body.imageBase64!, mediaType: body.mediaType! }];

    const analysis = await analyzeWarehouseImage({ images, warehouseCode: body.warehouseCode });

    if (!body.persist) {
      return NextResponse.json({ ok: true, analysis, created: 0 });
    }

    const stamp = Date.now().toString(36).toUpperCase();
    let created = 0;
    for (let i = 0; i < analysis.items.length; i += 1) {
      const it = analysis.items[i];
      const code = `${it.zoneCode}-${it.type}-${stamp}${i.toString(36)}`;
      await upsertLocation({
        warehouseCode: body.warehouseCode,
        zoneCode: it.zoneCode,
        aisleCode: 'PLAN',
        rackCode: code,
        bayCode: '01',
        tierCode: '01',
        binCode: code,
        type: it.type,
        rotationY: it.rotationY,
        position: { x: it.x, y: it.height / 2, z: it.z },
        dimensions: { width: it.width, height: it.height, depth: it.depth },
        capacity: { maxUnits: it.type === 'rack' || it.type === 'shelf' ? 80 : 0 },
        active: true,
      } as any);
      created += 1;
    }

    return NextResponse.json({ ok: true, analysis, created });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'ورودی تحلیل تصویر معتبر نیست.', issues: error.issues },
        { status: 422 },
      );
    }
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(400, error instanceof Error ? error.message : 'خطا در تحلیل تصویر انبار.');
  }
}

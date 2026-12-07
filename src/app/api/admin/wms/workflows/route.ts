import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { createWorkflow, listWorkflows, WMS_WORKFLOW_TYPES } from '@/services/wms/workflowService';
import { nonnegativeWmsQuantitySchema } from '@/services/wms/quantity-schema';

export const runtime = 'nodejs';

const lineSchema = z.object({
  productId: z.string().optional(),
  variantId: z.string().optional(),
  sku: z.string().optional(),
  barcode: z.string().optional(),
  quantity: nonnegativeWmsQuantitySchema,
  fromBinCode: z.string().optional(),
  toBinCode: z.string().optional(),
  lotNo: z.string().optional(),
  serialNo: z.string().optional(),
  expiresAt: z.string().optional(),
  reasonCode: z.string().optional(),
  metadata: z.unknown().optional(),
});

const workflowSchema = z.object({
  type: z.enum(WMS_WORKFLOW_TYPES as [string, ...string[]]),
  code: z.string().optional(),
  status: z
    .enum(['draft', 'open', 'planned', 'in-progress', 'blocked', 'completed', 'cancelled'])
    .optional(),
  priority: z.coerce.number().optional(),
  warehouseCode: z.string().optional(),
  ownerCode: z.string().optional(),
  sourceRef: z.string().optional(),
  assignedTo: z.string().optional(),
  dockCode: z.string().optional(),
  yardSlotCode: z.string().optional(),
  scheduledAt: z.string().optional(),
  dueAt: z.string().optional(),
  notes: z.string().optional(),
  lines: z.array(lineSchema).optional(),
  sensor: z.unknown().optional(),
  automation: z.unknown().optional(),
  voice: z.unknown().optional(),
  metadata: z.unknown().optional(),
});

function intParam(value: string | null, fallback: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'wms:read');
    const params = req.nextUrl.searchParams;
    return NextResponse.json(
      await listWorkflows({
        type: params.get('type') ?? undefined,
        status: params.get('status') ?? undefined,
        warehouseCode: params.get('warehouseCode') ?? undefined,
        q: params.get('q') ?? undefined,
        page: intParam(params.get('page'), 1),
        limit: intParam(params.get('limit'), 30),
      }),
    );
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(500, error instanceof Error ? error.message : 'خطا در دریافت عملیات WMS.');
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requirePermission(req, 'wms:write');
    const payload = workflowSchema.parse(await req.json());
    return NextResponse.json({
      ok: true,
      workflow: await createWorkflow({ ...payload, createdBy: user._id.toString() } as never),
    });
  } catch (error) {
    if (error instanceof z.ZodError)
      return NextResponse.json(
        { error: 'ورودی معتبر نیست.', issues: error.issues },
        { status: 422 },
      );
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(400, error instanceof Error ? error.message : 'خطا در ایجاد عملیات WMS.');
  }
}

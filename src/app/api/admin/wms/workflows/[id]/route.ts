import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { actorFromUser, logAuditLater, requestContext } from '@/observability/audit-log';
import { transitionWorkflow } from '@/services/wms/workflowService';

export const runtime = 'nodejs';

const transitionSchema = z.object({
  status: z.enum(['draft', 'open', 'planned', 'in-progress', 'blocked', 'completed', 'cancelled']),
});

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requirePermission(req, 'wms:write');
    const { id } = await params;
    const payload = transitionSchema.parse(await req.json());
    const workflow = await transitionWorkflow(id, payload.status, user._id.toString());
    logAuditLater({
      action: 'update',
      entity: 'wms-workflow',
      entityId: id,
      summary: `تغییر وضعیت عملیات به ${payload.status}`,
      actor: actorFromUser(user),
      metadata: { status: payload.status },
      ...requestContext(req),
    });
    return NextResponse.json({ ok: true, workflow });
  } catch (error) {
    if (error instanceof z.ZodError)
      return NextResponse.json(
        { error: 'وضعیت معتبر نیست.', issues: error.issues },
        { status: 422 },
      );
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(400, error instanceof Error ? error.message : 'خطا در تغییر وضعیت عملیات.');
  }
}

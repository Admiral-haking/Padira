import { NextRequest, NextResponse } from 'next/server';
import { isValidObjectId } from 'mongoose';

import ImagePromptModel from '@/business/model-access/ai/ImagePrompt';
import { connectMongoose } from '@/lib/mongoose';
import { jsonError } from '@/lib/http';
import { requirePermission } from '@/lib/auth';
import { actorFromRequestHeaders, logAuditLater, requestContext } from '@/observability/audit-log';

export const runtime = 'nodejs';

type RouteContext = { params: Promise<{ id: string }> };

export async function DELETE(req: NextRequest, context: RouteContext): Promise<NextResponse> {
  await requirePermission(req, 'products:write');

  const id = (await context.params)?.id ?? '';

  if (!id || !isValidObjectId(id)) {
    return jsonError(400, 'شناسه پرامپت معتبر نیست.');
  }

  try {
    await connectMongoose();
    const deleted = await ImagePromptModel.findByIdAndDelete(id);
    if (!deleted) {
      return jsonError(404, 'پرامپت یافت نشد.');
    }
    logAuditLater({
      action: 'delete',
      entity: 'aiPrompt',
      entityId: id,
      entityLabel: deleted.name,
      summary: `حذف پرامپت AI ${deleted.name}`,
      actor: actorFromRequestHeaders(req),
      severity: 'high',
      ...requestContext(req),
    });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to delete prompt';
    return jsonError(500, message);
  }
}

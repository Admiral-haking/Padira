import { NextRequest, NextResponse } from 'next/server';
import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { actorFromUser, logAuditLater, requestContext } from '@/observability/audit-log';
import { reconcileVariants } from '@/services/wms/reconcileService';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'wms:read');
    const warehouseCode = req.nextUrl.searchParams.get('warehouseCode') ?? undefined;
    return NextResponse.json(await reconcileVariants({ warehouseCode, fix: false }));
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(500, error instanceof Error ? error.message : 'خطا در گزارش مغایرت موجودی.');
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requirePermission(req, 'wms:admin');
    const warehouseCode = req.nextUrl.searchParams.get('warehouseCode') ?? undefined;
    const result = await reconcileVariants({ warehouseCode, fix: true });
    logAuditLater({
      action: 'update',
      entity: 'wms-reconcile',
      summary: `گزارش آشتی موجودی: ${result.discrepancies.length} مغایرت شناسایی شد؛ اصلاح خودکار مسدود است`,
      actor: actorFromUser(user),
      metadata: {
        warehouseCode,
        discrepancies: result.discrepancies.length,
        repairBlocked: result.repairBlocked,
        reason: result.repairBlockedReason,
      },
      severity: 'high',
      ...requestContext(req),
    });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(500, error instanceof Error ? error.message : 'خطا در گزارش مغایرت موجودی.');
  }
}

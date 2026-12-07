import { bslCreateDiscount, bslDeleteDiscount } from '@/services/basalaam/discount';
import { connectMongoose } from '@/lib/mongoose';
import { actorFromRequestHeaders, logAuditLater, requestContext } from '@/observability/audit-log';
import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

/** POST /api/basalaam/discount  { vendorId, product_ids, discount_percent, active_days? } */
export async function POST(req: NextRequest): Promise<NextResponse> {
  await connectMongoose();
  const body = await req.json().catch(() => ({}));
  const { vendorId, product_ids, discount_percent, active_days } = body ?? {};
  if (!vendorId || !Array.isArray(product_ids) || !product_ids.length || !discount_percent) {
    return NextResponse.json(
      { error: 'vendorId, product_ids, discount_percent لازم است' },
      { status: 400 },
    );
  }
  try {
    const res = await bslCreateDiscount(vendorId, {
      product_ids,
      discount_percent,
      active_days: active_days ? Number(active_days) : undefined,
    });
    logAuditLater({
      action: 'create',
      entity: 'basalaamDiscount',
      entityId: String(vendorId),
      entityLabel: `تخفیف باسلام ${vendorId}`,
      summary: `ایجاد تخفیف ${discount_percent}% باسلام برای ${product_ids.length} کالا`,
      actor: actorFromRequestHeaders(req),
      ...requestContext(req),
      metadata: {
        vendorId,
        productIds: product_ids,
        discountPercent: discount_percent,
        activeDays: active_days,
      },
      severity: 'high',
    });
    return NextResponse.json(res);
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'خطا در ایجاد تخفیف باسلام' },
      { status: err?.status || 400 },
    );
  }
}

/** DELETE /api/basalaam/discount  { vendorId, product_ids } */
export async function DELETE(req: NextRequest): Promise<NextResponse> {
  await connectMongoose();
  const body = await req.json().catch(() => ({}));
  const { vendorId, product_ids } = body ?? {};
  if (!vendorId || !Array.isArray(product_ids) || !product_ids.length) {
    return NextResponse.json({ error: 'vendorId, product_ids لازم است' }, { status: 400 });
  }
  try {
    const res = await bslDeleteDiscount(vendorId, product_ids);
    logAuditLater({
      action: 'delete',
      entity: 'basalaamDiscount',
      entityId: String(vendorId),
      entityLabel: `تخفیف باسلام ${vendorId}`,
      summary: `حذف تخفیف باسلام از ${product_ids.length} کالا`,
      actor: actorFromRequestHeaders(req),
      ...requestContext(req),
      metadata: { vendorId, productIds: product_ids },
      severity: 'high',
    });
    return NextResponse.json(res);
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'خطا در حذف تخفیف باسلام' },
      { status: err?.status || 400 },
    );
  }
}

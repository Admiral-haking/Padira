import { NextRequest, NextResponse } from 'next/server';
import { Types } from 'mongoose';
import { InvoiceModel } from '@/services/integrations/ai-data';
import { connectMongoose } from '@/lib/mongoose';
import { requireAiIntegration } from '@/integrations/ai/auth';
import { currentSiteKey } from '@/services/settings/siteScope';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const denied = requireAiIntegration(req, 'integration:orders');
  if (denied) return denied;
  const url = new URL(req.url);
  const rawLimit = Number(url.searchParams.get('limit') ?? 50);
  const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, Math.floor(rawLimit))) : 50;
  const after = url.searchParams.get('after');
  if (after && !Types.ObjectId.isValid(after))
    return NextResponse.json({ error: 'invalid_after' }, { status: 400 });
  await connectMongoose();
  const filter: Record<string, unknown> = { site: currentSiteKey() };
  if (after) filter._id = { $gt: new Types.ObjectId(after) };
  const rows = await InvoiceModel.find(filter)
    .select(
      '_id number status site lines.qty lines.requestedQty lines.productId lines.variantId lines.sku lines.priceModel lines.unitOfMeasure lines.unitPriceEffective lines.lineTotal subtotal discountTotal shippingTotal grandTotal paymentMethod paidAt refundedAt progress.current createdAt updatedAt',
    )
    .sort({ _id: 1 })
    .limit(limit + 1)
    .lean();
  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  return NextResponse.json(
    {
      data: page.map((order) => ({
        ecosystemId: 'unified-commerce-ecosystem',
        componentId: 'padira-site',
        siteId: currentSiteKey(),
        sourceRecordId: String(order._id),
        resourceType: 'Order',
        schemaVersion: '1.0.0',
        number: order.number,
        status: order.status,
        lines: order.lines.map((line) => ({
          productId: String(line.productId),
          variantId: String(line.variantId),
          sku: line.sku,
          quantity: line.qty ?? line.requestedQty ?? 0,
          unitOfMeasure: line.unitOfMeasure,
          unitPrice: line.unitPriceEffective,
          lineTotal: line.lineTotal,
        })),
        totals: {
          subtotal: order.subtotal,
          discount: order.discountTotal,
          shipping: order.shippingTotal,
          grandTotal: order.grandTotal,
          currency: 'IRR',
        },
        payment: {
          method: order.paymentMethod,
          paidAt: order.paidAt?.toISOString() ?? null,
          refundedAt: order.refundedAt?.toISOString() ?? null,
        },
        progress: order.progress?.current ?? null,
        createdAt: order.createdAt.toISOString(),
        updatedAt: order.updatedAt.toISOString(),
        provenance: { source: 'invoices', customerData: 'excluded' },
      })),
      meta: {
        limit,
        hasMore,
        nextAfter: hasMore && page.at(-1) ? String(page.at(-1)!._id) : null,
        schemaVersion: '1.0.0',
      },
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

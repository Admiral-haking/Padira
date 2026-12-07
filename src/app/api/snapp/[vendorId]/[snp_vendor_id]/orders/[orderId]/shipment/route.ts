import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import { connectMongoose } from '@/lib/mongoose';
import { markSnappOrderShipped } from '@/services/snapp/order-shipment';

export const runtime = 'nodejs';
type Ctx = { params: Promise<{ vendorId: string; snp_vendor_id: string; orderId: string }> };

export async function POST(req: NextRequest, context: Ctx) {
  await requirePermission(req, 'orders:write');
  await connectMongoose();
  const { vendorId: rawVendorId, orderId: rawOrderId } = await context.params;
  const vendorId = decodeURIComponent(rawVendorId);
  const orderId = Number(rawOrderId);
  if (!vendorId || !Number.isSafeInteger(orderId) || orderId <= 0) {
    return NextResponse.json({ error: 'شناسه سفارش معتبر نیست' }, { status: 400 });
  }
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'JSON نامعتبر است' }, { status: 400 });
  }
  const trackingCode = String(body?.trackingCode ?? '').trim();
  const shippingCarrier = String(body?.shippingCarrier ?? '').trim();
  if (!trackingCode || !shippingCarrier) {
    return NextResponse.json({ error: 'کد رهگیری و شرکت ارسال‌کننده الزامی است' }, { status: 422 });
  }
  try {
    return NextResponse.json(
      await markSnappOrderShipped({ vendorId, orderId, trackingCode, shippingCarrier }),
    );
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'ثبت مرسوله انجام نشد' },
      { status: error?.status || 500 },
    );
  }
}

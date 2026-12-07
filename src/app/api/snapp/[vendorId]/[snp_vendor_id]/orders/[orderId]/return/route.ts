import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import { connectMongoose } from '@/lib/mongoose';
import { manuallyReturnSnappOrderInventory } from '@/services/snapp/manual-return';

export const runtime = 'nodejs';
type Ctx = { params: Promise<{ vendorId: string; snp_vendor_id: string; orderId: string }> };

export async function POST(req: NextRequest, context: Ctx) {
  const admin = await requirePermission(req, 'orders:write');
  if (!admin.roles?.includes('admin')) {
    return NextResponse.json(
      { error: 'فقط مدیر سیستم می‌تواند بازگشت دستی موجودی اسنپ‌شاپ را ثبت کند' },
      { status: 403 },
    );
  }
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
  const lines = Array.isArray(body?.lines)
    ? body.lines.map((line: any) => ({
        snpVariantId: String(line?.snpVariantId ?? '').trim(),
        quantity: line?.quantity === undefined ? undefined : Number(line.quantity),
      }))
    : undefined;
  if (lines?.some((line: { snpVariantId: string }) => !line.snpVariantId)) {
    return NextResponse.json({ error: 'شناسه تنوع اسنپ معتبر نیست' }, { status: 422 });
  }

  try {
    return NextResponse.json(
      await manuallyReturnSnappOrderInventory({
        vendorId,
        orderId,
        adminId: String(admin._id),
        reason: String(body?.reason ?? ''),
        lines,
      }),
    );
  } catch (error: any) {
    const message = error?.message || 'بازگشت موجودی انجام نشد';
    const status =
      error?.status ||
      (message.includes('required') ||
      message.includes('invalid') ||
      message.includes('exceeds') ||
      message.includes('not_found') ||
      message.includes('duplicate') ||
      message.includes('ambiguous')
        ? 422
        : 500);
    return NextResponse.json({ error: message }, { status });
  }
}

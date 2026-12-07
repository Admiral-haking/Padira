import { NextRequest, NextResponse } from 'next/server';
import { requirePermission, HttpError } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { connectMongoose } from '@/lib/mongoose';
import { sendBulkSms } from '@/lib/sms';
import { InvoiceModel } from '@/business/model-access/orders/Invoice';
import { currentSiteKey } from '@/services/settings/siteScope';
import { normalizeIranMobile } from '@/utils/iran-mobile';

export const runtime = 'nodejs';

/** Sends one operational message, optionally resolving its receptor from an order. */
export async function POST(req: NextRequest) {
  try {
    await requirePermission(req, 'orders:write');
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    const message = String(body?.message ?? '').trim();
    if (!message || message.length > 500)
      return jsonError(400, 'متن پیامک باید بین ۱ تا ۵۰۰ کاراکتر باشد.');
    let phone = normalizeIranMobile(String(body?.phone ?? ''));
    const orderNumber = String(body?.orderNumber ?? '').trim();
    if (orderNumber) {
      await connectMongoose();
      const invoice = await InvoiceModel.findOne({ number: orderNumber, site: currentSiteKey() })
        .select({ 'addressSnapshot.phone': 1 })
        .lean();
      phone = normalizeIranMobile(String(invoice?.addressSnapshot?.phone ?? ''));
      if (!phone) return jsonError(404, 'برای این سفارش شمارهٔ موبایل معتبر پیدا نشد.');
    }
    if (!phone) return jsonError(400, 'شمارهٔ موبایل معتبر یا شماره سفارش وارد کنید.');
    const result = await sendBulkSms([phone], message, `manual-${currentSiteKey()}-${Date.now()}`);
    return NextResponse.json({ data: { phone, ...result } });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    console.error('Manual SMS failed', error);
    return jsonError(500, 'ارسال پیامک ناموفق بود.');
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { getServiceInfo, setServiceInfo } from '@/services/settings/servicesService';
import { logAuditLater, requestContext } from '@/observability/audit-log';

export const runtime = 'nodejs';

function clean(value: unknown) {
  return String(value ?? '')
    .trim()
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));
}

export async function GET(req: NextRequest) {
  const vendorId = clean(new URL(req.url).searchParams.get('vendorId'));
  if (!vendorId) return NextResponse.json({ error: 'vendorId is required' }, { status: 400 });

  const data = await getServiceInfo<{ sellerCode?: string; seller_code?: string }>(
    'dgk',
    'seller_code',
    vendorId,
  );
  const sellerCode = clean(data?.sellerCode ?? data?.seller_code);
  return NextResponse.json({ vendorId, configured: Boolean(sellerCode), sellerCode });
}

export async function PUT(req: NextRequest) {
  let body: { vendorId?: unknown; sellerCode?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const vendorId = clean(body.vendorId);
  const sellerCode = clean(body.sellerCode);
  if (!vendorId || !sellerCode) {
    return NextResponse.json({ error: 'vendorId and sellerCode are required' }, { status: 400 });
  }

  await setServiceInfo('dgk', 'seller_code', vendorId, { sellerCode });
  logAuditLater({
    action: 'update',
    entity: 'digikalaSellerCode',
    entityId: vendorId,
    entityLabel: vendorId,
    summary: 'ثبت کد فروشندگی دیجی‌کالا',
    severity: 'high',
    metadata: { vendorId, configured: true },
    ...requestContext(req),
  });
  return NextResponse.json({ vendorId, configured: true, sellerCode });
}

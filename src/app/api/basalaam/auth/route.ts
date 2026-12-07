import { bslAuth, bslGetVendorStatus } from '@/services/basalaam/auth';
import { connectMongoose } from '@/lib/mongoose';
import { actorFromRequestHeaders, logAuditLater, requestContext } from '@/observability/audit-log';
import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest): Promise<NextResponse> {
  await connectMongoose();
  const args = await req.json();
  const res = await bslAuth({ ...args, expires: Date.now() + 1e3 * 60 * 60 * 24 * 30 * 11 });
  logAuditLater({
    action: 'update',
    entity: 'basalaamAuth',
    entityId: args?.vendorId ? String(args.vendorId) : undefined,
    entityLabel: args?.vendorId ? `اتصال باسلام ${args.vendorId}` : 'اتصال باسلام',
    summary: 'به‌روزرسانی احراز هویت باسلام',
    actor: actorFromRequestHeaders(req),
    ...requestContext(req),
    metadata: {
      vendorId: args?.vendorId,
      hasToken: Boolean(args?.access_token || args?.accessToken || args?.token),
      expiresAt: Date.now() + 1e3 * 60 * 60 * 24 * 30 * 11,
    },
    severity: 'high',
  });
  return NextResponse.json(res);
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  await connectMongoose();
  const url = new URL(req.url);
  const vendorId = url.searchParams.get('vendorId');
  if (!vendorId) return NextResponse.json({ error: 'vendorId is needed' }, { status: 400 });

  try {
    const res = await bslGetVendorStatus(vendorId);
    return NextResponse.json(res);
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'خطا در بررسی وضعیت توکن باسلام', status: 'خطا' },
      { status: 400 },
    );
  }
}

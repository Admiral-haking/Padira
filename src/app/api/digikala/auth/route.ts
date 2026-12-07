import { dgk_auth_token } from '@/services/digikala/auth';
import generateDgkKeyPair from '@/digikala/utils/generate-pair';
import { connectMongoose } from '@/lib/mongoose';
import { setServiceInfo } from '@/services/settings/servicesService';
import { NextRequest, NextResponse } from 'next/server';
import { logAuditLater, requestContext } from '@/observability/audit-log';

export const runtime = 'nodejs';

export async function GET(req: NextRequest): Promise<NextResponse> {
  await connectMongoose();

  const url = new URL(req.url);
  const vendorId = url.searchParams.get('vendorId');

  if (!vendorId) return NextResponse.json({ error: 'vendorId is needed' }, { status: 400 });

  const { publicKey } = await generateDgkKeyPair(vendorId);

  return NextResponse.json({ publicKey });
}

export async function PUT(req: NextRequest): Promise<NextResponse> {
  await connectMongoose();

  let publicKey: string, privateKey: string, vendorId: string;
  try {
    ({ publicKey, privateKey, vendorId } = await req.json());
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (!vendorId || !publicKey || !privateKey) {
    return NextResponse.json(
      { error: 'vendorId, publicKey, and privateKey are required' },
      { status: 400 },
    );
  }

  try {
    await setServiceInfo('dgk', 'keys', vendorId, { publicKey, privateKey });
    logAuditLater({
      action: 'update',
      entity: 'digikalaAuth',
      entityId: vendorId,
      entityLabel: vendorId,
      summary: 'ذخیره کلیدهای اتصال دیجی‌کالا',
      actor: {
        id: req.headers.get('x-user-id') ?? undefined,
        phone: req.headers.get('x-user-phone') ?? undefined,
        roles: req.headers.get('x-user-roles')?.split(',').filter(Boolean) ?? [],
      },
      severity: 'high',
      metadata: { vendorId, publicKey },
      ...requestContext(req),
    });
    return NextResponse.json({ publicKey });
  } catch (err) {
    console.error('Failed to save Digikala keys', { vendorId }, err);
    return NextResponse.json({ error: 'Failed to save keys' }, { status: 500 });
  }
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  await connectMongoose();

  let vendorId: string, authorization_code: string;
  try {
    ({ vendorId, authorization_code } = await req.json());
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (!vendorId || !authorization_code) {
    return NextResponse.json(
      { error: 'vendorId and authorization_code are required' },
      { status: 400 },
    );
  }

  try {
    const { access_token_expires_at, refresh_token_expires_at } = await dgk_auth_token(
      authorization_code,
      vendorId,
    );
    logAuditLater({
      action: 'update',
      entity: 'digikalaAuth',
      entityId: vendorId,
      entityLabel: vendorId,
      summary: 'اتصال/تمدید توکن دیجی‌کالا',
      actor: {
        id: req.headers.get('x-user-id') ?? undefined,
        phone: req.headers.get('x-user-phone') ?? undefined,
        roles: req.headers.get('x-user-roles')?.split(',').filter(Boolean) ?? [],
      },
      severity: 'high',
      metadata: { vendorId, access_token_expires_at, refresh_token_expires_at },
      ...requestContext(req),
    });
    return NextResponse.json({ access_token_expires_at, refresh_token_expires_at });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Authentication failed';
    console.error('Digikala auth token failed', { vendorId }, err);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}

import { connectMongoose } from '@/lib/mongoose';
import { HttpError, requirePermission } from '@/lib/auth';
import { IServiceType } from '@/business/model-access/settings/serviceInfo';
import { getVendors, setVendors } from '@/services/settings/vendorService';
import { logAuditLater, requestContext } from '@/observability/audit-log';
import { NextRequest, NextResponse } from 'next/server';
import type { Permission } from '@/types';

export const runtime = 'nodejs';

const MARKETPLACE_SERVICES = new Set<IServiceType>(['dgk', 'basalaam', 'snapp']);

function parseService(value: unknown): IServiceType | null {
  return typeof value === 'string' && MARKETPLACE_SERVICES.has(value as IServiceType)
    ? (value as IServiceType)
    : null;
}

function parseVendors(value: unknown): string | string[] | null {
  if (typeof value === 'string') {
    const vendor = value.trim();
    return vendor ? vendor : null;
  }

  if (Array.isArray(value)) {
    const vendors = Array.from(
      new Set(
        value
          .filter((item): item is string => typeof item === 'string')
          .map((item) => item.trim())
          .filter(Boolean),
      ),
    );
    return vendors;
  }

  return null;
}

async function authorize(req: NextRequest, permission: Permission) {
  try {
    await requirePermission(req, permission);
    return null;
  } catch (error) {
    if (error instanceof HttpError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const denied = await authorize(req, 'products:read');
  if (denied) return denied;

  await connectMongoose();

  const service = parseService(req.nextUrl.searchParams.get('service'));

  if (!service) {
    return NextResponse.json({ error: 'service is required' }, { status: 400 });
  }

  const vendors = await getVendors(service);

  return NextResponse.json({ vendors });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const denied = await authorize(req, 'products:write');
  if (denied) return denied;

  let payload: { vendors?: unknown; service?: unknown };
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const service = parseService(payload.service);
  const vendors = parseVendors(payload.vendors);

  if (!service) {
    return NextResponse.json({ error: 'service is required' }, { status: 400 });
  }

  if (vendors === null) {
    return NextResponse.json({ error: 'vendors is required' }, { status: 400 });
  }

  await connectMongoose();

  await setVendors(service, vendors);

  logAuditLater({
    action: 'update',
    entity: 'marketplaceVendors',
    entityId: service,
    entityLabel: service,
    summary: `ویرایش فروشنده‌های ${service}`,
    actor: {
      id: req.headers.get('x-user-id') ?? undefined,
      phone: req.headers.get('x-user-phone') ?? undefined,
      roles: req.headers.get('x-user-roles')?.split(',').filter(Boolean) ?? [],
    },
    changes: [{ field: 'vendors', after: vendors }],
    severity: 'high',
    metadata: { service, count: Array.isArray(vendors) ? vendors.length : undefined },
    ...requestContext(req),
  });

  return NextResponse.json({ vendors });
}

import BarcodeModel from '@/business/model-access/barcode';
import { connectMongoose } from '@/lib/mongoose';
import { NextRequest, NextResponse } from 'next/server';
import { logAuditLater, requestContext } from '@/observability/audit-log';
import { HttpError, requirePermission } from '@/lib/auth';
import type { Permission } from '@/types';

function normalizePrefix(value: unknown): string {
  return typeof value === 'string' ? value.trim().toUpperCase() : '';
}

function formatAccountingCode(prefix: string, value: number): string {
  return `${prefix}-${value.toString().padStart(6, '0')}`;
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

export async function GET(req: NextRequest) {
  const denied = await authorize(req, 'products:read');
  if (denied) return denied;
  await connectMongoose();
  const prefixes = await BarcodeModel.find({}).sort({ prefix: 1 }).lean();
  return NextResponse.json(prefixes);
}

export async function POST(req: NextRequest) {
  const denied = await authorize(req, 'products:write');
  if (denied) return denied;
  await connectMongoose();

  let payload: any;
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const name = typeof payload.name === 'string' ? payload.name.trim() : '';
  const prefix = normalizePrefix(payload.prefix);
  const last = Math.max(0, Number(payload.last) || 0);

  if (!name || !prefix) {
    return NextResponse.json({ error: 'name and prefix are required' }, { status: 400 });
  }

  try {
    await BarcodeModel.create({ name, prefix, last });
    logAuditLater({
      action: 'create',
      entity: 'barcodePrefix',
      entityId: prefix,
      entityLabel: name,
      summary: `ایجاد پیشوند بارکد ${prefix}`,
      actor: {
        id: req.headers.get('x-user-id') ?? undefined,
        phone: req.headers.get('x-user-phone') ?? undefined,
        roles: req.headers.get('x-user-roles')?.split(',').filter(Boolean) ?? [],
      },
      metadata: { prefix, last },
      ...requestContext(req),
    });
    return NextResponse.json({ status: 'ok' }, { status: 201 });
  } catch (error: any) {
    if (error?.code === 11000) {
      return NextResponse.json({ error: 'prefix or name already exists' }, { status: 409 });
    }
    throw error;
  }
}

export async function PATCH(req: NextRequest) {
  const denied = await authorize(req, 'products:write');
  if (denied) return denied;
  await connectMongoose();

  let payload: any;
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const prefix = normalizePrefix(payload.prefix);
  const inc = Math.max(1, Math.min(1000, Number(payload.inc) || 1));
  if (!prefix) {
    return NextResponse.json({ error: 'prefix is required' }, { status: 400 });
  }

  const previous = await BarcodeModel.findOneAndUpdate(
    { prefix },
    { $inc: { last: inc } },
    { new: false, runValidators: true },
  ).lean();

  if (!previous) {
    return NextResponse.json({ error: 'prefix not found' }, { status: 404 });
  }

  const start = Math.max(0, Number(previous.last) || 0) + 1;
  const end = start + inc - 1;
  const codes = Array.from({ length: inc }, (_, index) =>
    formatAccountingCode(prefix, start + index),
  );
  logAuditLater({
    action: 'update',
    entity: 'barcodePrefix',
    entityId: prefix,
    entityLabel: prefix,
    summary: `تولید ${inc} بارکد برای ${prefix}`,
    actor: {
      id: req.headers.get('x-user-id') ?? undefined,
      phone: req.headers.get('x-user-phone') ?? undefined,
      roles: req.headers.get('x-user-roles')?.split(',').filter(Boolean) ?? [],
    },
    changes: [{ field: 'last', before: previous.last, after: end }],
    metadata: { start, end, inc },
    ...requestContext(req),
  });

  return NextResponse.json({ status: 'ok', prefix, start, end, codes }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const denied = await authorize(req, 'products:write');
  if (denied) return denied;
  await connectMongoose();

  const url = new URL(req.url);
  const prefix = normalizePrefix(url.searchParams.get('prefix'));
  if (!prefix) {
    return NextResponse.json({ error: 'prefix is required' }, { status: 400 });
  }

  const result = await BarcodeModel.deleteMany({ prefix });
  logAuditLater({
    action: 'delete',
    entity: 'barcodePrefix',
    entityId: prefix,
    entityLabel: prefix,
    summary: `حذف پیشوند بارکد ${prefix}`,
    actor: {
      id: req.headers.get('x-user-id') ?? undefined,
      phone: req.headers.get('x-user-phone') ?? undefined,
      roles: req.headers.get('x-user-roles')?.split(',').filter(Boolean) ?? [],
    },
    severity: 'high',
    metadata: { deleted: result.deletedCount ?? 0 },
    ...requestContext(req),
  });
  return NextResponse.json({ status: 'ok' }, { status: 201 });
}

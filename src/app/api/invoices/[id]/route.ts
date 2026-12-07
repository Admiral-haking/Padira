import { NextRequest, NextResponse } from 'next/server';
import { Types } from 'mongoose';
import { ZodError } from 'zod';
import { connectMongoose } from '@/lib/mongoose';
import {
  getInvoiceById,
  updateInvoiceProgress,
  updateInvoiceStatus,
} from '@/services/orders/invoiceService';
import { invoicePatchUpdateSchema } from '@/orders/validation/invoiceSchemas';
import { requirePermission } from '@/lib/auth';
import { logErrorLater } from '@/observability/error-log';
import {
  actorFromUser,
  logAuditLater,
  requestContext,
  type AuditChange,
} from '@/observability/audit-log';

function isValidId(id: string) {
  return Types.ObjectId.isValid(id);
}

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  const params = await context.params;
  try {
    await connectMongoose();
  } catch (error) {
    logErrorLater({
      level: 'error',
      category: 'system',
      source: 'invoice-detail',
      message: 'Invoice database is temporarily unavailable',
      error,
      route: '/api/invoices/[id]',
      method: 'GET',
    });
    return NextResponse.json(
      { error: 'پایگاه دادهٔ سفارش‌ها موقتاً در دسترس نیست.' },
      { status: 503 },
    );
  }
  const user = await requirePermission(request, 'orders:read');
  const { id } = params;
  if (!isValidId(id)) {
    return NextResponse.json({ error: 'Invalid invoice id' }, { status: 400 });
  }

  let invoice;
  try {
    invoice = await getInvoiceById(id);
  } catch (error) {
    logErrorLater({
      level: 'error',
      category: 'system',
      source: 'invoice-detail',
      message: 'Failed to load invoice detail',
      route: `/api/invoices/${id}`,
      metadata: { error: error instanceof Error ? error.message.slice(0, 500) : 'unknown' },
    });
    return NextResponse.json({ error: 'دریافت جزئیات سفارش موقتاً ناموفق بود.' }, { status: 503 });
  }
  if (!invoice) {
    return NextResponse.json({ error: 'Invoice not found' }, { status: 404 });
  }

  const privileged = new Set(['admin', 'manager']);
  const isPrivileged = (user.roles ?? []).some((role) => privileged.has(role));
  if (!isPrivileged && invoice.userId?.toString() !== user._id.toString()) {
    return NextResponse.json({ error: 'forbidden_for_user' }, { status: 403 });
  }

  return NextResponse.json({ data: invoice });
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const params = await context.params;
  try {
    await connectMongoose();
  } catch (error) {
    logErrorLater({
      level: 'error',
      category: 'system',
      source: 'invoice-detail',
      message: 'Invoice database is temporarily unavailable',
      error,
      route: '/api/invoices/[id]',
      method: 'PATCH',
    });
    return NextResponse.json(
      { error: 'پایگاه دادهٔ سفارش‌ها موقتاً در دسترس نیست.' },
      { status: 503 },
    );
  }
  const user = await requirePermission(request, 'orders:write');
  const { id } = params;
  if (!isValidId(id)) {
    return NextResponse.json({ error: 'Invalid invoice id' }, { status: 400 });
  }

  const privileged = new Set(['admin', 'manager']);
  const isPrivileged = (user.roles ?? []).some((role) => privileged.has(role));
  if (!isPrivileged) {
    return NextResponse.json({ error: 'forbidden_for_user' }, { status: 403 });
  }

  try {
    const json = await request.json();
    const parsed = invoicePatchUpdateSchema.parse(json);
    let updatedInvoice = null;
    const changes: AuditChange[] = [];

    const previous = await getInvoiceById(id);

    if (parsed.status) {
      const result = await updateInvoiceStatus(id, parsed.status);
      if (!result.ok) {
        const status = result.reason === 'not_found' ? 404 : 400;
        return NextResponse.json({ error: result.reason }, { status });
      }
      updatedInvoice = result.invoice;
      changes.push({ field: 'status', before: previous?.status, after: parsed.status });
    }

    if (parsed.progress) {
      const result = await updateInvoiceProgress(id, parsed.progress, {
        trackingCode: parsed.trackingCode,
      });
      if (!result.ok) {
        const status = result.reason === 'not_found' ? 404 : 400;
        return NextResponse.json({ error: result.reason }, { status });
      }
      updatedInvoice = result.invoice;
      changes.push({ field: 'progress', before: previous?.progress, after: parsed.progress });
      if (parsed.trackingCode) {
        changes.push({ field: 'trackingCode', after: parsed.trackingCode });
      }
    }

    if (changes.length) {
      const inv = updatedInvoice as Record<string, unknown> | null;
      logAuditLater({
        action: 'update',
        entity: 'order',
        entityId: id,
        entityLabel: inv?.invoiceNumber ? String(inv.invoiceNumber) : id,
        summary: 'تغییر وضعیت/روند سفارش',
        actor: actorFromUser(user),
        changes,
        ...requestContext(request),
      });
    }

    return NextResponse.json({ data: updatedInvoice });
  } catch (error: unknown) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: error.flatten() }, { status: 400 });
    }
    console.error('Failed to update invoice status', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

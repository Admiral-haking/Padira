import { NextRequest, NextResponse } from 'next/server';
import { Types } from 'mongoose';
import { ZodError } from 'zod';
import { connectMongoose } from '@/lib/mongoose';
import { OfferModel } from '@/business/model-access/orders/Offer';
import { offerUpdateSchema } from '@/orders/validation/offerSchemas';
import { requirePermission } from '@/lib/auth';
import {
  actorFromUser,
  diffChanges,
  logAuditLater,
  requestContext,
} from '@/observability/audit-log';
import { scopedSiteRecord } from '@/services/settings/siteScope';

function validateId(id: string) {
  return Types.ObjectId.isValid(id);
}

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, context: RouteContext) {
  const params = await context.params;
  await connectMongoose();
  const { id } = params;
  if (!validateId(id)) {
    return NextResponse.json({ error: 'Invalid offer id' }, { status: 400 });
  }

  const offer = await OfferModel.findOne(scopedSiteRecord({ _id: id })).lean();
  if (!offer) {
    return NextResponse.json({ error: 'Offer not found' }, { status: 404 });
  }

  return NextResponse.json({ data: offer });
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const params = await context.params;
  await connectMongoose();
  const actor = await requirePermission(request, 'promotions:write');
  const { id } = params;
  if (!validateId(id)) {
    return NextResponse.json({ error: 'Invalid offer id' }, { status: 400 });
  }

  try {
    const json = await request.json();
    const before = await OfferModel.findOne(scopedSiteRecord({ _id: id })).lean();
    if (!before) {
      return NextResponse.json({ error: 'Offer not found' }, { status: 404 });
    }

    const mergedForValidation = {
      code: before.code,
      type: before.type,
      amount:
        json && typeof json === 'object' && 'type' in json && json.type === 'transport'
          ? undefined
          : (before.amount ?? undefined),
      startsAt: before.startsAt ?? undefined,
      endsAt: before.endsAt ?? undefined,
      usageLimitTotal: before.usageLimitTotal ?? undefined,
      usageLimitPerUser: before.usageLimitPerUser ?? undefined,
      minOrderSubtotal: before.minOrderSubtotal ?? undefined,
      firstOrderOnly: before.firstOrderOnly ?? undefined,
      cartRecoveryOnly: before.cartRecoveryOnly ?? undefined,
      allowedProductTypeIds: before.allowedProductTypeIds?.map(String),
      allowedCategoryIds: before.allowedCategoryIds?.map(String),
      allowedUserIds: before.allowedUserIds?.map(String),
      isActive: before.isActive ?? undefined,
      ...(json as Record<string, unknown>),
    };
    const mergedParsed = offerUpdateSchema.parse(mergedForValidation);
    const requestedKeys = new Set(Object.keys(json as Record<string, unknown>));
    const payload = Object.fromEntries(
      Object.entries(mergedParsed).filter(([key]) => requestedKeys.has(key)),
    );
    if (typeof payload.code === 'string') {
      payload.code = payload.code.trim().toUpperCase();
    }
    const update =
      payload.type === 'transport' ? { $set: payload, $unset: { amount: '' } } : { $set: payload };

    const updated = await OfferModel.findOneAndUpdate(scopedSiteRecord({ _id: id }), update, {
      new: true,
      runValidators: true,
    }).lean();

    if (!updated) {
      return NextResponse.json({ error: 'Offer not found' }, { status: 404 });
    }
    const changes = diffChanges(
      before as Record<string, unknown>,
      updated as Record<string, unknown>,
      Object.keys(payload),
    );
    logAuditLater({
      action: 'update',
      entity: 'offer',
      entityId: id,
      entityLabel: updated.code,
      summary: changes.length ? `ویرایش ${changes.length} فیلد کد تخفیف` : undefined,
      actor: actorFromUser(actor),
      changes,
      ...requestContext(request),
    });

    return NextResponse.json({ data: updated });
  } catch (error: unknown) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: error.flatten() }, { status: 400 });
    }
    const mongoError = error as { code?: number };
    if (mongoError?.code === 11000) {
      return NextResponse.json({ error: 'Offer code already exists' }, { status: 409 });
    }
    console.error('Failed to update offer', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const params = await context.params;
  await connectMongoose();
  const actor = await requirePermission(request, 'promotions:write');
  const { id } = params;
  if (!validateId(id)) {
    return NextResponse.json({ error: 'Invalid offer id' }, { status: 400 });
  }

  const updated = await OfferModel.findOneAndUpdate(
    scopedSiteRecord({ _id: id }),
    { isActive: false },
    { new: true },
  ).lean();

  if (!updated) {
    return NextResponse.json({ error: 'Offer not found' }, { status: 404 });
  }
  logAuditLater({
    action: 'delete',
    entity: 'offer',
    entityId: id,
    entityLabel: updated.code,
    summary: `غیرفعال‌سازی کد تخفیف ${updated.code}`,
    actor: actorFromUser(actor),
    changes: [{ field: 'isActive', before: true, after: false }],
    ...requestContext(request),
  });

  return NextResponse.json({ data: updated });
}

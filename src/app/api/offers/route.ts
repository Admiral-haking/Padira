import { NextRequest, NextResponse } from 'next/server';
import { connectMongoose } from '@/lib/mongoose';
import { OfferModel } from '@/business/model-access/orders/Offer';
import { offerCreateSchema } from '@/orders/validation/offerSchemas';
import { ZodError } from 'zod';
import { requirePermission } from '@/lib/auth';
import { actorFromUser, logAuditLater, requestContext } from '@/observability/audit-log';
import { currentSiteKey, scopedSiteRecord } from '@/services/settings/siteScope';

export async function GET(request: NextRequest) {
  await connectMongoose();
  const url = new URL(request.url);
  const query: Record<string, unknown> = {};

  const isActiveParam = url.searchParams.get('isActive');
  if (isActiveParam !== null) {
    query.isActive = isActiveParam === 'true';
  }

  const codeParam = url.searchParams.get('code');
  if (codeParam) {
    query.code = codeParam.trim().toUpperCase();
  }

  const typeParam = url.searchParams.get('type');
  if (typeParam) {
    query.type = typeParam;
  }

  const offers = await OfferModel.find(scopedSiteRecord(query)).sort({ createdAt: -1 }).lean();
  return NextResponse.json({ data: offers });
}

export async function POST(request: NextRequest) {
  await connectMongoose();
  const actor = await requirePermission(request, 'promotions:write');

  try {
    const json = await request.json();
    const parsed = offerCreateSchema.parse(json);
    const payload = {
      ...parsed,
      code: parsed.code.trim().toUpperCase(),
      siteKey: currentSiteKey(),
    };

    const offer = await OfferModel.create(payload);
    logAuditLater({
      action: 'create',
      entity: 'offer',
      entityId: String(offer._id),
      entityLabel: offer.code,
      summary: `ایجاد کد تخفیف ${offer.code}`,
      actor: actorFromUser(actor),
      metadata: { type: offer.type, isActive: offer.isActive },
      ...requestContext(request),
    });
    return NextResponse.json({ data: offer }, { status: 201 });
  } catch (error: unknown) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: error.flatten() }, { status: 400 });
    }
    const mongoError = error as { code?: number };
    if (mongoError?.code === 11000) {
      return NextResponse.json({ error: 'Offer code already exists' }, { status: 409 });
    }
    console.error('Failed to create offer', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

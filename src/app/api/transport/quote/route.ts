import { NextRequest, NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { connectMongoose } from '@/lib/mongoose';
import { quoteShipping } from '@/services/orders/transportService';
import { transportQuoteSchema } from '@/orders/validation/transportSchemas';
import { logAuditLater, requestContext } from '@/observability/audit-log';
import { guardPublicWrite } from '@/lib/public-write-guard';

export async function POST(request: NextRequest) {
  const guarded = guardPublicWrite(request, 'transport:quote', 120);
  if (guarded) return guarded;

  await connectMongoose();
  try {
    const json = await request.json();
    const parsed = transportQuoteSchema.parse(json);
    const quote = await quoteShipping({
      carrierId: parsed.carrierId,
      totalWeightGrams: parsed.totalWeightGrams,
      destinationState: parsed.state,
      destinationCity: parsed.city,
      destinationRegion: parsed.destRegion,
    });

    if (!quote.ok) {
      return NextResponse.json({ error: quote.reason }, { status: 400 });
    }
    logAuditLater({
      action: 'other',
      entity: 'transportQuote',
      entityId: String(parsed.carrierId),
      entityLabel: quote.carrier.name,
      summary: 'محاسبه هزینه ارسال',
      actor: { roles: ['customer'] },
      severity: 'low',
      metadata: {
        carrierId: parsed.carrierId,
        state: parsed.state,
        city: parsed.city,
        totalWeightGrams: parsed.totalWeightGrams,
        price: quote.price,
      },
      ...requestContext(request),
    });

    return NextResponse.json({
      data: {
        price: quote.price,
        breakdown: quote.breakdown,
        eta: quote.eta,
        carrier: {
          id: quote.carrier._id,
          name: quote.carrier.name,
        },
      },
    });
  } catch (error: unknown) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: error.flatten() }, { status: 400 });
    }
    console.error('Failed to quote transport', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

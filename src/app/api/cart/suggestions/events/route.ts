import { NextRequest, NextResponse } from 'next/server';
import { Types } from 'mongoose';
import { z } from 'zod';

import { connectMongoose } from '@/lib/mongoose';
import { guardPublicWrite, noStoreJson } from '@/lib/public-write-guard';
import {
  RecommendationMetricModel,
  RECOMMENDATION_ALGOS,
  RECOMMENDATION_EVENTS,
  RECOMMENDATION_SOURCES,
} from '@/business/model-access/recommendations/RecommendationMetric';

export const runtime = 'nodejs';

const objectIdSchema = z
  .string()
  .refine((value) => Types.ObjectId.isValid(value), 'invalid ObjectId');

const eventSchema = z.object({
  source: z.enum(RECOMMENDATION_SOURCES),
  event: z.enum(RECOMMENDATION_EVENTS),
  algo: z.enum(RECOMMENDATION_ALGOS),
  productId: objectIdSchema,
  contextProductIds: z.array(objectIdSchema).max(30).default([]),
});

const payloadSchema = z.object({
  events: z.array(eventSchema).min(1).max(50),
});

export async function POST(req: NextRequest): Promise<NextResponse> {
  const guarded = guardPublicWrite(req, 'cart:rec-events', 60);
  if (guarded) return guarded;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return noStoreJson({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = payloadSchema.safeParse(body);
  if (!parsed.success) {
    return noStoreJson({ error: 'Invalid payload' }, { status: 400 });
  }

  await connectMongoose();

  await RecommendationMetricModel.insertMany(
    parsed.data.events.map((event) => ({
      source: event.source,
      event: event.event,
      algo: event.algo,
      productId: new Types.ObjectId(event.productId),
      contextProductIds: event.contextProductIds.map((id) => new Types.ObjectId(id)),
    })),
    { ordered: false },
  ).catch(() => undefined);

  return noStoreJson({ ok: true });
}

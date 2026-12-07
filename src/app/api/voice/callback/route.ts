import { createHmac, timingSafeEqual } from 'node:crypto';

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { persistVoiceGatewayEvent } from '@/services/voice-gateway/callback-event-service';

export const runtime = 'nodejs';

const eventSchema = z.object({
  eventId: z.string().trim().min(8).max(160),
  callId: z.string().trim().min(1).max(160),
  state: z.string().trim().min(1).max(64),
  recording: z.string().trim().max(32).optional(),
  operationId: z.string().trim().max(160).optional(),
  provider: z.enum(['faratamas', 'asterisk']).optional(),
});

function validSignature(
  rawBody: string,
  timestamp: string | null,
  signature: string | null,
  secret: string | undefined,
) {
  if (!timestamp || !signature || !secret) return false;
  const parsed = Number(timestamp);
  if (!Number.isSafeInteger(parsed) || Math.abs(Math.floor(Date.now() / 1000) - parsed) > 300)
    return false;
  const expected = Buffer.from(
    `sha256=${createHmac('sha256', secret).update(`${timestamp}.${rawBody}`).digest('hex')}`,
  );
  const received = Buffer.from(signature);
  return expected.length === received.length && timingSafeEqual(expected, received);
}

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  if (
    Buffer.byteLength(rawBody, 'utf8') > 64 * 1024 ||
    !validSignature(
      rawBody,
      req.headers.get('x-voice-timestamp'),
      req.headers.get('x-voice-signature'),
      process.env.VOICE_GATEWAY_CALLBACK_SECRET || process.env.VOICE_GATEWAY_SHARED_SECRET,
    )
  ) {
    return NextResponse.json({ ok: false, code: 'UNAUTHORIZED' }, { status: 401 });
  }
  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ ok: false, code: 'INVALID_REQUEST' }, { status: 400 });
  }
  const parsed = eventSchema.safeParse(parsedBody);
  if (!parsed.success)
    return NextResponse.json({ ok: false, code: 'INVALID_REQUEST' }, { status: 400 });
  const siteKey = process.env.VOICE_GATEWAY_SITE_KEY?.trim() || 'padira';
  try {
    const result = await persistVoiceGatewayEvent({ ...parsed.data, siteKey });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return NextResponse.json({ ok: false, code: 'CALLBACK_PERSIST_FAILED' }, { status: 503 });
  }
}

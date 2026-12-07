import { NextRequest, NextResponse } from 'next/server';

import { getFaratamasConfigStatus } from '@/services/faratamas/client';
import {
  buildFaratamasEventKey,
  parseFaratamasWebhook,
  verifyFaratamasWebhook,
} from '@/services/faratamas/contracts';
import { upsertFaratamasCall } from '@/services/faratamas/calls';

export const runtime = 'nodejs';

const MAX_BODY_BYTES = 128 * 1024;

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  if (Buffer.byteLength(rawBody, 'utf8') > MAX_BODY_BYTES) {
    return NextResponse.json({ error: 'payload_too_large' }, { status: 413 });
  }

  const status = getFaratamasConfigStatus();
  if (!status.webhookConfigured) {
    return NextResponse.json({ error: 'Faratamas webhook is not configured' }, { status: 503 });
  }
  const verification = verifyFaratamasWebhook({
    rawBody,
    signature: req.headers.get('x-faratamas-signature'),
    secret: process.env.FARATAMAS_WEBHOOK_SECRET,
  });
  if (!verification.trusted) {
    return NextResponse.json({ error: 'invalid_signature' }, { status: 401 });
  }

  try {
    const payload = parseFaratamasWebhook(rawBody);
    const headerEvent = req.headers.get('x-faratamas-event');
    const eventKey = buildFaratamasEventKey(payload);
    if (headerEvent && headerEvent !== 'call.ended') {
      return NextResponse.json({ ok: true, ignored: true });
    }
    await upsertFaratamasCall(payload, 'webhook');
    return NextResponse.json({ ok: true, event: headerEvent ?? 'call.ended', eventKey });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'invalid_payload';
    if (message === 'Unsupported Faratamas event') {
      return NextResponse.json({ ok: true, ignored: true });
    }
    return NextResponse.json({ error: 'invalid_payload' }, { status: 400 });
  }
}

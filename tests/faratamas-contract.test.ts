import { createHmac } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import {
  buildFaratamasEventKey,
  maskFaratamasPhone,
  normalizeFaratamasCall,
  parseFaratamasCallList,
  verifyFaratamasWebhook,
} from '@/services/faratamas/contracts';

describe('Faratamas contracts', () => {
  it('verifies the raw webhook body with the documented HMAC signature', () => {
    const rawBody = JSON.stringify({ eventType: 'call.ended', callId: 'call-1' });
    const secret = 'webhook-secret';
    const digest = createHmac('sha256', secret).update(rawBody).digest('hex');

    expect(verifyFaratamasWebhook({ rawBody, signature: digest, secret })).toEqual({
      configured: true,
      trusted: true,
    });
    expect(verifyFaratamasWebhook({ rawBody, signature: `sha256=${digest}`, secret })).toEqual({
      configured: true,
      trusted: true,
    });
    expect(verifyFaratamasWebhook({ rawBody, signature: 'bad', secret })).toEqual({
      configured: true,
      trusted: false,
    });
    expect(verifyFaratamasWebhook({ rawBody, signature: digest, secret: '' })).toEqual({
      configured: false,
      trusted: false,
    });
  });

  it('normalizes numeric provider enums without storing the raw payload', () => {
    const call = normalizeFaratamasCall({
      linkedId: 'linked-1',
      callId: 'call-1',
      phoneNumber: '09133055067',
      direction: 1,
      status: 1,
      durationSeconds: 42,
      talkSeconds: 31,
      answered: true,
      hasRecording: true,
      occurredAtUtc: '2026-11-05T10:00:00.000Z',
      apiKey: 'must-never-be-copied',
    });

    expect(call).toMatchObject({
      providerCallId: 'linked-1',
      direction: 'incoming',
      status: 'answered',
      phoneNumber: '09133055067',
      durationSeconds: 42,
      talkSeconds: 31,
      answered: true,
      hasRecording: true,
    });
    expect(JSON.stringify(call)).not.toContain('must-never-be-copied');
  });

  it('accepts provider list envelopes and clamps the result to normalized calls', () => {
    const parsed = parseFaratamasCallList({
      items: [
        { linkedId: 'a', direction: 2, status: 4, phoneNumber: '+982191234567' },
        { callId: 'b', direction: 3, status: 5, phoneNumber: '02191234567' },
      ],
      totalCount: 8,
    });

    expect(parsed.totalCount).toBe(8);
    expect(parsed.items).toHaveLength(2);
    expect(parsed.items.map((item) => item.status)).toEqual(['failed', 'cancelled']);
    expect(parsed.items.map((item) => item.direction)).toEqual(['outgoing', 'internal']);
  });

  it('masks phone numbers and creates stable idempotency keys', () => {
    expect(maskFaratamasPhone('09133055067')).toBe('0913****067');
    expect(maskFaratamasPhone('+982191234567')).toBe('+9821****567');
    expect(buildFaratamasEventKey({ eventType: 'call.ended', callId: 'c-1' })).toBe(
      'call.ended:c-1',
    );
    expect(buildFaratamasEventKey({ eventType: 'call.ended', callId: '' })).toBeNull();
  });
});

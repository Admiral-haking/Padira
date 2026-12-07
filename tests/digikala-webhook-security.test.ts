import { createHmac } from 'node:crypto';
import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { verifyDigikalaWebhook } from '@/services/digikala/webhook-security';

describe('Digikala webhook security', () => {
  const previous = process.env.DIGIKALA_WEBHOOK_SECRET;
  beforeEach(() => {
    process.env.DIGIKALA_WEBHOOK_SECRET = 'test-webhook-secret';
  });
  afterEach(() => {
    if (previous === undefined) delete process.env.DIGIKALA_WEBHOOK_SECRET;
    else process.env.DIGIKALA_WEBHOOK_SECRET = previous;
  });

  it('fails closed when the signature is missing or invalid', () => {
    expect(verifyDigikalaWebhook({ rawBody: '{}', signatureHeader: null })).toEqual({
      configured: true,
      trusted: false,
    });
    expect(verifyDigikalaWebhook({ rawBody: '{}', signatureHeader: 'bad' })).toEqual({
      configured: true,
      trusted: false,
    });
  });

  it('accepts a valid HMAC without exposing the secret', () => {
    const body = JSON.stringify({ event: 'order_shipment' });
    const signature = createHmac('sha256', 'test-webhook-secret').update(body).digest('hex');
    expect(
      verifyDigikalaWebhook({ rawBody: body, signatureHeader: `sha256=${signature}` }),
    ).toEqual({ configured: true, trusted: true });
  });

  it('does not trust a webhook when runtime configuration is absent', () => {
    delete process.env.DIGIKALA_WEBHOOK_SECRET;
    expect(verifyDigikalaWebhook({ rawBody: '{}', secretHeader: 'anything' })).toEqual({
      configured: false,
      trusted: false,
    });
  });
});

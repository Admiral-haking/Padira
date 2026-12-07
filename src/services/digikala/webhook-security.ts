import { createHmac, timingSafeEqual } from 'node:crypto';

function safeEqual(leftValue: string, rightValue: string): boolean {
  const left = Buffer.from(leftValue);
  const right = Buffer.from(rightValue);
  return left.length === right.length && timingSafeEqual(left, right);
}

/** Digikala webhooks are informational unless the receiver can authenticate them. */
export function verifyDigikalaWebhook(input: {
  rawBody: string;
  secretHeader?: string | null;
  signatureHeader?: string | null;
}): { configured: boolean; trusted: boolean } {
  const secret = process.env.DIGIKALA_WEBHOOK_SECRET?.trim();
  if (!secret) return { configured: false, trusted: false };

  const sharedSecret = input.secretHeader?.trim();
  if (sharedSecret && safeEqual(sharedSecret, secret)) {
    return { configured: true, trusted: true };
  }

  const signature = input.signatureHeader?.trim().replace(/^sha256=/i, '');
  if (!signature) return { configured: true, trusted: false };
  const expected = createHmac('sha256', secret).update(input.rawBody, 'utf8').digest('hex');
  return { configured: true, trusted: safeEqual(signature, expected) };
}

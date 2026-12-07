import { timingSafeEqual } from 'node:crypto';

export const TAPSI_SHOP_DEFAULT_BASE_URL = 'https://vendorgw.tapsi.shop/Web/Hub/vendors/v1';

export function getTapsiShopConfig() {
  const baseUrl =
    process.env.TAPSISHOP_BASE_URL?.trim().replace(/\/+$/, '') || TAPSI_SHOP_DEFAULT_BASE_URL;
  const token = process.env.TAPSISHOP_VENDOR_TOKEN?.trim() || '';
  const webhookToken = process.env.TAPSISHOP_WEBHOOK_TOKEN?.trim() || token;
  return {
    baseUrl,
    token,
    webhookToken,
    configured: Boolean(token),
    webhookConfigured: Boolean(webhookToken),
  };
}

export function isTapsiShopAuthorizationValid(received: string | null, expected: string) {
  if (!received || !expected) return false;
  const actualBuffer = Buffer.from(received.trim());
  const expectedBuffer = Buffer.from(expected.trim());
  if (actualBuffer.length !== expectedBuffer.length) return false;
  return timingSafeEqual(actualBuffer, expectedBuffer);
}

export function safeTapsiErrorMessage(error: unknown) {
  return String(error instanceof Error ? error.message : error || 'خطای ارتباط با تپسی‌شاپ')
    .replace(/token|secret|password|authorization|cookie|api[-_]?key/gi, '[REDACTED]')
    .replace(/\s+/g, ' ')
    .slice(0, 240);
}

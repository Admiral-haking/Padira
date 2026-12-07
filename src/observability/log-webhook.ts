const SENSITIVE_KEY = /token|secret|password|authorization|cookie|api[-_]?key/i;
const MAX_BODY_BYTES = 256 * 1024;

function redact(value: unknown, depth = 0): unknown {
  if (depth > 8 || value == null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.slice(0, 200).map((item) => redact(item, depth + 1));
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .slice(0, 200)
      .map(([key, item]) => [
        key,
        SENSITIVE_KEY.test(key) ? '[REDACTED]' : redact(item, depth + 1),
      ]),
  );
}

async function hmacSha256(secret: string, payload: string): Promise<string> {
  const encoded = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoded.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign('HMAC', key, encoded.encode(payload));
  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, '0')).join(
    '',
  );
}

/**
 * Optional outbound integration for external observability systems.
 * It is deliberately disabled unless ADMIN_LOG_WEBHOOK_URL is configured.
 * Failures never enter the application log pipeline, preventing recursion.
 */
export async function notifyAdminLogWebhook(
  event: 'error' | 'audit',
  data: unknown,
): Promise<void> {
  const url = process.env.ADMIN_LOG_WEBHOOK_URL?.trim();
  if (!url) return;

  const payload = JSON.stringify({
    version: 1,
    event,
    sentAt: new Date().toISOString(),
    data: redact(data),
  });
  if (Buffer.byteLength(payload, 'utf8') > MAX_BODY_BYTES) return;

  const secret = process.env.ADMIN_LOG_WEBHOOK_SECRET?.trim();
  const signature = secret ? await hmacSha256(secret, payload) : undefined;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5_000);
  try {
    await axiosRequest(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-admin-log-event': event,
        ...(signature ? { 'x-admin-log-signature': `sha256=${signature}` } : {}),
      },
      body: payload,
      signal: controller.signal,
    });
  } catch {
    // The primary log write must never fail because an optional consumer is down.
  } finally {
    clearTimeout(timeout);
  }
}
import { axiosRequest } from '@/utils/axios-request';

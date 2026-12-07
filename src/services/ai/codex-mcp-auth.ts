import { createHmac, timingSafeEqual } from 'node:crypto';

type ClientSecrets = Record<string, string>;

const seenNonces = new Map<string, number>();

export function parseCodexMcpClientSecrets(
  raw = process.env.CODEX_MCP_CLIENT_KEYS_JSON,
): ClientSecrets {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed as Record<string, unknown>).filter(
        ([clientId, secret]) =>
          /^[a-z0-9:_-]{3,80}$/i.test(clientId) &&
          typeof secret === 'string' &&
          secret.length >= 32,
      ),
    ) as ClientSecrets;
  } catch {
    return {};
  }
}

export function buildCodexMcpSignature(input: {
  body: string;
  timestamp: string;
  nonce: string;
  secret: string;
}): string {
  return createHmac('sha256', input.secret)
    .update(`${input.timestamp}.${input.nonce}.${input.body}`)
    .digest('hex');
}

type VerificationInput = {
  headers: Headers | Record<string, string | undefined>;
  body: string;
  clientSecrets?: ClientSecrets;
  nowSeconds?: number;
  maxSkewSeconds?: number;
};

function header(input: VerificationInput, name: string): string {
  if (input.headers instanceof Headers) return input.headers.get(name) ?? '';
  const direct = input.headers[name] ?? input.headers[name.toLowerCase()];
  return String(direct ?? '');
}

function equalSecret(value: string, expected: string): boolean {
  const left = Buffer.from(value, 'utf8');
  const right = Buffer.from(expected, 'utf8');
  return left.length === right.length && timingSafeEqual(left, right);
}

export function verifyCodexMcpBearer(
  headers: Headers | Record<string, string | undefined>,
  expectedToken = process.env.CODEX_MCP_BEARER_TOKEN,
): boolean {
  const configured = String(expectedToken ?? '').trim();
  if (configured.length < 32) return false;
  const authorization = header({ headers, body: '', clientSecrets: {} }, 'authorization');
  const supplied = authorization.match(/^Bearer\s+(.+)$/i)?.[1]?.trim() ?? '';
  return Boolean(supplied) && equalSecret(supplied, configured);
}

export function verifyCodexMcpRequest(input: VerificationInput):
  | { ok: true; clientId: string }
  | {
      ok: false;
      reason:
        | 'missing_headers'
        | 'unknown_client'
        | 'invalid_timestamp'
        | 'stale_timestamp'
        | 'replayed_nonce'
        | 'invalid_signature';
    } {
  const clientId = header(input, 'x-mcp-client-id').trim();
  const timestamp = header(input, 'x-mcp-timestamp').trim();
  const nonce = header(input, 'x-mcp-nonce').trim();
  const signature = header(input, 'x-mcp-signature').trim().toLowerCase();
  if (!clientId || !timestamp || !nonce || !signature)
    return { ok: false, reason: 'missing_headers' };

  const secrets = input.clientSecrets ?? parseCodexMcpClientSecrets();
  const secret = secrets[clientId];
  if (!secret) return { ok: false, reason: 'unknown_client' };

  const timestampNumber = Number(timestamp);
  if (!Number.isInteger(timestampNumber)) return { ok: false, reason: 'invalid_timestamp' };
  const now = input.nowSeconds ?? Math.floor(Date.now() / 1000);
  const maxSkew =
    input.maxSkewSeconds ?? Math.max(30, Number(process.env.CODEX_MCP_MAX_SKEW_SECONDS) || 300);
  if (Math.abs(now - timestampNumber) > maxSkew) return { ok: false, reason: 'stale_timestamp' };

  const expected = buildCodexMcpSignature({ body: input.body, timestamp, nonce, secret });
  if (!equalSecret(signature, expected)) return { ok: false, reason: 'invalid_signature' };
  const nonceKey = `${clientId}:${nonce}`;
  const existing = seenNonces.get(nonceKey);
  if (existing && existing > now) return { ok: false, reason: 'replayed_nonce' };
  for (const [key, expiresAt] of seenNonces) if (expiresAt <= now) seenNonces.delete(key);
  seenNonces.set(nonceKey, timestampNumber + maxSkew);
  return { ok: true, clientId };
}

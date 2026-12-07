import 'server-only';

import { createBasalamClient, createPersonalTokenAuth } from 'basalam/node';
import { createSnappShopClient } from 'snappshop';

import { bslBearerHeader } from '@/services/basalaam/auth';
import { snpGetToken } from '@/services/snapp/token';

export const SNAPP_SHOP_SDK_BASE_URL = 'https://apix.snappshop.ir/automation/v1';
export const BASALAM_SDK_BASE_URL = 'https://openapi.basalam.com';

export const MARKETPLACE_SDK_CREDENTIALS_UNAVAILABLE = 'MARKETPLACE_SDK_CREDENTIALS_UNAVAILABLE';

export function isMarketplaceSdkCredentialsUnavailable(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === MARKETPLACE_SDK_CREDENTIALS_UNAVAILABLE
  );
}

/**
 * SnappShop has returned nullable catalog fields (for example `title_en`) even
 * though the SDK's read schema currently requires strings. This is a provider
 * response-compatibility problem, not an authentication failure. Read adapters
 * may fall back to the tolerant legacy parser; mutation adapters must not do so
 * because the provider may already have accepted the mutation before schema
 * validation fails.
 */
export function isMarketplaceSdkResponseCompatibilityError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;

  // Error objects can cross an adapter, Next.js server boundary, or production
  // bundle as plain objects. The SDK also derives its name from the runtime
  // class name, so minification can turn `SnappShopValidationError` into an
  // opaque name such as `k`. The provider's stable message is the compatible
  // contract; this predicate is only used by read-only fallback adapters.
  const candidate = error as { message?: unknown };
  return (
    typeof candidate.message === 'string' && /response failed validation/i.test(candidate.message)
  );
}

function sdkCredentialsError(message: string): Error & { code: string } {
  return Object.assign(new Error(message), {
    code: MARKETPLACE_SDK_CREDENTIALS_UNAVAILABLE,
  });
}

function bearerToken(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const match = value.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || undefined;
}

/**
 * Creates the published SnappShop SDK client while keeping credential lookup
 * in the existing vendor-scoped service. The token and client code never leave
 * this server-side adapter and are never included in errors or logs.
 */
export async function createSnappShopSdkClient(vendorId: string) {
  const headers = await snpGetToken(vendorId);
  if (!headers || typeof headers !== 'object') {
    throw sdkCredentialsError('SnappShop credentials are unavailable');
  }

  const token = bearerToken((headers as Record<string, unknown>).Authorization);
  const clientCode = (headers as Record<string, unknown>)['User-Agent'];
  if (!token || typeof clientCode !== 'string' || !clientCode.trim()) {
    throw sdkCredentialsError('SnappShop credentials are unavailable');
  }

  return createSnappShopClient({
    credentials: { token, clientCode: clientCode.trim() },
    baseUrl: SNAPP_SHOP_SDK_BASE_URL,
    timeoutMs: 30_000,
    retry: { maxAttempts: 2, maxElapsedMs: 30_000, baseDelayMs: 1_000 },
  });
}

/**
 * Creates the published Basalam SDK client from the existing personal-token
 * store. The SDK is used only after the existing authentication boundary has
 * resolved a vendor-scoped token.
 */
export async function createBasalamSdkClient(vendorId: string) {
  const auth = await bslBearerHeader(vendorId);
  const token = bearerToken(auth?.headers?.Authorization);
  if (!token) throw sdkCredentialsError('Basalam credentials are unavailable');

  const sdkAuth = createPersonalTokenAuth({ accessToken: token });
  return createBasalamClient({
    auth: sdkAuth,
    baseUrl: BASALAM_SDK_BASE_URL,
    timeoutMs: 30_000,
  });
}

import { Get } from '@/services/http/client';
import { dgkOpenApiRequest } from '@/services/digikala/open-api';
import { getDgkToken, forceDgkRefreshToken } from './token';
import { getDgkSelfTokenUserAgent } from './user-agent';

function isDgkTokenError(err: unknown): boolean {
  const error = err as { status?: number; data?: unknown };
  if (error?.status === 401) return true;
  if (error?.status !== 400) return false;

  const data = error.data as
    | { errors?: unknown; messages?: Array<{ message?: string; code?: unknown }> }
    | undefined;
  const errors = Array.isArray(data?.errors) ? data.errors : [];
  if (errors.some((item) => String(item).includes('seller.service.token.not.valid'))) {
    return true;
  }

  const messages = Array.isArray(data?.messages) ? data.messages : [];
  return messages.some((item) => String(item?.message ?? '').includes('authorization'));
}

/**
 * Authenticated Digikala GET that self-heals token rejection. Digikala may
 * return either 401 or a 400 validation error such as
 * seller.service.token.not.valid for the same stale-token condition.
 */
export async function dgkAuthedGet<T = unknown>(vendorId: string, url: string): Promise<T> {
  const parsed = new URL(url);
  const sellerOpenApiPrefix = '/open-api/v1/';
  if (
    parsed.hostname === 'seller.digikala.com' &&
    parsed.pathname.startsWith(sellerOpenApiPrefix)
  ) {
    const path = parsed.pathname.slice(sellerOpenApiPrefix.length).replace(/\/$/, '');
    try {
      const response = await dgkOpenApiRequest<T>({
        vendorId,
        method: 'GET',
        path,
        searchParams: parsed.searchParams,
      });
      return response.data;
    } catch (err) {
      if (!isDgkTokenError(err)) throw err;
      await forceDgkRefreshToken(vendorId);
      const response = await dgkOpenApiRequest<T>({
        vendorId,
        method: 'GET',
        path,
        searchParams: parsed.searchParams,
      });
      return response.data;
    }
  }

  const auth = async (token: string) => ({
    Authorization: `Bearer ${token}`,
    'User-Agent': await getDgkSelfTokenUserAgent(vendorId),
  });
  try {
    return await Get<T>(url, await auth(await getDgkToken(vendorId)));
  } catch (err) {
    if (!isDgkTokenError(err)) throw err;
    const fresh = await forceDgkRefreshToken(vendorId);
    return await Get<T>(url, await auth(fresh));
  }
}

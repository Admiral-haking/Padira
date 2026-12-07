import { axiosRequest } from '@/utils/axios-request';

const DIGIKALA_PRODUCT_URL = 'https://api.digikala.com/v2/product';
const REQUEST_TIMEOUTS_MS = [15_000, 30_000] as const;
const RETRY_DELAY_MS = 500;

export type DigikalaProductRequest = (
  input: string,
  init?: RequestInit & { timeoutMs?: number },
) => Promise<Response>;

export function isRetryableDigikalaResponse(status: number): boolean {
  return status === 408 || status === 425 || status === 429 || status >= 500;
}

function isRetryableNetworkError(error: unknown): boolean {
  const value = error as { code?: unknown; message?: unknown } | null;
  const code = String(value?.code ?? '');
  const message = String(value?.message ?? error ?? '');
  return /ECONNABORTED|ECONNRESET|ETIMEDOUT|EAI_AGAIN|timeout|network/i.test(`${code} ${message}`);
}

type Options = {
  request?: DigikalaProductRequest;
  sleep?: (milliseconds: number) => Promise<void>;
};

/** Fetch the public product document with a small, bounded transient retry budget. */
export async function fetchDigikalaPublicProduct(
  productId: string,
  options: Options = {},
): Promise<Response> {
  const request = options.request ?? axiosRequest;
  const sleep =
    options.sleep ??
    ((milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds)));
  const url = `${DIGIKALA_PRODUCT_URL}/${encodeURIComponent(productId)}/`;
  let lastError: unknown;
  let lastResponse: Response | undefined;

  for (let attempt = 0; attempt < REQUEST_TIMEOUTS_MS.length; attempt += 1) {
    try {
      const response = await request(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; EcommerceAdmin/1.0)',
          Accept: 'application/json',
        },
        cache: 'no-store',
        timeoutMs: REQUEST_TIMEOUTS_MS[attempt],
      });
      lastResponse = response;

      if (response.ok || !isRetryableDigikalaResponse(response.status)) return response;
      lastError = new Error(`Digikala API returned ${response.status}`);
    } catch (error) {
      lastError = error;
      if (!isRetryableNetworkError(error)) throw error;
    }

    if (attempt < REQUEST_TIMEOUTS_MS.length - 1) {
      await sleep(RETRY_DELAY_MS * (attempt + 1));
    }
  }

  if (lastResponse) return lastResponse;
  throw lastError instanceof Error ? lastError : new Error('Digikala product request failed');
}

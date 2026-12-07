import { axiosRequest } from '@/utils/axios-request';
export const REQUEST_TIMEOUT_MS = 25_000;
export const RETRY_DELAY_MS = 1_200;

export function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function getJsonWithRetry<T>(
  url: string,
  signal: AbortSignal,
  retries = 2,
): Promise<T> {
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const response = await axiosRequest(url, {
        credentials: 'include',
        cache: 'default',
        headers: { Accept: 'application/json' },
        signal,
      });
      const contentType = response.headers.get('content-type') ?? '';
      const data = contentType.includes('application/json')
        ? await response.json()
        : await response.text();
      if (!response.ok) {
        throw new Error(typeof data === 'string' ? data : data?.error || response.statusText);
      }
      return data as T;
    } catch (error) {
      if (signal.aborted || attempt >= retries) throw error;
      await wait(RETRY_DELAY_MS * (attempt + 1));
    }
  }
  throw new Error('request_failed');
}

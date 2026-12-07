import { axiosRequest } from '@/utils/axios-request';
import axios, { AxiosRequestConfig } from 'axios';

// Shared client-side HTTP helper backed by axios. Replaces the repeated
// `axiosRequest(url, { credentials: 'include' })` + `if (!res.ok) throw Error(text)`
// pattern that was duplicated across the admin views. On a non-2xx response it
// throws Error(responseText || statusText || fallbackMessage); on success it
// returns the parsed JSON body. Sends credentials by default.
// Extract a user-facing message from an axios error, mirroring the old
// `(await res.text()) || res.statusText` pattern. Falls back to the given text.
export function apiErrorMessage(err: unknown, fallback = 'خطا'): string {
  if (axios.isAxiosError(err)) {
    const body = err.response?.data;
    const text = typeof body === 'string' ? body : '';
    return text || err.response?.statusText || fallback;
  }
  return err instanceof Error ? err.message || fallback : fallback;
}

export async function apiFetch<T = any>(
  url: string,
  config: AxiosRequestConfig = {},
  fallbackMessage?: string,
): Promise<T> {
  try {
    const { data } = await axios.request<T>({ url, withCredentials: true, ...config });
    return data;
  } catch (err) {
    if (axios.isAxiosError(err)) {
      const body = err.response?.data;
      const text = typeof body === 'string' ? body : '';
      throw new Error(text || err.response?.statusText || fallbackMessage || 'خطا');
    }
    throw err;
  }
}

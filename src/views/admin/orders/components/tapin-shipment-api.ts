import { axiosRequest, readableApiError, safeJson } from '@/utils/axios-request';

export async function requestTapin<T extends object>(url: string, init?: RequestInit): Promise<T> {
  const response = await axiosRequest(url, { credentials: 'include', ...init });
  const data = await safeJson<T>(response);
  if (!response.ok || data.error) {
    throw new Error(readableApiError(data.error, 'عملیات ناموفق بود.') ?? 'عملیات ناموفق بود.');
  }
  return data;
}

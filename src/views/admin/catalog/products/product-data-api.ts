import { axiosRequest } from '@/utils/axios-request';

/** Authenticated read helper for product-save data dependencies. */
export async function fetchProductData<T>(url: string): Promise<T> {
  const response = await axiosRequest(url, { credentials: 'include' });
  if (!response.ok) {
    const message = (await response.text().catch(() => '')) || response.statusText;
    throw new Error(message || 'Failed to load product data');
  }
  return (await response.json()) as T;
}

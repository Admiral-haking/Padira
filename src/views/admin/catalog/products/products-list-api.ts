import { axiosRequest } from '@/utils/axios-request';

import { parseProductsResponse, type ProductListItem } from './products-list-data';

export async function fetchProducts(
  url: string,
): Promise<{ products: ProductListItem[]; total: number }> {
  const response = await axiosRequest(url, { credentials: 'include' });
  if (!response.ok) {
    const message = (await response.text().catch(() => '')) || response.statusText;
    throw new Error(message || 'Failed to load products');
  }
  return parseProductsResponse(await response.json());
}

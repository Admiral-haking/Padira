import { axiosRequest } from '@/utils/axios-request';

export type ProductTypeOption = { id: string; name: string };

export async function fetchProductTypeOptions(): Promise<ProductTypeOption[]> {
  const response = await axiosRequest('/api/catalog/product-types', { credentials: 'include' });
  if (!response.ok) return [];
  const payload = (await response.json()) as { productTypes?: unknown };
  if (!Array.isArray(payload.productTypes)) return [];
  return payload.productTypes.flatMap((value) => {
    if (!value || typeof value !== 'object') return [];
    const item = value as { id?: unknown; name?: unknown };
    const id = typeof item.id === 'string' ? item.id.trim() : '';
    const name = typeof item.name === 'string' ? item.name.trim() : '';
    return id && name ? [{ id, name }] : [];
  });
}

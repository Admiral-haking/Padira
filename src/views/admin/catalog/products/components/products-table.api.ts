import { axiosRequest } from '@/utils/axios-request';

export type ProductBulkStatus = 'active' | 'draft' | 'archived';

export async function updateProductBulkStatus(ids: string[], status: ProductBulkStatus) {
  return axiosRequest('/api/catalog/products/bulk-status', {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids, status }),
  });
}

export async function archiveProduct(id: string) {
  return axiosRequest(`/api/catalog/products/${id}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
  });
}

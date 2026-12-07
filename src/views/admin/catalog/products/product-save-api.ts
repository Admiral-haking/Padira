import { axiosRequest } from '@/utils/axios-request';

export function buildProductSaveRequest(id: string | undefined, payload: unknown) {
  const isUpdate = Boolean(id);
  return {
    url: isUpdate ? `/api/catalog/products/${id}` : '/api/catalog/products',
    method: isUpdate ? ('PATCH' as const) : ('POST' as const),
    init: {
      method: isUpdate ? 'PATCH' : 'POST',
      credentials: 'include' as const,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
  };
}

export async function saveProductRequest(id: string | undefined, payload: unknown) {
  const request = buildProductSaveRequest(id, payload);
  const response = await axiosRequest(request.url, request.init);

  if (!response.ok) {
    const message = await response.text().catch(() => '');
    throw new Error(message || 'ذخیره محصول با خطا مواجه شد');
  }

  return response.json().catch(() => null);
}

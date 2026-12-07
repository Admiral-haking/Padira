import { axiosRequest, safeJson } from '@/utils/axios-request';

export type DigikalaImportedVariant = {
  digikalaVariantId?: string | number;
  supplierCode?: string | null;
  sellingPriceRial?: number | string | null;
  recommendedPriceRial?: number | string | null;
  discountPercent?: number | string | null;
  stock?: number | string | null;
  weightGrams?: number | string | null;
  sitePrices?: unknown;
  color?: unknown;
  size?: unknown;
  images?: unknown[];
};

export type DigikalaImportedSpecification = {
  title?: unknown;
  values?: string[];
};

export type DigikalaImportedProduct = {
  productId?: string | number;
  titleFa?: string;
  description?: string;
  shortReview?: string;
  brand?: string;
  category?: unknown;
  categoryPath?: unknown[];
  images?: unknown[];
  specifications?: DigikalaImportedSpecification[];
  variants?: DigikalaImportedVariant[];
};

export type DigikalaProductSourceResponse = {
  product?: DigikalaImportedProduct;
  dgkImport?: unknown;
};

export async function fetchDigikalaProductSource(source: string) {
  const response = await axiosRequest(
    `/api/digikala/product-prompt-source?source=${encodeURIComponent(source)}`,
    { credentials: 'include', cache: 'no-store' },
  );
  const payload = await safeJson<DigikalaProductSourceResponse & { error?: string }>(response);
  if (!response.ok || !payload?.product) {
    throw new Error(payload?.error || 'خواندن اطلاعات محصول از دیجی‌کالا ممکن نشد.');
  }
  return payload as Required<Pick<DigikalaProductSourceResponse, 'product'>> &
    DigikalaProductSourceResponse;
}

export async function uploadDigikalaImageByUrl(imageUrl: string) {
  const formData = new FormData();
  formData.append('url', imageUrl);
  formData.append('scope', 'gallery');
  const response = await axiosRequest('/api/media/upload-by-url?scope=gallery', {
    method: 'POST',
    credentials: 'include',
    body: formData,
  });
  const payload = await safeJson<{ media?: { id?: string } }>(response);
  return response.ok && payload?.media?.id ? String(payload.media.id) : null;
}

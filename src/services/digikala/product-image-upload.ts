import { dgkOpenApiRequest } from './open-api';
import { uniqueDigikalaImageUrls } from './image-quality';
import { axiosRequest } from '@/utils/axios-request';

const DEFAULT_MAX_PRODUCT_IMAGE_COUNT = 100;
const MAX_PRODUCT_IMAGE_COUNT = 1000;
export const MAX_PRODUCT_IMAGE_BYTES = 50 * 1024 * 1024;
const IMAGE_UPLOAD_CONCURRENCY = 3;

export type ProductImageUploadItem = {
  index: number;
  sourceUrl: string;
  status: 'uploaded' | 'failed' | 'skipped';
  providerId?: string;
  bytes?: number;
  contentType?: string;
  error?: string;
};

export type ProductImageUploadResult = {
  ids: string[];
  results: ProductImageUploadItem[];
  requested: number;
  uploaded: number;
  failed: number;
  skipped: number;
};

function dataOf(value: any): any {
  return value?.data?.data ?? value?.data ?? value;
}

function configuredImageCount(): number {
  const configured = Number(process.env.DGK_PRODUCT_IMAGE_MAX_COUNT);
  if (!Number.isInteger(configured) || configured < 1) return DEFAULT_MAX_PRODUCT_IMAGE_COUNT;
  return Math.min(configured, MAX_PRODUCT_IMAGE_COUNT);
}

function safeSourceUrl(value: string): string {
  try {
    const url = new URL(value);
    return `${url.origin}${url.pathname}`;
  } catch {
    return '[invalid-url]';
  }
}

function imageFilename(index: number, contentType: string): string {
  const extension =
    contentType === 'image/png'
      ? 'png'
      : contentType === 'image/webp'
        ? 'webp'
        : contentType === 'image/avif'
          ? 'avif'
          : 'jpg';
  return `product-${index + 1}.${extension}`;
}

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message.slice(0, 240);
  return 'آپلود تصویر ناموفق بود';
}

/**
 * Downloads and uploads every requested product image independently. A
 * provider rejection or a broken CDN URL is recorded against that image and
 * does not discard the images that were uploaded successfully.
 */
export async function uploadDigikalaProductImages(
  vendorId: string,
  urls: unknown,
): Promise<ProductImageUploadResult> {
  const imageUrls = uniqueDigikalaImageUrls(Array.isArray(urls) ? urls : []);
  const maxCount = configuredImageCount();
  const selectedUrls = imageUrls.slice(0, maxCount);
  const results: ProductImageUploadItem[] = [];
  const ids: string[] = [];

  imageUrls.slice(maxCount).forEach((sourceUrl, offset) => {
    results.push({
      index: maxCount + offset,
      sourceUrl: safeSourceUrl(sourceUrl),
      status: 'skipped',
      error: `تعداد تصاویر از سقف حفاظتی ${maxCount} بیشتر است؛ مقدار را با DGK_PRODUCT_IMAGE_MAX_COUNT افزایش دهید`,
    });
  });

  let nextIndex = 0;
  const uploadOne = async () => {
    while (true) {
      const index = nextIndex++;
      const sourceUrl = selectedUrls[index];
      if (!sourceUrl) return;
      const item: ProductImageUploadItem = {
        index,
        sourceUrl: safeSourceUrl(sourceUrl),
        status: 'failed',
      };
      try {
        const response = await axiosRequest(sourceUrl, {
          method: 'GET',
          timeoutMs: 30_000,
          headers: { Accept: 'image/avif,image/webp,image/jpeg,image/png,*/*' },
        });
        if (!response.ok) throw new Error(`تصویر قابل دریافت نیست: HTTP ${response.status}`);
        const blob = await response.blob();
        const contentType = String(response.headers.get('content-type') || blob.type || '')
          .split(';')[0]
          .trim()
          .toLowerCase();
        if (!contentType.startsWith('image/')) throw new Error('پاسخ منبع تصویر نیست');
        if (!blob.size || blob.size > MAX_PRODUCT_IMAGE_BYTES)
          throw new Error('حجم تصویر باید حداکثر ۵۰ مگابایت باشد');

        const form = new FormData();
        form.append('file', blob, imageFilename(index, contentType));
        form.append('slot', String(index));
        const uploaded = dataOf(
          await dgkOpenApiRequest({
            vendorId,
            method: 'POST',
            path: ['product-creation', 'images', 'upload'],
            body: form,
            bodyType: 'formData',
          }),
        );
        const id = String(uploaded?.id ?? uploaded?.data?.id ?? '').trim();
        if (!id) throw new Error('شناسه تصویر از دیجی‌کالا دریافت نشد');
        ids[index] = id;
        results.push({
          index,
          sourceUrl: safeSourceUrl(sourceUrl),
          status: 'uploaded',
          providerId: id,
          bytes: blob.size,
          contentType,
        });
      } catch (error) {
        results.push({ ...item, error: errorMessage(error) });
      }
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(IMAGE_UPLOAD_CONCURRENCY, selectedUrls.length) }, uploadOne),
  );
  results.sort((left, right) => left.index - right.index);
  const uploaded = results.filter((item) => item.status === 'uploaded').length;
  const failed = results.filter((item) => item.status === 'failed').length;
  const skipped = results.filter((item) => item.status === 'skipped').length;
  return {
    ids: ids.filter(Boolean),
    results,
    requested: imageUrls.length,
    uploaded,
    failed,
    skipped,
  };
}

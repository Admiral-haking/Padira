import { downloadAndUploadImage } from '@/services/digikala/dgk-image-utils';

import type { DgkVariantRow } from './compare-variants-types';
// One implementation of the AI-variant merge, shared with the fresh-import flow:
// both feed the same prompt contract, so they must derive fields identically.
export {
  compactDigikalaVariant,
  mergeDigikalaGalleryImageUrls,
  normalizeGeneratedVariants,
  sanitizeGeneratedAttributeValues,
  parseGeneratedProductResponse,
} from './variant-helpers';

export const UNIT_OPTIONS = [
  { value: 'unit', label: 'عدد' },
  { value: 'pair', label: 'جفت' },
  { value: 'kg', label: 'کیلوگرم' },
  { value: 'g', label: 'گرم' },
  { value: 'lb', label: 'پوند' },
  { value: 'oz', label: 'اونس' },
  { value: 'l', label: 'لیتر' },
  { value: 'ml', label: 'میلی‌لیتر' },
] as const;

export const LARGE_VARIANT_COUNT = 20;
export const AI_PROMPT_VARIANT_LIMIT = 12;
export const IMAGE_UPLOAD_CONCURRENCY = 4;

export function clonePlain<T>(value: T): T {
  return value == null ? value : JSON.parse(JSON.stringify(value));
}

export function uniqueStrings(values: unknown[]): string[] {
  return Array.from(
    new Set(values.map((value) => (typeof value === 'string' ? value.trim() : '')).filter(Boolean)),
  );
}

export function cleanImageUrl(value: string): string {
  return value.split('#')[0].trim();
}

export function variantCodeKey(item: DgkVariantRow, index: number): string {
  return String(item.product_variant_id || item.id || index);
}

export async function uploadImagesByUrl(
  imageUrls: string[],
  concurrency = IMAGE_UPLOAD_CONCURRENCY,
): Promise<Map<string, string>> {
  const urls = uniqueStrings(imageUrls.map(cleanImageUrl));
  const result = new Map<string, string>();

  for (let index = 0; index < urls.length; index += concurrency) {
    const chunk = urls.slice(index, index + concurrency);
    const uploaded = await Promise.allSettled(
      chunk.map(async (url) => [url, await downloadAndUploadImage(url)] as const),
    );
    uploaded.forEach((item) => {
      if (item.status === 'fulfilled') {
        result.set(item.value[0], item.value[1]);
      }
    });
  }

  return result;
}

export const RESERVED_CODES_CMP_PREFIX = 'dgk-cmp-codes:';

export function assignReservedCodes<T extends { exists?: boolean; supplier_code?: unknown }>(
  variants: T[],
  codes: string[],
): T[] {
  let codeIndex = 0;
  return variants.map((item) => {
    if (item.exists || String(item.supplier_code ?? '').trim() || codeIndex >= codes.length) {
      return item;
    }
    return { ...item, supplier_code: codes[codeIndex++] };
  });
}

/** Re-apply codes reserved in the current browser session after a fresh API read. */
export function applyReservedCodes<T extends { variants?: Array<Record<string, any>> }>(
  response: T,
  productId: string | number,
): T {
  if (typeof window === 'undefined' || !Array.isArray(response?.variants)) return response;
  try {
    const raw = sessionStorage.getItem(`${RESERVED_CODES_CMP_PREFIX}${productId}`);
    const reserved = raw ? JSON.parse(raw)?.reservedCodes : undefined;
    if (!reserved || typeof reserved !== 'object') return response;
    return {
      ...response,
      variants: response.variants.map((item) => {
        const key = String(item.product_variant_id ?? item.id ?? '');
        const code = String((reserved as Record<string, unknown>)[key] ?? '').trim();
        return code ? { ...item, supplier_code: code } : item;
      }),
    };
  } catch {
    return response;
  }
}

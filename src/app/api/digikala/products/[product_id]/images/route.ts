import { NextRequest, NextResponse } from 'next/server';
import { normalizeDigikalaProductForPrompt } from '@/services/digikala/product-prompt-source';
import { fetchDigikalaPublicProduct } from '@/services/digikala/public-product-fetch';
import {
  extractDigikalaImageUrls,
  uniqueDigikalaImageUrls,
} from '@/services/digikala/dgk-image-utils';

export const runtime = 'nodejs';

type ImagePayload = {
  productId: string;
  title: string;
  brand: string;
  category: string;
  gallery: { main: string[]; list: string[]; all: string[] };
  count: number;
};

const IMAGE_CACHE_TTL_MS = 5 * 60 * 1000;
const imageCache = new Map<string, { expiresAt: number; payload: ImagePayload }>();
const imageInflight = new Map<string, Promise<ImagePayload>>();

type RouteContext = { params: Promise<{ product_id: string }> };

/**
 * Fetches product images from Digikala's public API
 * Returns all gallery images
 */
export async function GET(req: NextRequest, context: RouteContext): Promise<NextResponse> {
  const { product_id } = await context.params;

  if (!product_id) {
    return NextResponse.json({ error: 'product_id is required' }, { status: 400 });
  }

  const cached = imageCache.get(product_id);
  if (cached && cached.expiresAt > Date.now()) return NextResponse.json(cached.payload);
  if (cached) imageCache.delete(product_id);

  const pending = imageInflight.get(product_id);
  if (pending) {
    try {
      return NextResponse.json(await pending);
    } catch {
      // The owner request returns the upstream error; a later request may retry.
    }
  }

  const load = (async (): Promise<ImagePayload> => {
    const response = await fetchDigikalaPublicProduct(product_id);

    if (!response.ok) {
      const error = new Error(`Digikala API returned ${response.status}`) as Error & {
        status?: number;
      };
      error.status = response.status;
      throw error;
    }

    const data = await response.json();
    const product = data?.data?.product;

    if (!product) {
      const error = new Error('Product not found in Digikala') as Error & { status?: number };
      error.status = 404;
      throw error;
    }

    const normalized = normalizeDigikalaProductForPrompt(product);

    // The public API has returned both `{ url: string[] }` and arrays of
    // `{ url }`; pass the whole value to the tolerant extractor instead of
    // assuming `.url` always exists.
    const images = product.images || {};
    const mainUrls = extractDigikalaImageUrls(images.main);
    const listUrls = extractDigikalaImageUrls(images.list);

    // Safe extraction from product.variants_images
    const variantsImages = product.variants_images || {};
    const variantMainUrls = extractDigikalaImageUrls(variantsImages.main);
    const variantListUrls = extractDigikalaImageUrls(variantsImages.list);
    const variantCollectionUrls = extractDigikalaImageUrls(variantsImages);

    // Product info
    const title = product.title_fa || product.title_en || '';
    const brand = product.brand?.title_fa || product.brand?.title_en || '';
    const category = product.category?.title_fa || product.category?.title_en || '';

    // Combine all unique URLs (product images + variant images)
    const allUrls = uniqueDigikalaImageUrls([
      ...normalized.images,
      ...mainUrls,
      ...listUrls,
      ...variantMainUrls,
      ...variantListUrls,
      ...variantCollectionUrls,
      ...normalized.variants.flatMap((variant: { images?: string[] }) => variant.images ?? []),
    ]);

    const payload: ImagePayload = {
      productId: product_id,
      title,
      brand,
      category,
      gallery: {
        main: mainUrls,
        list: listUrls,
        all: allUrls,
      },
      count: allUrls.length,
    };
    imageCache.set(product_id, { expiresAt: Date.now() + IMAGE_CACHE_TTL_MS, payload });
    return payload;
  })();
  imageInflight.set(product_id, load);

  try {
    return NextResponse.json(await load, {
      headers: { 'Cache-Control': 'private, max-age=300, stale-while-revalidate=60' },
    });
  } catch (error: any) {
    const timedOut =
      error?.code === 'ECONNABORTED' || /timeout|ETIMEDOUT/i.test(String(error?.message ?? error));
    if (timedOut) {
      console.warn('[digikala/images] Upstream timeout', { productId: product_id });
    } else {
      console.error('[digikala/images] Error:', error);
    }
    return NextResponse.json(
      {
        error: timedOut
          ? 'دریافت تصاویر دیجی‌کالا در زمان مقرر انجام نشد.'
          : error?.message || 'Failed to fetch product images',
      },
      { status: timedOut ? 504 : Number(error?.status) || 500 },
    );
  } finally {
    imageInflight.delete(product_id);
  }
}

import { connectMongoose } from '@/lib/mongoose';
import DgkVariantModel from '@/business/model-access/digikala/variants';
import {
  normalizeDigikalaProductForPrompt,
  parseDigikalaProductId,
} from '@/services/digikala/product-prompt-source';
import { buildImportedSitePricesFromRows } from '@/services/digikala/product-import-pricing';
import { fetchDigikalaPublicProduct } from '@/services/digikala/public-product-fetch';
import { normalizeDigikalaImageUrl } from '@/services/digikala/dgk-image-utils';
import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

const SOURCE_CACHE_TTL_MS = 60_000;
const sourceCache = new Map<string, { expiresAt: number; product: any }>();
const sourceInflight = new Map<string, Promise<any>>();

async function fetchProductOnce(productId: string) {
  const cached = sourceCache.get(productId);
  if (cached && cached.expiresAt > Date.now()) return cached.product;
  sourceCache.delete(productId);
  const existing = sourceInflight.get(productId);
  if (existing) return existing;
  const pending = (async () => {
    const response = await fetchDigikalaPublicProduct(productId);
    if (!response.ok) {
      const error = new Error(
        `دریافت اطلاعات دیجی‌کالا ناموفق بود (${response.status}).`,
      ) as Error & { status?: number };
      error.status = response.status;
      throw error;
    }
    const payload = await response.json();
    const product = payload?.data?.product;
    if (!product) throw Object.assign(new Error('محصول در دیجی‌کالا پیدا نشد.'), { status: 404 });
    sourceCache.set(productId, { expiresAt: Date.now() + SOURCE_CACHE_TTL_MS, product });
    return product;
  })();
  sourceInflight.set(productId, pending);
  try {
    return await pending;
  } finally {
    sourceInflight.delete(productId);
  }
}

export async function GET(req: NextRequest) {
  const source = new URL(req.url).searchParams.get('source') ?? '';
  const productId = parseDigikalaProductId(source);
  if (!productId) {
    return NextResponse.json({ error: 'لینک یا کد محصول دیجی‌کالا معتبر نیست.' }, { status: 400 });
  }

  try {
    const product = await fetchProductOnce(productId);

    // The public product API often omits color/size from each variant. Reuse
    // only the site's cached rows for the same real Digikala product and
    // variant id; never infer attributes from array order.
    const cachedVariants: Record<
      string,
      { displayNames: string[]; displayName?: unknown; imageUrls: string[] }
    > = {};
    const cachedPrices: Record<string, Array<{ site: string; amount: number }>> = {};
    const cachedPriceRows: Record<string, Array<{ vendorId?: unknown; price?: unknown }>> = {};
    const cachedLinkageRows: Array<Record<string, unknown>> = [];
    let cachedVendors: string[] = [];
    let cacheWarning: string | undefined;
    const numericProductId = Number(productId);
    if (Number.isInteger(numericProductId)) {
      try {
        await connectMongoose();
        const rows = await DgkVariantModel.find(
          { dgkProductId: numericProductId },
          {
            _id: 0,
            dgkVariantId: 1,
            displayName: 1,
            vendorId: 1,
            barcode: 1,
            quantity: 1,
            price: 1,
            referencePrice: 1,
            promotionPrice: 1,
            imageUrl: 1,
            productUrl: 1,
          },
        ).lean();
        for (const row of rows) {
          const variantKey = String(row.dgkVariantId);
          const cached = cachedVariants[variantKey] ?? { displayNames: [], imageUrls: [] };
          if (row.displayName) {
            cached.displayNames = Array.from(
              new Set([...cached.displayNames, String(row.displayName)]),
            );
            cached.displayName ??= row.displayName;
          }
          const imageUrl = normalizeDigikalaImageUrl(row.imageUrl);
          if (imageUrl) cached.imageUrls = Array.from(new Set([...cached.imageUrls, imageUrl]));
          cachedVariants[variantKey] = cached;
          cachedPriceRows[variantKey] = [
            ...(cachedPriceRows[variantKey] ?? []),
            { vendorId: row.vendorId, price: row.price },
          ];
          cachedPrices[variantKey] = buildImportedSitePricesFromRows(cachedPriceRows[variantKey]);
          cachedLinkageRows.push(row as Record<string, unknown>);
        }
        cachedVendors = Array.from(
          new Set(
            cachedLinkageRows.map((row) => String(row.vendorId ?? '').trim()).filter(Boolean),
          ),
        );
      } catch (error) {
        // The public source is still useful during a short DB outage. Do not
        // fabricate attributes; simply return the upstream facts without the
        // optional local enrichment.
        cacheWarning = 'اطلاعات تکمیلی واریانت‌ها از حافظهٔ محلی در دسترس نبود.';
        console.warn('[digikala-import] cached variant enrichment unavailable', error);
      }
    }

    // A variant id is not a seller identity. When cached rows belong to more
    // than one seller, do not let the last row overwrite the display data for
    // the others; the upstream product facts remain safe to import.
    const normalizedProduct = normalizeDigikalaProductForPrompt(product, {
      cachedVariants,
      sitePrices: cachedPrices,
    });
    const vendors = cachedVendors;
    const sourceVariants = Array.isArray(normalizedProduct.variants)
      ? normalizedProduct.variants
      : [];
    const linkageRows =
      vendors.length === 1
        ? sourceVariants.flatMap((variant: any) => {
            const row = cachedLinkageRows.find(
              (candidate) =>
                String(candidate.dgkVariantId ?? '') === String(variant.digikalaVariantId ?? ''),
            );
            if (!row) return [];
            return [
              {
                product_variant_id: variant.digikalaVariantId,
                product_id: numericProductId,
                supplier_code:
                  String(row.barcode ?? variant.supplierCode ?? '').trim() || undefined,
                marketplace_seller_stock: row.quantity,
                price_sale: Number(row.price ?? 0) * 10,
                price_list: Number(row.referencePrice ?? 0) * 10,
                promotion_price: Number(row.promotionPrice ?? 0) * 10,
                is_in_promotion: Number(row.promotionPrice ?? 0) > 0,
                image_src: row.imageUrl ?? variant.images?.[0],
                product_url: row.productUrl ?? undefined,
                title: row.displayName ?? variant.displayName,
              },
            ];
          })
        : [];

    const warnings = [
      ...(vendors.length > 1
        ? ['چند فروشنده برای این محصول در حافظهٔ محلی پیدا شد؛ اتصال خودکار انجام نشد.']
        : []),
      ...(cacheWarning ? [cacheWarning] : []),
    ];

    return NextResponse.json({
      product: normalizedProduct,
      ...(vendors.length === 1 && linkageRows.length > 0
        ? {
            dgkImport: { vendorId: vendors[0], productId: numericProductId, variants: linkageRows },
          }
        : {}),
      ...(warnings.length ? { warnings } : {}),
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'ارتباط با دیجی‌کالا برقرار نشد.' },
      { status: Number.isInteger(error?.status) ? error.status : 502 },
    );
  }
}

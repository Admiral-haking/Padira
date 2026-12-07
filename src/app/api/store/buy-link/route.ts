import { NextRequest, NextResponse } from 'next/server';
import { Types } from 'mongoose';
import ProductModel from '@/business/model-access/catalog/Product';
import { connectMongoose } from '@/lib/mongoose';
import { scopedToSite } from '@/services/settings/siteScope';
import { resolveSiteFinalPrice, resolveSitePrice } from '@/services/catalog/sitePricing';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const variantId = request.nextUrl.searchParams.get('variant')?.trim() ?? '';
  if (!Types.ObjectId.isValid(variantId))
    return NextResponse.json({ error: 'کالای لینک خرید معتبر نیست.' }, { status: 400 });

  await connectMongoose();
  const product = await ProductModel.findOne(
    { ...scopedToSite({ status: 'active' }), 'variants._id': variantId, 'variants.active': true },
    { title: 1, slug: 1, variants: 1 },
  ).lean();
  const variant = product?.variants?.find((item) => String(item._id) === variantId && item.active);
  if (!product || !variant)
    return NextResponse.json({ error: 'این کالا در حال حاضر قابل خرید نیست.' }, { status: 404 });

  const base = resolveSitePrice(variant);
  const price = resolveSiteFinalPrice(variant);
  const mediaThumbId = variant.mediaIds?.[0] ? String(variant.mediaIds[0]) : undefined;
  return NextResponse.json(
    {
      line: {
        productId: String(product._id),
        productSlug: product.slug,
        title: product.title,
        variantId: String(variant._id),
        sku: variant.sku,
        priceModel: variant.price.model,
        unitOfMeasure: variant.price.unitOfMeasure,
        unitPriceBase: price,
        variantOfferAmount: Math.max(0, base.amount - price),
        mediaThumbId,
        weightGramsPerUnit: undefined,
        minimumOrderQuantity: variant.minimumOrderQuantity,
        maximumOrderQuantity: variant.maximumOrderQuantity,
      },
    },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}

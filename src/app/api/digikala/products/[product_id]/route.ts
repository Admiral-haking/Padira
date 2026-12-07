import { dgkGetProducts, dgkGetProductVariants } from '@/services/digikala/products';
import ProductModel from '@/business/model-access/catalog/Product';
import DgkVariantModel from '@/business/model-access/digikala/variants';
import { connectMongoose } from '@/lib/mongoose';
import { requirePermission } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

type RouteContext = { params: Promise<{ product_id: string }> };

export async function GET(req: NextRequest, context: RouteContext): Promise<NextResponse> {
  await requirePermission(req, 'products:read');
  const { product_id } = await context.params;

  await connectMongoose();

  const url = new URL(req.url);
  const vendorId = url.searchParams.get('vendorId');

  if (!vendorId) return NextResponse.json({ error: 'vendorId is needed' }, { status: 400 });

  const res = await dgkGetProductVariants(vendorId, product_id);

  // Keep the central site's barcode/SKU visible when Digikala has not been
  // mapped yet. This is deliberately a separate field: it must never be
  // presented as a confirmed Digikala supplier_code.
  const dgkProductId = Number(product_id);
  const mapped = await DgkVariantModel.findOne(
    { vendorId, dgkProductId, productId: { $ne: null } },
    { productId: 1 },
  ).lean();
  const product = mapped?.productId
    ? await ProductModel.findById(mapped.productId, { _id: 1, slug: 1, variants: 1 }).lean()
    : await ProductModel.findOne(
        { slug: new RegExp(`^${product_id}(?:-|$)`, 'i') },
        { _id: 1, slug: 1, variants: 1 },
      ).lean();
  if (product?.variants?.length) {
    const localByVariant = new Map<string, { barcode?: string; sku?: string }>();
    for (const variant of product.variants) {
      localByVariant.set(String(variant._id), variant);
      if (variant.sku) localByVariant.set(String(variant.sku), variant);
      if (variant.barcode) localByVariant.set(String(variant.barcode), variant);
    }
    res.data.items = res.data.items.map((item: any) => {
      const local =
        localByVariant.get(String(item.product_variant_id)) ||
        localByVariant.get(String(item.supplier_code));
      const siteCode = String(local?.barcode || local?.sku || '').trim();
      if (!local) return item;
      return {
        ...item,
        ...(siteCode ? { site_supplier_code: siteCode } : {}),
        site_product_id: String(product?._id ?? ''),
        site_product_slug: String((product as any)?.slug ?? ''),
        site_variant_id: String((local as any)?._id ?? ''),
      };
    });
  }

  return NextResponse.json(res);
}

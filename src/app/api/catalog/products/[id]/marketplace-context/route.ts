import { NextRequest, NextResponse } from 'next/server';
import { Types } from 'mongoose';
import { requirePermission } from '@/lib/auth';
import { connectMongoose } from '@/lib/mongoose';
import ProductModel from '@/business/model-access/catalog/Product';
import DgkVariantModel from '@/business/model-access/digikala/variants';
import BslVariantModel from '@/business/model-access/basalaam/variants';
import SnapVariantModel from '@/business/model-access/snapp/variants';
import { summarizeMarketplaceConnections } from '@/services/catalog/marketplace-connection-state';
import { currentSiteKey, SITE_KEYS } from '@/services/settings/siteScope';
import { getVendors } from '@/services/settings/vendorService';

export const runtime = 'nodejs';

export async function GET(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  await requirePermission(req, 'products:read');
  const { id } = await context.params;
  if (!Types.ObjectId.isValid(id))
    return NextResponse.json({ error: 'invalid_product_id' }, { status: 400 });
  await connectMongoose();
  const product = await ProductModel.findById(id, { title: 1, slug: 1, variants: 1 }).lean();
  if (!product) return NextResponse.json({ error: 'product_not_found' }, { status: 404 });
  const variants = Array.isArray(product.variants) ? product.variants : [];
  const variantIds = variants.map((variant: any) => variant._id).filter(Boolean);
  const barcodes = variants.map((variant: any) => variant.barcode).filter(Boolean);
  // Imported marketplace rows are not always backfilled with productId. Keep
  // the product page useful by resolving the same rows through variant id or
  // barcode as well, without guessing across unrelated products.
  const baseFilter = {
    $or: [
      { productId: new Types.ObjectId(id) },
      ...(variantIds.length ? [{ variantId: { $in: variantIds } }] : []),
      ...(barcodes.length ? [{ barcode: { $in: barcodes } }] : []),
    ],
  };
  const siteKey = currentSiteKey();
  const siteKeys = siteKey === SITE_KEYS.ghalbDovom ? [siteKey, SITE_KEYS.sarayeHamid] : [siteKey];
  const [dgkVendorRows, bslVendorRows, snpVendorRows] = await Promise.all(
    (['dgk', 'basalaam', 'snapp'] as const).map((service) =>
      Promise.all(siteKeys.map((key) => getVendors(service, key))).then((groups) =>
        Array.from(new Set(groups.flat().map(String))),
      ),
    ),
  );
  const scopedFilter = (vendorIds: string[]) => ({
    $and: [baseFilter, { vendorId: { $in: vendorIds } }],
  });
  const [digikala, basalam, snapp] = await Promise.all([
    DgkVariantModel.find(scopedFilter(dgkVendorRows), {
      _id: 0,
      vendorId: 1,
      variantId: 1,
      dgkProductId: 1,
      dgkVariantId: 1,
      barcode: 1,
      linkageIssue: 1,
      price: 1,
      quantity: 1,
      updatedAt: 1,
    }).lean(),
    BslVariantModel.find(scopedFilter(bslVendorRows), {
      _id: 0,
      vendorId: 1,
      variantId: 1,
      bslProductId: 1,
      bslVariantId: 1,
      barcode: 1,
      linkageIssue: 1,
      price: 1,
      quantity: 1,
      updatedAt: 1,
    }).lean(),
    SnapVariantModel.find(scopedFilter(snpVendorRows), {
      _id: 0,
      vendorId: 1,
      variantId: 1,
      snpProductId: 1,
      barcode: 1,
      linkageIssue: 1,
      price: 1,
      quantity: 1,
      updatedAt: 1,
    }).lean(),
  ]);
  const parentProducts = Array.from(
    new Map(
      digikala
        .filter((row: any) => row.dgkProductId !== undefined && row.dgkProductId !== null)
        .map((row: any) => [
          String(row.dgkProductId),
          {
            dgkProductId: Number(row.dgkProductId),
            url: `https://www.digikala.com/product/dkp-${row.dgkProductId}/`,
            vendors: digikala
              .filter(
                (candidate: any) => String(candidate.dgkProductId) === String(row.dgkProductId),
              )
              .map((candidate: any) => ({
                vendorId: candidate.vendorId,
                dgkVariantId: candidate.dgkVariantId ?? candidate.variantId,
                barcode: candidate.barcode,
                price: candidate.price,
                quantity: candidate.quantity,
                linkageIssue: candidate.linkageIssue,
              })),
          },
        ]),
    ).values(),
  );
  return NextResponse.json({
    productId: id,
    product: { title: product.title, slug: product.slug, variantCount: variants.length },
    digikalaParentProducts: parentProducts,
    connections: { digikala, basalam, snapp },
    connectionSnapshot: summarizeMarketplaceConnections({
      dgk: digikala as any[],
      bsl: basalam as any[],
      snp: snapp as any[],
    }),
  });
}

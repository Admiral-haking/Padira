import { requirePermission } from '@/lib/auth';
import { getVendors } from '@/services/settings/vendorService';
import { connectMongoose } from '@/lib/mongoose';
import DgkVariantModel from '@/business/model-access/digikala/variants';
import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

export async function GET(req: NextRequest, context: { params: Promise<{ product_id: string }> }) {
  await requirePermission(req, 'products:read');
  await connectMongoose();
  const { product_id } = await context.params;
  const source = req.nextUrl.searchParams.get('sourceVendorId')?.trim();
  const vendors = (await getVendors('dgk')).filter((vendor) => vendor !== source);
  const numericProductId = Number(product_id);
  const cachedRows =
    Number.isInteger(numericProductId) && vendors.length
      ? await DgkVariantModel.find(
          { dgkProductId: numericProductId, vendorId: { $in: vendors } },
          { vendorId: 1, dgkVariantId: 1 },
        ).lean()
      : [];
  const cachedByVendor = new Map<string, number>();
  for (const row of cachedRows) {
    const vendor = String(row.vendorId || '').trim();
    if (!vendor) continue;
    cachedByVendor.set(vendor, (cachedByVendor.get(vendor) ?? 0) + 1);
  }
  const results = vendors.map((vendor) => {
    const variantCount = cachedByVendor.get(vendor) ?? 0;
    return {
      vendor,
      exists: variantCount > 0,
      variantCount,
      cached: true,
      source: 'database' as const,
    };
  });
  const response = NextResponse.json({ product_id, source: 'database', vendors: results });
  response.headers.set('Cache-Control', 'private, max-age=30, stale-while-revalidate=60');
  return response;
}

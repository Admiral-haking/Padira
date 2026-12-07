import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import { connectMongoose } from '@/lib/mongoose';
import { getVendors } from '@/services/settings/vendorService';
import {
  buildMarketplaceCapabilitySnapshot,
  getMarketplaceCapabilities,
  type ProductCreationPlatform,
} from '@/domain/product-creation';

export const runtime = 'nodejs';

const platforms: ProductCreationPlatform[] = ['digikala', 'basalaam', 'snapp'];

export async function GET(req: NextRequest) {
  await requirePermission(req, 'products:read');
  await connectMongoose();
  const platform = req.nextUrl.searchParams.get('platform') as ProductCreationPlatform | null;
  const vendorId = String(req.nextUrl.searchParams.get('vendorId') ?? '').trim();
  if (!platform || !platforms.includes(platform))
    return NextResponse.json(
      { error: 'platform must be digikala, basalaam or snapp' },
      { status: 400 },
    );

  const capability = getMarketplaceCapabilities(platform);
  if (vendorId) {
    return NextResponse.json({
      platform,
      vendorId,
      capabilities: buildMarketplaceCapabilitySnapshot({
        platform,
        vendorId,
        source: 'configured',
      }),
    });
  }

  const service: 'dgk' | 'basalaam' | 'snapp' =
    platform === 'digikala' ? 'dgk' : platform === 'basalaam' ? 'basalaam' : 'snapp';
  const vendors = await getVendors(service).catch(() => []);
  return NextResponse.json({
    platform,
    capabilities: capability,
    vendors: vendors.map((value) => ({
      vendorId: value,
      capabilities: buildMarketplaceCapabilitySnapshot({
        platform,
        vendorId: value,
        source: 'configured',
      }),
    })),
  });
}

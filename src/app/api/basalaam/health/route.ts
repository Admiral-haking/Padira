import { NextRequest, NextResponse } from 'next/server';
import BslOrder from '@/business/model-access/basalaam/orders';
import BslVariantModel from '@/business/model-access/basalaam/variants';
import { requirePermission } from '@/lib/auth';
import { connectMongoose } from '@/lib/mongoose';
import { bslGetVendorStatus } from '@/services/basalaam/auth';
import { getVendors } from '@/services/settings/vendorService';
import { buildMarketplaceCapabilitySnapshot } from '@/domain/product-creation';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  await requirePermission(req, 'orders:read');
  await connectMongoose();
  const vendors = await getVendors('basalaam');
  const items = await Promise.all(
    vendors.map(async (vendorId) => {
      try {
        const [status, variants, missingBarcodes, openOrders] = await Promise.all([
          bslGetVendorStatus(vendorId),
          BslVariantModel.countDocuments({ vendorId }),
          BslVariantModel.countDocuments({ vendorId, $or: [{ barcode: '' }, { barcode: null }] }),
          BslOrder.countDocuments({ vendorId, bslOrderStatus: { $nin: [40, 50, 60, 70] } }),
        ]);
        return {
          vendorId,
          status: status.status === 'فعال' ? 'connected' : 'attention',
          providerStatus: status.status,
          description: status.desc,
          metrics: { variants, missingBarcodes, openOrders },
          capabilities: buildMarketplaceCapabilitySnapshot({
            platform: 'basalaam',
            vendorId,
            source: 'configured',
          }),
        };
      } catch (error: any) {
        return {
          vendorId,
          status: 'error',
          description: String(error?.message ?? 'خطای بررسی اتصال باسلام').slice(0, 240),
          capabilities: buildMarketplaceCapabilitySnapshot({
            platform: 'basalaam',
            vendorId,
            source: 'configured',
          }),
        };
      }
    }),
  );
  return NextResponse.json({
    generatedAt: new Date().toISOString(),
    platform: 'basalaam',
    vendors: items,
  });
}

import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import { connectMongoose } from '@/lib/mongoose';
import SnapVariantModel from '@/business/model-access/snapp/variants';
import { snpGetVendors } from '@/snapp/api';
import { getSnappProductCreationCapabilities } from '@/services/snapp/product-adapter';
import { getVendorsFresh } from '@/services/settings/vendorService';
import { summarizeSnappConnection } from '@/snapp/connection-status';

export const runtime = 'nodejs';

function safeMessage(error: unknown) {
  return String(error instanceof Error ? error.message : error || 'خطای نامشخص')
    .replace(/token|secret|password|authorization|api[-_]?key/gi, '[REDACTED]')
    .slice(0, 240);
}

export async function GET(req: NextRequest) {
  await requirePermission(req, 'orders:read');
  await connectMongoose();
  const configuredVendors = await getVendorsFresh('snapp');
  const vendors = await Promise.all(
    configuredVendors.map(async (vendorId) => {
      const capabilities = getSnappProductCreationCapabilities(vendorId);
      try {
        const [remote, variants, missingBarcodes] = await Promise.all([
          snpGetVendors(vendorId),
          SnapVariantModel.countDocuments({ vendorId }),
          SnapVariantModel.countDocuments({
            vendorId,
            $or: [{ barcode: '' }, { barcode: null }],
          }),
        ]);
        const connection = summarizeSnappConnection(remote);
        return {
          vendorId,
          // A valid token with no active branch is a registered connection,
          // not a healthy operational connection. This prevents the health
          // card from showing green while all branch actions are disabled.
          status:
            connection.state === 'active'
              ? 'connected'
              : connection.state === 'auth_failed'
                ? 'attention'
                : 'registered_inactive',
          providerStatus: remote.status,
          connectionState: connection.state,
          branchCount: connection.branchCount,
          activeBranches: connection.activeBranches,
          connectionMessage: connection.message,
          branches: Array.isArray(remote.data)
            ? remote.data.map((branch) => ({
                id: String(branch.id),
                title: branch.title,
                status: branch.status,
              }))
            : [],
          metrics: { variants, missingBarcodes },
          capabilities,
        };
      } catch (error) {
        return {
          vendorId,
          status: 'error',
          description: safeMessage(error),
          branches: [],
          capabilities,
        };
      }
    }),
  );

  return NextResponse.json({
    generatedAt: new Date().toISOString(),
    platform: 'snapp',
    productCreation: { supported: false, reason: 'official_create_endpoint_not_verified' },
    vendors,
  });
}

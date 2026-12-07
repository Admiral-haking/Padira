import { connectMongoose } from '@/lib/mongoose';
import { getVendors } from '@/services/settings/vendorService';
import ServiceInfoModel from '@/models/settings/serviceInfo';
import {
  getDgkVariantSync,
  reconcileDgkVariantReservations,
  type DgkVariantSyncChanges,
} from '@/services/digikala/sync-variants';
import { getDgkVariantUpdate } from '@/services/digikala/veriant-update';
import { getDgkPriceUpdate } from '@/services/digikala/price-update';
import { dgkSyncActiveOrders } from '@/services/digikala/sync-active-orders';
import { dgkSyncHistoryOrders } from '@/services/digikala/sync-history-orders';
import { dgkSyncShipBySellerOrders } from '@/services/digikala/sync-sbs-orders';
import { mapConcurrent, VENDOR_CONCURRENCY } from '@/sync/concurrency';
import { ensureDgkOrderIndexes } from '@/models/digikala/orders';
import { backfillDgkOrdersToTracking } from '@/services/digikala/backfill-tracking';
import { isExternalMarketplaceStockAutoRestoreEnabled } from '@/services/settings/settingsService';

// Vendors are independent accounts (separate rate limits), so they're synced in
// parallel; the per-vendor item paging stays sequential to respect each
// account's rate limit.

/**
 * A disconnected marketplace must never make local checkout or the other
 * marketplaces fail closed. Set to false while seller credentials are absent
 * or expired; re-enable only after validating fresh credentials.
 */
export function isDigikalaSyncEnabled() {
  return process.env.DIGIKALA_SYNC_ENABLED !== 'false';
}

async function getDgkVendors() {
  const [configured, tokenVendors] = await Promise.all([
    getVendors('dgk'),
    ServiceInfoModel.distinct('vendorId', { service: 'dgk', id: 'auth_token' }),
  ]);

  return Array.from(new Set([...configured, ...tokenVendors].filter(Boolean)));
}

function getDgkSyncErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  return 'digikala_vendor_sync_failed';
}

export async function syncDgkVendorsVariants() {
  if (!isDigikalaSyncEnabled())
    return { vendors: 0, succeeded: 0, failed: 0, skipped: true, reservationReconcile: null };
  await connectMongoose();
  const autoRepairExternalStock = await isExternalMarketplaceStockAutoRestoreEnabled();
  const vendors = await getDgkVendors();
  const results = await mapConcurrent(vendors, VENDOR_CONCURRENCY, (vendorId) =>
    getDgkVariantSync(vendorId, { autoRepairExternalStock }),
  );
  const changes = results.map((result) => {
    if (result.status === 'fulfilled') return result.value as DgkVariantSyncChanges;
    const reason = result.reason as { changes?: DgkVariantSyncChanges };
    return reason?.changes ?? { touchedVariantIds: [], pushVariantIds: [] };
  });
  const touchedVariantIds = Array.from(
    new Set(changes.flatMap((result) => result.touchedVariantIds)),
  );
  const pushVariantIds = Array.from(new Set(changes.flatMap((result) => result.pushVariantIds)));
  const failed = results.filter(
    (result): result is PromiseRejectedResult => result.status === 'rejected',
  );
  results.forEach((result, index) => {
    if (result.status === 'rejected') {
      console.error(
        'dgk variant vendor failed',
        vendors[index],
        getDgkSyncErrorMessage(result.reason),
      );
    }
  });
  if (failed.length > 0) {
    throw new AggregateError(
      failed.map((result) => result.reason),
      `digikala_${failed.length}_of_${vendors.length}_variant_vendors_failed`,
    );
  }
  // Rebuild the local reservation ledger only after every vendor pagination
  // completed. A partial response must never look like zero reservations.
  const reservationReconcile = await reconcileDgkVariantReservations(
    touchedVariantIds,
    pushVariantIds,
  );
  return {
    vendors: vendors.length,
    succeeded: vendors.length - failed.length,
    failed: failed.length,
    reservationReconcile,
  };
}

type SyncStockProps = {
  barcode: string;
  stock: number;
}[];
export async function syncDgkVendorsStock(variants: SyncStockProps) {
  if (!isDigikalaSyncEnabled()) return { skipped: true, variants: variants.length };
  await connectMongoose();
  const vendors = await getDgkVendors();
  await mapConcurrent(vendors, VENDOR_CONCURRENCY, async (vendorId) => {
    for (let i = 0; i < variants.length; i++) {
      const { barcode, stock } = variants[i];
      await getDgkVariantUpdate(vendorId, barcode, stock);
    }
  });
}

type SyncPriceProps = {
  barcode: string;
  price: number;
}[];
export async function syncDgkVendorsPrice(variants: SyncPriceProps) {
  if (!isDigikalaSyncEnabled()) return { skipped: true, variants: variants.length };
  await connectMongoose();
  const vendors = await getDgkVendors();
  await mapConcurrent(vendors, VENDOR_CONCURRENCY, async (vendorId) => {
    for (let i = 0; i < variants.length; i++) {
      const { barcode, price } = variants[i];
      await getDgkPriceUpdate(vendorId, barcode, price);
    }
  });
}

export async function syncDgkVendorsOrders() {
  if (!isDigikalaSyncEnabled()) return { vendors: 0, succeeded: 0, failed: 0, skipped: true };
  await connectMongoose();
  await ensureDgkOrderIndexes();
  const vendors = await getDgkVendors();
  console.log('dgk order sync vendors', vendors);
  const results = await mapConcurrent(vendors, VENDOR_CONCURRENCY, async (vendorId) => {
    await dgkSyncActiveOrders(vendorId);
    await dgkSyncHistoryOrders(vendorId);
    // SBS sync backfills postal tracking codes + shipment status onto the
    // trackers. A vendor without the sbs_orders scope just 401/403s — don't
    // let that abort the other vendors' order sync.
    try {
      await dgkSyncShipBySellerOrders(vendorId);
    } catch (err) {
      console.error('dgk SBS sync failed', vendorId, (err as { message?: string })?.message ?? err);
    }
  });
  results.forEach((result, index) => {
    if (result.status === 'rejected') {
      const reason = result.reason as { message?: string; data?: unknown };
      console.error(
        'dgk order vendor failed',
        vendors[index],
        reason?.message ?? result.reason,
        reason?.data,
      );
    }
  });
  const failed = results.filter(
    (result): result is PromiseRejectedResult => result.status === 'rejected',
  );
  if (vendors.length > 0 && failed.length === vendors.length) {
    throw new AggregateError(
      failed.map((result) => result.reason),
      `digikala_all_${failed.length}_vendors_failed: ${failed
        .map((result) => getDgkSyncErrorMessage(result.reason))
        .join(', ')}`,
    );
  }
  const backfill = await backfillDgkOrdersToTracking();
  console.log('dgk tracking backfill completed', backfill);
  return {
    vendors: vendors.length,
    succeeded: vendors.length - failed.length,
    failed: failed.length,
  };
}

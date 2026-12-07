import { connectMongoose } from '@/lib/mongoose';
import { getVendors } from '@/services/settings/vendorService';
import { snpSyncVariants } from '@/services/snapp/sycn-variants';
import { snpSyncPrice, snpSyncStock } from '@/services/snapp/sync-stock';
import { snpSyncOrders } from '@/services/snapp/sync-orders';
import { mapConcurrent, summarizeVendorSyncResults, VENDOR_CONCURRENCY } from '@/sync/concurrency';
import { ensureSnpOrderIndexes } from '@/models/snapp/orders';
import { isSnappAutomaticSyncEnabled } from '@/services/snapp/automatic-sync-policy';

// Vendors are independent accounts → synced in parallel.

export async function syncSnpVendorsVariants() {
  if (!isSnappAutomaticSyncEnabled()) {
    return {
      vendors: 0,
      succeeded: 0,
      failed: 0,
      skipped: true,
      reason: 'snapp_automatic_sync_disabled',
    };
  }
  await connectMongoose();
  const vendors = await getVendors('snapp');
  const results = await mapConcurrent(vendors, VENDOR_CONCURRENCY, (vendorId) =>
    snpSyncVariants(vendorId),
  );
  return summarizeVendorSyncResults('snapp_variants', vendors, results);
}

type SyncStockProps = {
  barcode: string;
  stock: number;
}[];
export async function syncSnpVendorsStock(variants: SyncStockProps) {
  if (!isSnappAutomaticSyncEnabled()) {
    return {
      vendors: 0,
      succeeded: 0,
      failed: 0,
      skipped: true,
      reason: 'snapp_automatic_sync_disabled',
    };
  }
  await connectMongoose();
  const vendors = await getVendors('snapp');
  const results = await mapConcurrent(vendors, VENDOR_CONCURRENCY, (vendorId) =>
    snpSyncStock(
      vendorId,
      variants.map((x) => ({ sku: x.barcode, stock: x.stock })),
    ),
  );
  return summarizeVendorSyncResults('snapp_stock', vendors, results);
}
type SyncPriceProps = {
  barcode: string;
  price: number;
}[];
export async function syncSnpVendorsPrice(variants: SyncPriceProps) {
  if (!isSnappAutomaticSyncEnabled()) {
    return {
      vendors: 0,
      succeeded: 0,
      failed: 0,
      skipped: true,
      reason: 'snapp_automatic_sync_disabled',
    };
  }
  await connectMongoose();
  const vendors = await getVendors('snapp');
  const results = await mapConcurrent(vendors, VENDOR_CONCURRENCY, (vendorId) =>
    snpSyncPrice(
      vendorId,
      variants.map((x) => ({ sku: x.barcode, price: x.price })),
    ),
  );
  return summarizeVendorSyncResults('snapp_price', vendors, results);
}

export async function syncSnpVendorsOrders() {
  await connectMongoose();
  await ensureSnpOrderIndexes();
  const vendors = await getVendors('snapp');
  const results = await mapConcurrent(vendors, VENDOR_CONCURRENCY, (vendorId) =>
    snpSyncOrders(vendorId),
  );
  return summarizeVendorSyncResults('snapp_orders', vendors, results, 'all');
}

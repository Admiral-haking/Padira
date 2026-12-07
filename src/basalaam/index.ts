import { connectMongoose } from '@/lib/mongoose';
import { getVendors } from '@/services/settings/vendorService';
import { getBslVariantSync } from '@/services/basalaam/syncVariants';
import { bslVariantPriceUpdate, bslVariantUpdate } from '@/services/basalaam/updateVarinat';
import { bslSyncOrders } from '@/services/basalaam/syncOrders';
import { mapConcurrent, summarizeVendorSyncResults, VENDOR_CONCURRENCY } from '@/sync/concurrency';
import { ensureBslOrderIndexes } from '@/models/basalaam/orders';

// Vendors are independent accounts → synced in parallel.

export async function syncBslVendorsVariants() {
  await connectMongoose();
  const vendors = await getVendors('basalaam');
  const results = await mapConcurrent(vendors, VENDOR_CONCURRENCY, (vendorId) =>
    getBslVariantSync(vendorId),
  );
  return summarizeVendorSyncResults('basalaam_variants', vendors, results);
}

type SyncStockProps = {
  barcode: string;
  stock: number;
}[];
export async function syncBslVendorsStock(variants: SyncStockProps) {
  await connectMongoose();
  const vendors = await getVendors('basalaam');
  const results = await mapConcurrent(vendors, VENDOR_CONCURRENCY, async (vendorId) => {
    for (let i = 0; i < variants.length; i++) {
      const { barcode, stock } = variants[i];
      await bslVariantUpdate(vendorId, barcode, stock);
    }
  });
  return summarizeVendorSyncResults('basalaam_stock', vendors, results);
}

type SyncPriceProps = {
  barcode: string;
  price: number;
}[];
export async function syncBslVendorsPrice(variants: SyncPriceProps) {
  await connectMongoose();
  const vendors = await getVendors('basalaam');
  const results = await mapConcurrent(vendors, VENDOR_CONCURRENCY, async (vendorId) => {
    for (let i = 0; i < variants.length; i++) {
      const { barcode, price } = variants[i];
      await bslVariantPriceUpdate(vendorId, barcode, price);
    }
  });
  return summarizeVendorSyncResults('basalaam_price', vendors, results);
}

export async function syncBslVendorsOrders() {
  await connectMongoose();
  await ensureBslOrderIndexes();
  const vendors = await getVendors('basalaam');
  const results = await mapConcurrent(vendors, VENDOR_CONCURRENCY, (vendorId) =>
    bslSyncOrders(vendorId),
  );
  return summarizeVendorSyncResults('basalaam_orders', vendors, results, 'all');
}

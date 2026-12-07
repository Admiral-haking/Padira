import BulkVariantOperationModel from '@/models/catalog/BulkVariantOperation';
import BulkVariantPreset from '@/models/catalog/BulkVariantPreset';
import DgkVariantModel from '@/business/model-access/digikala/variants';
import BslVariantModel from '@/business/model-access/basalaam/variants';
import SnapVariantModel from '@/business/model-access/snapp/variants';
import {
  createDgkSmartDiscount,
  deleteDgkSmartDiscount,
  updateDgkPriceById,
} from '@/services/digikala/price-update';
import { bslVariantDiscountUpdate, bslVariantPriceUpdate } from '@/services/basalaam/updateVarinat';
import { snpSyncPrice, snpSyncSpecialPrice } from '@/services/snapp/sync-stock';
export async function saveBulkOperation(input: {
  operationId: string;
  snapshots: { variantId: string; variant: unknown; marketplaceSnapshots?: unknown[] }[];
  createdBy?: string;
}) {
  return BulkVariantOperationModel.create(input);
}
export async function findBulkOperation(operationId: string) {
  return BulkVariantOperationModel.findOne({ operationId }).lean();
}
function vendorIsSelected(
  vendorTargets: Record<string, string[]> | undefined,
  service: string,
  vendorId: unknown,
) {
  const selected = vendorTargets?.[service];
  return selected === undefined || selected.includes(String(vendorId));
}
export async function markBulkOperationRolledBack(operationId: string) {
  return BulkVariantOperationModel.updateOne(
    { operationId },
    { $set: { rolledBackAt: new Date() } },
  );
}
export async function captureBulkMarketplaceSnapshot(
  variantId: string,
  barcode: string | undefined,
  targets: string[],
  vendorTargets?: Record<string, string[]>,
) {
  const or: Record<string, unknown>[] = [{ variantId }];
  if (barcode?.trim()) or.push({ barcode: barcode.trim() });
  const result: any[] = [];
  if (targets.includes('dgk')) {
    const rows = await DgkVariantModel.find(
      { $or: or },
      { vendorId: 1, dgkVariantId: 1, barcode: 1, price: 1, promotionPrice: 1 },
    ).lean();
    for (const row of rows)
      if (vendorIsSelected(vendorTargets, 'dgk', row.vendorId))
        result.push({
          service: 'dgk',
          vendorId: row.vendorId,
          externalId: row.dgkVariantId,
          barcode: row.barcode,
          price: row.price,
          promotionPrice: row.promotionPrice,
        });
  }
  if (targets.includes('bsl')) {
    const rows = await BslVariantModel.find(
      { $or: or },
      { vendorId: 1, barcode: 1, price: 1, specialPrice: 1 },
    ).lean();
    for (const row of rows)
      if (vendorIsSelected(vendorTargets, 'bsl', row.vendorId))
        result.push({
          service: 'bsl',
          vendorId: row.vendorId,
          barcode: row.barcode,
          price: row.price,
          specialPrice: row.specialPrice,
        });
  }
  if (targets.includes('snp')) {
    const rows = await SnapVariantModel.find(
      { $or: or },
      { vendorId: 1, barcode: 1, price: 1, specialPrice: 1 },
    ).lean();
    for (const row of rows)
      if (vendorIsSelected(vendorTargets, 'snp', row.vendorId))
        result.push({
          service: 'snp',
          vendorId: row.vendorId,
          barcode: row.barcode,
          price: row.price,
          specialPrice: row.specialPrice,
        });
  }
  return result;
}
export async function restoreBulkMarketplaceSnapshots(rows: any[]) {
  const results: { account: string; ok: boolean; error?: string }[] = [];
  for (const row of rows) {
    try {
      if (row.service === 'dgk') {
        await updateDgkPriceById(String(row.vendorId), Number(row.externalId), Number(row.price));
        if (Number(row.promotionPrice) > 0)
          await createDgkSmartDiscount({
            vendorId: String(row.vendorId),
            variantId: Number(row.externalId),
            promotionPrice: Number(row.promotionPrice),
          });
        else await deleteDgkSmartDiscount(String(row.vendorId), Number(row.externalId));
      } else if (row.service === 'bsl') {
        await bslVariantPriceUpdate(String(row.vendorId), String(row.barcode), Number(row.price));
        await bslVariantDiscountUpdate(
          String(row.vendorId),
          String(row.barcode),
          Number(row.specialPrice ?? 0),
        );
      } else if (row.service === 'snp') {
        await snpSyncPrice(String(row.vendorId), [
          { sku: String(row.barcode), price: Number(row.price) },
        ]);
        await snpSyncSpecialPrice(String(row.vendorId), [
          { sku: String(row.barcode), special_price: Number(row.specialPrice ?? 0) },
        ]);
      }
      results.push({ account: `${row.service}:${row.vendorId}`, ok: true });
    } catch (error) {
      results.push({
        account: `${row.service}:${row.vendorId}`,
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
  return results;
}
export async function listBulkPresets(createdBy: string) {
  return BulkVariantPreset.find({ createdBy }).sort({ updatedAt: -1 }).lean();
}
export async function saveBulkPreset(name: string, createdBy: string, payload: unknown) {
  return BulkVariantPreset.findOneAndUpdate(
    { name, createdBy },
    { $set: { payload } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  ).lean();
}
export async function deleteBulkPreset(name: string, createdBy: string) {
  return BulkVariantPreset.deleteOne({ name, createdBy });
}

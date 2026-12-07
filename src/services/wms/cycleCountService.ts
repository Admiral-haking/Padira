import mongoose from 'mongoose';
import { connectMongoose } from '@/lib/mongoose';
import {
  hasSupportedInventoryPrecision,
  normalizeInventoryQuantity,
  roundInventoryQuantity,
} from '@/lib/inventory-state';
import WmsInventoryBalanceModel, {
  ensureWmsInventoryBalanceIndexes,
} from '@/models/wms/WmsInventoryBalance';
import { ensureWmsMovementIndexes } from '@/models/wms/WmsMovement';
import { applyMovement } from '@/services/wms/inventoryEngine';

export type CycleCountEntry = {
  barcode?: string;
  variantId?: string;
  binCode: string;
  countedQuantity: number;
  lotNo?: string;
  serialNo?: string;
  ownerCode?: string;
};

/**
 * Apply a cycle-count: for each counted line, compare against the current bin
 * balance and post an adjustment movement for the difference. Returns the per-line
 * discrepancies (positive = found more than system, negative = shrinkage).
 */
export async function applyCycleCount(
  entries: CycleCountEntry[],
  options: { warehouseCode?: string; actorId?: string } = {},
) {
  await connectMongoose();
  await Promise.all([ensureWmsInventoryBalanceIndexes(), ensureWmsMovementIndexes()]);
  const warehouseCode = options.warehouseCode?.trim() || 'MAIN';
  const results = [];

  for (const entry of entries) {
    const binCode = entry.binCode.trim();
    if (!binCode || (!entry.barcode && !entry.variantId)) continue;
    if (!hasSupportedInventoryPrecision(entry.countedQuantity) || entry.countedQuantity < 0) {
      throw new Error('مقدار شمارش باید مثبت و حداکثر دارای سه رقم اعشار باشد.');
    }
    const counted = normalizeInventoryQuantity(entry.countedQuantity);

    const match: Record<string, unknown> = {
      warehouseCode,
      binCode,
      status: 'available',
      lotNo: entry.lotNo?.trim() || null,
      serialNo: entry.serialNo?.trim() || null,
      ownerCode: entry.ownerCode?.trim() || 'OWN',
    };
    if (entry.variantId) match.variantId = entry.variantId;
    const session = await mongoose.startSession();
    try {
      let lineResult:
        | {
            binCode: string;
            barcode?: string;
            systemQuantity: number;
            countedQuantity: number;
            diff: number;
          }
        | undefined;
      await session.withTransaction(async () => {
        // This read intentionally lives inside the retried transaction. A receipt
        // that races the adjustment also writes Product and the balance, forcing
        // a write conflict; retry then recomputes the absolute target delta.
        const balanceQuery = entry.variantId
          ? WmsInventoryBalanceModel.findOne(match)
          : WmsInventoryBalanceModel.findOne({ ...match, barcode: entry.barcode?.trim() });
        const balance = await balanceQuery.session(session).lean().exec();
        const systemQuantity = normalizeInventoryQuantity(balance?.quantity);
        const diff = roundInventoryQuantity(counted - systemQuantity);
        if (diff !== 0) {
          await applyMovement({
            type: 'adjustment',
            quantityDelta: diff,
            barcode: entry.barcode,
            variantId:
              entry.variantId ?? (balance?.variantId ? String(balance.variantId) : undefined),
            warehouseCode,
            binCode,
            lotNo: entry.lotNo,
            serialNo: entry.serialNo,
            ownerCode: entry.ownerCode,
            note: `cycle-count: شمارش ${counted} در برابر سیستم ${systemQuantity}`,
            actorId: options.actorId,
            source: 'admin-panel',
            session,
          });
        }
        lineResult = {
          binCode,
          barcode: entry.barcode,
          systemQuantity,
          countedQuantity: counted,
          diff,
        };
      });
      if (!lineResult) throw new Error('تراکنش شمارش موجودی بدون نتیجه پایان یافت.');
      results.push(lineResult);
    } finally {
      await session.endSession();
    }
  }

  const adjusted = results.filter((r) => r.diff !== 0).length;
  return { results, counted: results.length, adjusted, generatedAt: new Date().toISOString() };
}

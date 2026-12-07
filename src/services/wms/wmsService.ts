import mongoose, { type PipelineStage } from 'mongoose';
import ProductModel from '@/models/catalog/Product';
import { connectMongoose } from '@/lib/mongoose';
import { hasSupportedInventoryPrecision, roundInventoryQuantity } from '@/lib/inventory-state';
import { ensureWmsInventoryBalanceIndexes } from '@/models/wms/WmsInventoryBalance';
import { ensureWmsMovementIndexes } from '@/models/wms/WmsMovement';
import { applyMovement, type MovementSource } from '@/services/wms/inventoryEngine';

export type ReceiveStockInput = {
  barcode: string;
  quantity: number;
  warehouseCode?: string;
  binCode: string;
  batchNo?: string;
  lotNo?: string;
  serialNo?: string;
  ownerCode?: string;
  expiresAt?: string | Date;
  note?: string;
  idempotencyKey: string;
  actorId?: string;
  source?: MovementSource;
};

export type ShipStockInput = ReceiveStockInput;

export type AdjustStockInput = Omit<ReceiveStockInput, 'quantity'> & {
  /** Signed delta: positive adds, negative removes. */
  quantityDelta: number;
};

export type LiveInventoryFilters = {
  q?: string;
  limit?: number;
  page?: number;
  lowStockOnly?: boolean;
};

/** Escape user input before embedding it in a Mongo regex search. */
function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** WMS also tracks weighted/volume goods, so valid decimal quantities are preserved. */
function normalizeQuantity(value: number) {
  const quantity = roundInventoryQuantity(value);
  if (!Number.isFinite(value) || !hasSupportedInventoryPrecision(value) || quantity <= 0) {
    throw new Error('تعداد باید مثبت و حداکثر دارای سه رقم اعشار باشد.');
  }
  return quantity;
}

function requiredMovementKey(value: string): string {
  const key = value?.trim();
  if (!key) throw new Error('کلید تکرار برای عملیات تغییر موجودی الزامی است.');
  return key;
}

/** Public service entry point for inbound stock movements (receiving, adjustments from procurement, etc.). */
export async function receiveStock(input: ReceiveStockInput) {
  if (!input.barcode?.trim()) throw new Error('بارکد الزامی است.');
  const binCode = input.binCode?.trim();
  if (!binCode) throw new Error('کد مکان انبار الزامی است.');
  const idempotencyKey = requiredMovementKey(input.idempotencyKey);
  return applyMovement({
    type: 'receipt',
    quantityDelta: normalizeQuantity(input.quantity),
    barcode: input.barcode.trim(),
    warehouseCode: input.warehouseCode,
    binCode,
    batchNo: input.batchNo,
    lotNo: input.lotNo,
    serialNo: input.serialNo,
    ownerCode: input.ownerCode,
    expiresAt: input.expiresAt,
    note: input.note,
    idempotencyKey,
    actorId: input.actorId,
    source: input.source ?? 'admin-panel',
  });
}

/** Public service entry point for outbound stock movements that reduce available inventory. */
export async function shipStock(input: ShipStockInput) {
  if (!input.barcode?.trim()) throw new Error('بارکد الزامی است.');
  const binCode = input.binCode?.trim();
  if (!binCode) throw new Error('کد مکان انبار الزامی است.');
  const idempotencyKey = requiredMovementKey(input.idempotencyKey);
  return applyMovement({
    type: 'shipment',
    quantityDelta: -normalizeQuantity(input.quantity),
    barcode: input.barcode.trim(),
    warehouseCode: input.warehouseCode,
    binCode,
    lotNo: input.lotNo,
    serialNo: input.serialNo,
    ownerCode: input.ownerCode,
    note: input.note,
    idempotencyKey,
    actorId: input.actorId,
    source: input.source ?? 'admin-panel',
  });
}

/** Raw signed correction path used when an operator needs to fix inventory drift directly. */
export async function adjustStock(input: AdjustStockInput) {
  if (!input.barcode?.trim()) throw new Error('بارکد الزامی است.');
  const binCode = input.binCode?.trim();
  if (!binCode) throw new Error('کد مکان انبار الزامی است.');
  const idempotencyKey = requiredMovementKey(input.idempotencyKey);
  return applyMovement({
    type: 'adjustment',
    quantityDelta: input.quantityDelta,
    barcode: input.barcode.trim(),
    warehouseCode: input.warehouseCode,
    binCode,
    lotNo: input.lotNo,
    serialNo: input.serialNo,
    ownerCode: input.ownerCode,
    note: input.note,
    idempotencyKey,
    actorId: input.actorId,
    source: input.source ?? 'admin-panel',
  });
}

/**
 * Move quantity between two bins of the same variant within a warehouse. Implemented
 * as an outbound adjustment from the source bin and an inbound adjustment to the
 * destination bin; the sellable variant quantity is untouched (skipVariantSync).
 */
export async function transferStock(input: {
  barcode: string;
  quantity: number;
  fromBinCode: string;
  toBinCode: string;
  warehouseCode?: string;
  lotNo?: string;
  serialNo?: string;
  ownerCode?: string;
  note?: string;
  idempotencyKey: string;
  actorId?: string;
  source?: MovementSource;
}) {
  const quantity = normalizeQuantity(input.quantity);
  const barcode = input.barcode.trim();
  if (!barcode) throw new Error('بارکد الزامی است.');
  if (!input.fromBinCode?.trim() || !input.toBinCode?.trim()) {
    throw new Error('مکان مبدا و مقصد الزامی است.');
  }
  if (input.fromBinCode.trim() === input.toBinCode.trim()) {
    throw new Error('مکان مبدا و مقصد انتقال باید متفاوت باشند.');
  }
  await connectMongoose();
  await Promise.all([ensureWmsInventoryBalanceIndexes(), ensureWmsMovementIndexes()]);
  const transferKey = requiredMovementKey(input.idempotencyKey);
  const common = {
    barcode,
    warehouseCode: input.warehouseCode,
    lotNo: input.lotNo,
    serialNo: input.serialNo,
    ownerCode: input.ownerCode,
    actorId: input.actorId,
    source: input.source ?? 'admin-panel',
    skipVariantSync: true,
    context: 'transfer' as const,
    note: input.note,
  } as const;
  const session = await mongoose.startSession();
  try {
    let result:
      | {
          from: Awaited<ReturnType<typeof applyMovement>>;
          to: Awaited<ReturnType<typeof applyMovement>>;
        }
      | undefined;
    await session.withTransaction(async () => {
      const from = await applyMovement({
        ...common,
        type: 'adjustment',
        quantityDelta: -quantity,
        binCode: input.fromBinCode.trim(),
        idempotencyKey: `${transferKey}:out`,
        session,
      });
      const to = await applyMovement({
        ...common,
        type: 'adjustment',
        quantityDelta: quantity,
        binCode: input.toBinCode.trim(),
        idempotencyKey: `${transferKey}:in`,
        session,
      });
      result = { from, to };
    });
    if (!result) throw new Error('تراکنش انتقال موجودی بدون نتیجه پایان یافت.');
    return result;
  } finally {
    await session.endSession();
  }
}

export async function getLiveInventory(filters: LiveInventoryFilters = {}) {
  await connectMongoose();

  const limit = Math.min(Math.max(filters.limit ?? 40, 1), 100);
  const page = Math.max(Math.floor(filters.page ?? 1), 1);
  const skip = (page - 1) * limit;
  const search = filters.q?.trim();
  const pipeline: PipelineStage[] = [
    { $match: { 'variants.0': { $exists: true }, status: { $ne: 'archived' } } },
    { $unwind: '$variants' },
    {
      $addFields: {
        quantity: { $ifNull: ['$variants.inventory.quantity', 0] },
        lowStockThreshold: { $ifNull: ['$variants.inventory.lowStockThreshold', 0] },
        barcode: { $ifNull: ['$variants.barcode', ''] },
        sku: { $ifNull: ['$variants.sku', ''] },
      },
    },
  ];

  if (search) {
    const safeSearch = escapeRegex(search);
    // Search is applied after `$unwind` so sku/barcode filters match a concrete variant row.
    pipeline.push({
      $match: {
        $or: [
          { title: { $regex: safeSearch, $options: 'i' } },
          { slug: { $regex: safeSearch, $options: 'i' } },
          { sku: { $regex: safeSearch, $options: 'i' } },
          { barcode: { $regex: safeSearch, $options: 'i' } },
        ],
      },
    });
  }

  if (filters.lowStockOnly) {
    pipeline.push({
      $match: {
        $expr: {
          $and: [{ $gt: ['$lowStockThreshold', 0] }, { $lte: ['$quantity', '$lowStockThreshold'] }],
        },
      },
    });
  }

  // Compute lowStock once, then split into a paginated `items` branch and a global
  // `totals`/`total` branch via $facet. The expensive per-variant movements $lookup
  // only runs inside the items branch AFTER skip+limit (avoids the N+1 blow-up), and
  // totals are computed over the whole filtered set rather than just the page.
  pipeline.push(
    {
      $addFields: {
        lowStock: {
          $and: [{ $gt: ['$lowStockThreshold', 0] }, { $lte: ['$quantity', '$lowStockThreshold'] }],
        },
      },
    },
    {
      $facet: {
        items: [
          { $sort: { lowStock: -1, quantity: 1, title: 1 } },
          { $skip: skip },
          { $limit: limit },
          {
            $lookup: {
              from: 'wmsmovements',
              let: { variantId: '$variants._id' },
              pipeline: [
                // Only the latest movement is needed for the grid, so keep the lookup shallow.
                { $match: { $expr: { $eq: ['$variantId', '$$variantId'] } } },
                { $sort: { createdAt: -1 } },
                { $limit: 1 },
                { $project: { type: 1, quantityDelta: 1, warehouseCode: 1, createdAt: 1 } },
              ],
              as: 'lastMovement',
            },
          },
          {
            $project: {
              _id: 0,
              productId: { $toString: '$_id' },
              variantId: { $toString: '$variants._id' },
              title: '$title',
              slug: '$slug',
              sku: 1,
              barcode: 1,
              quantity: 1,
              trackingUnit: '$variants.inventory.trackingUnit',
              lowStockThreshold: 1,
              lowStock: 1,
              lastMovement: { $first: '$lastMovement' },
            },
          },
        ],
        totals: [
          {
            $group: {
              _id: null,
              totalSkus: { $sum: 1 },
              totalUnits: { $sum: '$quantity' },
              lowStock: { $sum: { $cond: ['$lowStock', 1, 0] } },
            },
          },
        ],
      },
    },
  );

  const [result] = await ProductModel.aggregate(pipeline).exec();
  const totals = result?.totals?.[0] ?? { totalSkus: 0, totalUnits: 0, lowStock: 0 };
  delete totals._id;

  return {
    items: result?.items ?? [],
    totals: {
      totalSkus: totals.totalSkus,
      totalUnits: totals.totalUnits,
      lowStock: totals.lowStock,
    },
    total: totals.totalSkus,
    page,
    limit,
    generatedAt: new Date().toISOString(),
  };
}

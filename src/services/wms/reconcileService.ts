import { connectMongoose } from '@/lib/mongoose';
import {
  computeSellableQuantity,
  computeExpectedInventoryMongoExpression,
  getInventoryBaseQuantity,
  getInventoryReservations,
  inventoryQuantitiesEqual,
  normalizeInventoryQuantity,
  roundInventoryQuantity,
} from '@/lib/inventory-state';
import ProductModel from '@/models/catalog/Product';
import WmsInventoryBalanceModel from '@/models/wms/WmsInventoryBalance';
import { planReservationFromBalances } from '@/services/wms/reservation-allocation';

/**
 * FEFO/FIFO bin selection for a variant: returns available balances ordered by
 * earliest expiry first (FEFO), then oldest receipt (FIFO via updatedAt). Useful
 * for picking and allocation so near-expiry stock leaves first.
 */
export async function fefoPickPlan(params: {
  variantId: string;
  quantity: number;
  warehouseCode?: string;
}) {
  await connectMongoose();
  const warehouseCode = params.warehouseCode?.trim() || 'MAIN';
  const balances = await WmsInventoryBalanceModel.find({
    warehouseCode,
    variantId: params.variantId,
    status: 'available',
    quantity: { $gt: 0 },
  })
    .sort({ expiresAt: 1, updatedAt: 1 })
    .lean()
    .exec();

  return { ...planReservationFromBalances(balances, params.quantity), warehouseCode };
}

/** Balances expiring within `days` (default 30) that still hold stock. */
export async function expiringBalances(days = 30, warehouseCode?: string) {
  await connectMongoose();
  const horizon = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  const match: Record<string, unknown> = {
    expiresAt: { $ne: null, $lte: horizon },
    quantity: { $gt: 0 },
  };
  if (warehouseCode) match.warehouseCode = warehouseCode;
  return WmsInventoryBalanceModel.aggregate([
    { $match: match },
    { $sort: { expiresAt: 1 } },
    { $limit: 200 },
    { $lookup: { from: 'products', localField: 'productId', foreignField: '_id', as: 'product' } },
    { $unwind: { path: '$product', preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: { $toString: '$_id' },
        title: '$product.title',
        sku: 1,
        barcode: 1,
        binCode: 1,
        warehouseCode: 1,
        lotNo: 1,
        quantity: 1,
        expiresAt: 1,
        daysLeft: {
          $ceil: { $divide: [{ $subtract: ['$expiresAt', '$$NOW'] }, 1000 * 60 * 60 * 24] },
        },
      },
    },
  ]).exec();
}

export type WmsReconciliationState = ReturnType<typeof evaluateWmsInventoryState>;

/**
 * Compare like with like:
 * - available-bin physical quantity (before reservations) vs product baseQuantity
 * - free bin quantity minus external reservations vs product available quantity
 */
export function evaluateWmsInventoryState(
  bins: { onHandQuantity: unknown; reservedQuantity: unknown; freeBinQuantity?: unknown },
  inventory: any,
) {
  const onHandQuantity = normalizeInventoryQuantity(bins.onHandQuantity);
  const binReservedQuantity = normalizeInventoryQuantity(bins.reservedQuantity);
  const freeBinQuantity = normalizeInventoryQuantity(
    bins.freeBinQuantity ?? onHandQuantity - binReservedQuantity,
  );
  const baseQuantity = getInventoryBaseQuantity(inventory);
  const reservations = getInventoryReservations(inventory);
  const siteReservedQuantity = reservations.site ?? 0;
  const marketplaceReservedQuantity = roundInventoryQuantity(
    (reservations.digikala ?? 0) + (reservations.snapp ?? 0) + (reservations.basalaam ?? 0),
  );
  const availableQuantity = normalizeInventoryQuantity(inventory?.quantity);
  const expectedAvailableQuantity = computeSellableQuantity({ baseQuantity, reservations });
  const expectedFreeBinQuantity = computeSellableQuantity({
    baseQuantity,
    reservations: { site: siteReservedQuantity },
  });
  const availableFromBins = normalizeInventoryQuantity(
    freeBinQuantity - marketplaceReservedQuantity,
  );

  const issues = {
    baseQuantityMismatch: !inventoryQuantitiesEqual(baseQuantity, onHandQuantity),
    siteReservationMismatch: !inventoryQuantitiesEqual(siteReservedQuantity, binReservedQuantity),
    freeBinQuantityMismatch: !inventoryQuantitiesEqual(freeBinQuantity, expectedFreeBinQuantity),
    derivedAvailableMismatch: !inventoryQuantitiesEqual(
      availableQuantity,
      expectedAvailableQuantity,
    ),
    availableVsBinsMismatch: !inventoryQuantitiesEqual(availableQuantity, availableFromBins),
  };

  return {
    onHandQuantity,
    binReservedQuantity,
    freeBinQuantity,
    baseQuantity,
    siteReservedQuantity,
    marketplaceReservedQuantity,
    availableQuantity,
    expectedAvailableQuantity,
    expectedFreeBinQuantity,
    availableFromBins,
    issues,
  };
}

/** Reconcile WMS-managed variants without treating healthy reservations as physical drift. */
export async function reconcileVariants(options: { warehouseCode?: string; fix?: boolean } = {}) {
  await connectMongoose();
  const warehouseCode = options.warehouseCode?.trim() || undefined;

  const binTotals = await WmsInventoryBalanceModel.aggregate([
    { $match: { status: 'available' } },
    {
      $group: {
        _id: '$variantId',
        warehouses: { $addToSet: '$warehouseCode' },
        onHandQuantity: { $sum: '$quantity' },
        reservedQuantity: { $sum: { $ifNull: ['$reservedQuantity', 0] } },
        freeBinQuantity: {
          $sum: computeExpectedInventoryMongoExpression('$quantity', '$reservedQuantity'),
        },
      },
    },
    // Product inventory is global across warehouses. A warehouse filter limits
    // which managed variants are reported, but totals must remain global or a
    // scoped repair could erase stock held in another warehouse.
    ...(warehouseCode ? [{ $match: { warehouses: warehouseCode } }] : []),
  ]).exec();

  const byVariant = new Map<string, (typeof binTotals)[number]>();
  binTotals.forEach((row) => byVariant.set(String(row._id), row));

  const discrepancies: Array<{
    productId: string;
    variantId: string;
    title: string;
    sku?: string;
    variantQuantity: number;
    binQuantity: number;
    diff: number;
    state: WmsReconciliationState;
  }> = [];
  const availabilityDiscrepancies: Array<{
    productId: string;
    variantId: string;
    title: string;
    sku?: string;
    state: WmsReconciliationState;
  }> = [];

  // Only check variants that have at least one bin balance — these are the ones
  // managed by the WMS. Variants never put into a bin are out of scope.
  for (const [variantId, totals] of byVariant) {
    const product = await ProductModel.findOne(
      { 'variants._id': variantId },
      { title: 1, 'variants.$': 1 },
    )
      .lean()
      .exec();
    const variant = (product as any)?.variants?.[0];
    if (!variant) continue;
    const state = evaluateWmsInventoryState(totals, variant.inventory);
    const identity = {
      productId: String((product as any)._id),
      variantId,
      title: (product as any).title,
      sku: variant.sku,
    };
    if (state.issues.baseQuantityMismatch) {
      discrepancies.push({
        ...identity,
        // Legacy fields are retained for API consumers, but variantQuantity now
        // correctly means the reservation-independent base quantity.
        variantQuantity: state.baseQuantity,
        binQuantity: state.onHandQuantity,
        diff: roundInventoryQuantity(state.onHandQuantity - state.baseQuantity),
        state,
      });
    }
    if (
      state.issues.siteReservationMismatch ||
      state.issues.freeBinQuantityMismatch ||
      state.issues.derivedAvailableMismatch ||
      state.issues.availableVsBinsMismatch
    ) {
      availabilityDiscrepancies.push({ ...identity, state });
    }
  }

  return {
    checked: byVariant.size,
    discrepancies,
    availabilityDiscrepancies,
    // Until order deductions are bridged to persisted WMS allocations, either
    // direction can represent legitimate in-flight order state. Reconciliation
    // is therefore deliberately diagnostic-only and never overwrites Product.
    fixed: false,
    repairBlocked: options.fix === true,
    repairBlockedReason: options.fix ? ('order_bridge_required' as const) : undefined,
    generatedAt: new Date().toISOString(),
  };
}

import { connectMongoose } from '@/lib/mongoose';
import ProductModel from '@/models/catalog/Product';
import WmsInventoryBalanceModel from '@/models/wms/WmsInventoryBalance';
import WmsLocationModel from '@/models/wms/WmsLocation';
import WmsMovementModel from '@/models/wms/WmsMovement';
import WmsReservationModel from '@/models/wms/WmsReservation';
import { expiringBalances, fefoPickPlan } from '@/services/wms/reconcileService';

/** A hold older than this has almost certainly outlived its order. */
export const WMS_STALE_HOLD_AGE_MS = 3 * 24 * 60 * 60 * 1000;

/**
 * Units an order reserved and never came back for. Each one is stock the
 * warehouse is physically holding but nobody can sell, so a hold that outlives
 * its order has to be visible rather than quietly parked.
 */
export async function getStaleHolds(warehouseCode?: string) {
  const threshold = new Date(Date.now() - WMS_STALE_HOLD_AGE_MS);
  return WmsReservationModel.aggregate([
    {
      $match: {
        status: 'active',
        createdAt: { $lte: threshold },
        ...(warehouseCode ? { warehouseCode } : {}),
      },
    },
    { $sort: { createdAt: 1 } },
    { $limit: 100 },
    {
      $lookup: {
        from: 'products',
        localField: 'variantId',
        foreignField: 'variants._id',
        as: 'product',
      },
    },
    { $unwind: { path: '$product', preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: { $toString: '$_id' },
        variantId: { $toString: '$variantId' },
        title: '$product.title',
        warehouseCode: 1,
        quantity: 1,
        note: 1,
        binCodes: '$allocations.binCode',
        heldSince: '$createdAt',
        heldDays: {
          $floor: {
            $divide: [{ $subtract: ['$$NOW', '$createdAt'] }, 1000 * 60 * 60 * 24],
          },
        },
      },
    },
  ]).exec();
}

/**
 * Aggregate operational alerts: low stock, near-expiry, over-capacity bins, and
 * order holds that were never settled.
 */
export async function getAlerts(warehouseCode?: string) {
  await connectMongoose();

  const lowStock = await ProductModel.aggregate([
    { $match: { 'variants.0': { $exists: true }, status: { $ne: 'archived' } } },
    { $unwind: '$variants' },
    {
      $addFields: {
        quantity: { $ifNull: ['$variants.inventory.quantity', 0] },
        lowStockThreshold: { $ifNull: ['$variants.inventory.lowStockThreshold', 0] },
      },
    },
    {
      $match: {
        $expr: {
          $and: [{ $gt: ['$lowStockThreshold', 0] }, { $lte: ['$quantity', '$lowStockThreshold'] }],
        },
      },
    },
    { $limit: 100 },
    {
      $project: {
        _id: 0,
        title: 1,
        sku: '$variants.sku',
        barcode: '$variants.barcode',
        quantity: 1,
        lowStockThreshold: 1,
      },
    },
  ]).exec();

  const expiring = await expiringBalances(30, warehouseCode);

  // Over-capacity: bins whose total quantity exceeds the location maxUnits.
  const locations = await WmsLocationModel.find(
    warehouseCode ? { warehouseCode, active: true } : { active: true },
    { binCode: 1, warehouseCode: 1, 'capacity.maxUnits': 1 },
  )
    .lean()
    .exec();
  const capMap = new Map(
    locations.filter((l) => l.capacity?.maxUnits).map((l) => [l.binCode, l.capacity!.maxUnits!]),
  );
  const binTotals = await WmsInventoryBalanceModel.aggregate([
    ...(warehouseCode ? [{ $match: { warehouseCode } }] : []),
    { $group: { _id: '$binCode', quantity: { $sum: '$quantity' } } },
  ]).exec();
  const overCapacity = binTotals
    .filter((b) => capMap.has(b._id) && b.quantity > (capMap.get(b._id) as number))
    .map((b) => ({ binCode: b._id, quantity: b.quantity, capacity: capMap.get(b._id) }));

  const staleHolds = await getStaleHolds(warehouseCode);

  return {
    lowStock,
    expiring,
    overCapacity,
    staleHolds,
    counts: {
      lowStock: lowStock.length,
      expiring: expiring.length,
      overCapacity: overCapacity.length,
      staleHolds: staleHolds.length,
    },
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Slotting + replenishment suggestions:
 * - replenishment: FAST-zone bins running low while the same variant has stock in
 *   RESERVE/BULK zones → suggest a move.
 * - slotting: fast movers (most outbound movements in the window) that are not in a
 *   FAST zone → suggest relocating closer to dispatch.
 */
export async function getSuggestions(warehouseCode = 'MAIN', windowDays = 30) {
  await connectMongoose();
  const since = new Date(Date.now() - windowDays * 24 * 60 * 60 * 1000);

  const velocity = await WmsMovementModel.aggregate([
    { $match: { warehouseCode, type: 'shipment', createdAt: { $gte: since } } },
    {
      $group: {
        _id: '$variantId',
        shipped: { $sum: { $abs: '$quantityDelta' } },
        picks: { $sum: 1 },
      },
    },
    { $sort: { shipped: -1 } },
    { $limit: 20 },
  ]).exec();

  const fastBins = await WmsLocationModel.find({ warehouseCode, zoneCode: 'FAST', active: true })
    .distinct('binCode')
    .exec();
  const fastSet = new Set(fastBins);

  const slotting: Array<{ variantId: string; shipped: number; reason: string }> = [];
  for (const v of velocity) {
    const balances = await WmsInventoryBalanceModel.find({
      warehouseCode,
      variantId: v._id,
      quantity: { $gt: 0 },
    })
      .lean()
      .exec();
    const inFast = balances.some((b) => fastSet.has(b.binCode));
    if (!inFast && balances.length) {
      slotting.push({
        variantId: String(v._id),
        shipped: v.shipped,
        reason: 'پرگردش ولی خارج از زون FAST',
      });
    }
  }

  return {
    slotting,
    fastMovers: velocity.map((v) => ({
      variantId: String(v._id),
      shipped: v.shipped,
      picks: v.picks,
    })),
    generatedAt: new Date().toISOString(),
  };
}

/** Build a FEFO pick list for the given lines, ordered by bin position for an efficient walk. */
export async function buildPickList(
  lines: Array<{ barcode?: string; variantId?: string; quantity: number }>,
  warehouseCode = 'MAIN',
) {
  await connectMongoose();
  const tasks: Array<{
    variantId: string;
    barcode?: string;
    binCode: string;
    take: number;
    lotNo?: string;
    position?: { x: number; y: number; z: number };
  }> = [];

  for (const line of lines) {
    let variantId = line.variantId;
    const barcode = line.barcode;
    if (!variantId && barcode) {
      const product = await ProductModel.findOne(
        { 'variants.barcode': barcode },
        { 'variants.$': 1 },
      )
        .lean()
        .exec();
      const variant = (product as any)?.variants?.[0];
      if (variant) variantId = String(variant._id);
    }
    if (!variantId) continue;
    const { plan } = await fefoPickPlan({ variantId, quantity: line.quantity, warehouseCode });
    for (const p of plan) {
      tasks.push({ variantId, barcode, binCode: p.binCode, take: p.take, lotNo: p.lotNo });
    }
  }

  // Attach bin positions and order by aisle → x → z so pickers walk a sensible route.
  const binCodes = Array.from(new Set(tasks.map((t) => t.binCode)));
  const locations = await WmsLocationModel.find({ warehouseCode, binCode: { $in: binCodes } })
    .lean()
    .exec();
  const posMap = new Map(
    locations.map((l) => [l.binCode, { aisle: l.aisleCode, position: l.position }]),
  );
  tasks.forEach((t) => {
    t.position = posMap.get(t.binCode)?.position as { x: number; y: number; z: number } | undefined;
  });
  tasks.sort((a, b) => {
    const aa = posMap.get(a.binCode)?.aisle ?? '';
    const ba = posMap.get(b.binCode)?.aisle ?? '';
    if (aa !== ba) return aa.localeCompare(ba);
    return (a.position?.x ?? 0) - (b.position?.x ?? 0);
  });

  return { tasks, warehouseCode, generatedAt: new Date().toISOString() };
}

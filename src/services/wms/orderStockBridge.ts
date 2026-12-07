import mongoose, { Types, type ClientSession } from 'mongoose';
import {
  INVENTORY_QUANTITY_EPSILON,
  normalizeInventoryQuantity,
  roundInventoryQuantity,
} from '@/lib/inventory-state';
import ProductModel from '@/models/catalog/Product';
import WmsInventoryBalanceModel from '@/models/wms/WmsInventoryBalance';
import WmsMovementModel from '@/models/wms/WmsMovement';
import { planReservationFromBalances } from '@/services/wms/reservation-allocation';

/**
 * The bridge between the order ledger and the warehouse floor.
 *
 * Selling a unit used to move only `Product.variants[].inventory`, leaving the
 * bin it physically sits in untouched. Every order therefore pushed WMS out of
 * parity with the catalog, and `assertWmsProductParity` then refused every
 * reservation and outbound movement for that variant with
 * `wms_order_bridge_required` — the warehouse module locked itself out as soon
 * as anything sold.
 *
 * These helpers move the physical side to match. They never touch the sellable
 * quantity: the order ledger is its only writer, and these run inside that same
 * transaction so a sale and the bin it came out of commit together.
 */

export type WmsOrderStockChannel = 'site' | 'digikala' | 'snapp' | 'basalaam' | 'shopino';

export type WmsOrderStockAllocation = {
  binCode: string;
  warehouseCode: string;
  lotNo?: string;
  serialNo?: string;
  ownerCode?: string;
  quantity: number;
  movementId: string;
};

export type WmsOrderStockResult = {
  /** False when the variant sits in no bin at all — it is simply not WMS stock. */
  managed: boolean;
  requestedQuantity: number;
  appliedQuantity: number;
  shortfallQuantity: number;
  allocations: WmsOrderStockAllocation[];
};

const UNMANAGED: WmsOrderStockResult = {
  managed: false,
  requestedQuantity: 0,
  appliedQuantity: 0,
  shortfallQuantity: 0,
  allocations: [],
};

/** Stable identity for one order line's physical movements, used to reverse them. */
export function wmsOrderLineReference(input: {
  channel: WmsOrderStockChannel;
  orderKey: string;
  variantId: unknown;
}): string {
  return [input.channel, input.orderKey, String(input.variantId)].join('|');
}

function toObjectId(value: unknown): Types.ObjectId {
  if (value instanceof Types.ObjectId) return value;
  return new Types.ObjectId(String(value));
}

/** Sellable quantity is owned by the order ledger; movements only report it. */
async function readVariantIdentity(variantId: Types.ObjectId, session: ClientSession) {
  const product = await ProductModel.findOne({ 'variants._id': variantId }, { 'variants.$': 1 })
    .session(session)
    .lean()
    .exec();
  const variant = (product as any)?.variants?.[0];
  if (!variant) return undefined;
  return {
    productId: (product as any)._id as Types.ObjectId,
    sku: variant.sku as string | undefined,
    barcode: variant.barcode as string | undefined,
    quantity: normalizeInventoryQuantity(variant.inventory?.quantity),
  };
}

async function withSession<T>(
  session: ClientSession | undefined,
  run: (session: ClientSession) => Promise<T>,
): Promise<T> {
  if (session) return run(session);
  const owned = await mongoose.startSession();
  try {
    let result: T | undefined;
    await owned.withTransaction(async () => {
      result = await run(owned);
    });
    return result as T;
  } finally {
    await owned.endSession();
  }
}

/**
 * Take `quantity` units out of the variant's bins, earliest expiry first.
 *
 * Consumes only free units — stock another order already reserved is not
 * available to this one. A variant with no bins is not WMS-managed and is
 * skipped silently. When the bins hold less than the sale, whatever is there is
 * consumed and the remainder is reported as a shortfall rather than driving a
 * bin negative.
 */
export async function consumeWmsStockForOrder(input: {
  variantId: unknown;
  quantity: number;
  channel: WmsOrderStockChannel;
  orderKey: string;
  note?: string;
  idempotencyKeyPrefix?: string;
  session?: ClientSession;
}): Promise<WmsOrderStockResult> {
  const requestedQuantity = roundInventoryQuantity(input.quantity);
  if (!(requestedQuantity > 0)) return { ...UNMANAGED, managed: true };
  const variantId = toObjectId(input.variantId);

  return withSession(input.session, async (session) => {
    const balances = await WmsInventoryBalanceModel.find({
      variantId,
      status: 'available',
      quantity: { $gt: 0 },
    })
      .sort({ expiresAt: 1, updatedAt: 1 })
      .session(session)
      .lean()
      .exec();
    if (!balances.length) return UNMANAGED;

    const identity = await readVariantIdentity(variantId, session);
    if (!identity) return UNMANAGED;

    const { plan } = planReservationFromBalances(balances as any, requestedQuantity);
    const reference = wmsOrderLineReference({
      channel: input.channel,
      orderKey: input.orderKey,
      variantId,
    });
    const byId = new Map(balances.map((balance) => [String(balance._id), balance]));
    const allocations: WmsOrderStockAllocation[] = [];
    let appliedQuantity = 0;

    for (const allocation of plan) {
      const balance = byId.get(allocation.balanceId);
      if (!balance) continue;
      // Conditional write: a concurrent pick must not let two orders consume the
      // same free units.
      const updated = await WmsInventoryBalanceModel.findOneAndUpdate(
        {
          _id: balance._id,
          $expr: {
            $gte: [
              {
                $subtract: [{ $ifNull: ['$quantity', 0] }, { $ifNull: ['$reservedQuantity', 0] }],
              },
              allocation.take,
            ],
          },
        },
        [{ $set: { quantity: { $round: [{ $subtract: ['$quantity', allocation.take] }, 3] } } }],
        { new: true, session },
      )
        .lean()
        .exec();
      if (!updated) continue;

      const [movement] = await WmsMovementModel.create(
        [
          {
            type: 'shipment',
            productId: identity.productId,
            variantId,
            barcode: identity.barcode,
            sku: identity.sku,
            quantityDelta: -allocation.take,
            // This movement does not write the sellable ledger, so before and
            // after are equal — the same convention non-sellable movements use.
            quantityBefore: identity.quantity,
            quantityAfter: identity.quantity,
            warehouseCode: balance.warehouseCode,
            binCode: balance.binCode,
            balanceStatus: 'available',
            affectsVariantQuantity: false,
            context: 'order-fulfilment',
            lotNo: balance.lotNo ?? undefined,
            serialNo: balance.serialNo ?? undefined,
            ownerCode: balance.ownerCode ?? undefined,
            source: input.channel === 'site' ? 'admin-panel' : 'sync-gateway',
            note: input.note,
            ...(input.idempotencyKeyPrefix
              ? { idempotencyKey: `${input.idempotencyKeyPrefix}:${balance.binCode}` }
              : {}),
            metadata: {
              orderReference: reference,
              channel: input.channel,
              orderKey: input.orderKey,
              binQuantityBefore: roundInventoryQuantity(balance.quantity),
              binQuantityAfter: roundInventoryQuantity(updated.quantity),
            },
          },
        ],
        { session },
      );

      appliedQuantity = roundInventoryQuantity(appliedQuantity + allocation.take);
      allocations.push({
        binCode: balance.binCode,
        warehouseCode: balance.warehouseCode,
        lotNo: balance.lotNo ?? undefined,
        serialNo: balance.serialNo ?? undefined,
        ownerCode: balance.ownerCode ?? undefined,
        quantity: allocation.take,
        movementId: movement._id.toString(),
      });
    }

    return {
      managed: true,
      requestedQuantity,
      appliedQuantity,
      shortfallQuantity: normalizeInventoryQuantity(requestedQuantity - appliedQuantity),
      allocations,
    };
  });
}

/**
 * Put units back into the exact bins a cancelled order took them from, newest
 * consumption first, capped at what that order still holds. Returning to the
 * original bin keeps lot and expiry history intact; a blind restock into an
 * arbitrary bin would quietly launder a lot number.
 */
export async function returnWmsStockForOrder(input: {
  variantId: unknown;
  quantity: number;
  channel: WmsOrderStockChannel;
  orderKey: string;
  note?: string;
  idempotencyKeyPrefix?: string;
  session?: ClientSession;
}): Promise<WmsOrderStockResult> {
  const requestedQuantity = roundInventoryQuantity(input.quantity);
  if (!(requestedQuantity > 0)) return { ...UNMANAGED, managed: true };
  const variantId = toObjectId(input.variantId);
  const reference = wmsOrderLineReference({
    channel: input.channel,
    orderKey: input.orderKey,
    variantId,
  });

  return withSession(input.session, async (session) => {
    const history = await WmsMovementModel.find({
      context: 'order-fulfilment',
      variantId,
      'metadata.orderReference': reference,
    })
      .sort({ createdAt: -1 })
      .session(session)
      .lean()
      .exec();
    if (!history.length) return UNMANAGED;

    const identity = await readVariantIdentity(variantId, session);
    if (!identity) return UNMANAGED;

    // What this order still owes the floor: everything it consumed, less
    // anything already handed back.
    const outstanding = new Map<string, { movement: (typeof history)[number]; quantity: number }>();
    for (const movement of history) {
      const key = [
        movement.warehouseCode,
        movement.binCode,
        movement.lotNo ?? '',
        movement.serialNo ?? '',
        movement.ownerCode ?? '',
      ].join('|');
      const current = outstanding.get(key) ?? { movement, quantity: 0 };
      current.quantity = roundInventoryQuantity(current.quantity - movement.quantityDelta);
      outstanding.set(key, current);
    }

    const allocations: WmsOrderStockAllocation[] = [];
    let appliedQuantity = 0;
    let remaining = requestedQuantity;

    for (const { movement, quantity } of outstanding.values()) {
      if (remaining <= INVENTORY_QUANTITY_EPSILON) break;
      const give = roundInventoryQuantity(
        Math.min(normalizeInventoryQuantity(quantity), remaining),
      );
      if (give <= 0) continue;

      const balanceIdentity = {
        warehouseCode: movement.warehouseCode,
        binCode: movement.binCode,
        variantId,
        lotNo: movement.lotNo ?? null,
        serialNo: movement.serialNo ?? null,
        ownerCode: movement.ownerCode ?? 'OWN',
        status: 'available' as const,
      };
      // Upsert: the balance row is deleted when a bin empties, so a return has
      // to be able to recreate it.
      const updated = await WmsInventoryBalanceModel.findOneAndUpdate(
        balanceIdentity,
        [
          {
            $set: {
              ...balanceIdentity,
              quantity: { $round: [{ $add: [{ $ifNull: ['$quantity', 0] }, give] }, 3] },
              reservedQuantity: { $ifNull: ['$reservedQuantity', 0] },
              productId: identity.productId,
              sku: identity.sku,
              barcode: identity.barcode,
            },
          },
        ],
        { upsert: true, new: true, session, setDefaultsOnInsert: true },
      )
        .lean()
        .exec();

      const [created] = await WmsMovementModel.create(
        [
          {
            type: 'receipt',
            productId: identity.productId,
            variantId,
            barcode: identity.barcode,
            sku: identity.sku,
            quantityDelta: give,
            quantityBefore: identity.quantity,
            quantityAfter: identity.quantity,
            warehouseCode: movement.warehouseCode,
            binCode: movement.binCode,
            balanceStatus: 'available',
            affectsVariantQuantity: false,
            context: 'order-fulfilment',
            lotNo: movement.lotNo ?? undefined,
            serialNo: movement.serialNo ?? undefined,
            ownerCode: movement.ownerCode ?? undefined,
            source: input.channel === 'site' ? 'admin-panel' : 'sync-gateway',
            note: input.note,
            ...(input.idempotencyKeyPrefix
              ? { idempotencyKey: `${input.idempotencyKeyPrefix}:${movement.binCode}` }
              : {}),
            metadata: {
              orderReference: reference,
              channel: input.channel,
              orderKey: input.orderKey,
              binQuantityAfter: roundInventoryQuantity(updated?.quantity ?? give),
            },
          },
        ],
        { session },
      );

      appliedQuantity = roundInventoryQuantity(appliedQuantity + give);
      remaining = normalizeInventoryQuantity(remaining - give);
      allocations.push({
        binCode: movement.binCode,
        warehouseCode: movement.warehouseCode,
        lotNo: movement.lotNo ?? undefined,
        serialNo: movement.serialNo ?? undefined,
        ownerCode: movement.ownerCode ?? undefined,
        quantity: give,
        movementId: created._id.toString(),
      });
    }

    return {
      managed: true,
      requestedQuantity,
      appliedQuantity,
      shortfallQuantity: normalizeInventoryQuantity(requestedQuantity - appliedQuantity),
      allocations,
    };
  });
}

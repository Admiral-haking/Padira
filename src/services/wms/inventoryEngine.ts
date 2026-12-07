import mongoose, { Types, type ClientSession } from 'mongoose';
import ProductModel from '@/models/catalog/Product';
import { adjustVariantBaseQuantity } from '@/services/inventory/variant-inventory-state';
import {
  computeSellableQuantity,
  getInventoryBaseQuantity,
  getInventoryReservations,
  hasSupportedInventoryPrecision,
  INVENTORY_DECIMAL_PLACES,
  inventoryQuantitiesEqual,
  normalizeInventoryQuantity,
  roundInventoryQuantity,
} from '@/lib/inventory-state';
import { connectMongoose } from '@/lib/mongoose';
import WmsInventoryBalanceModel, {
  ensureWmsInventoryBalanceIndexes,
} from '@/models/wms/WmsInventoryBalance';
import WmsLocationModel from '@/models/wms/WmsLocation';
import WmsMovementModel, {
  ensureWmsMovementIndexes,
  type WmsMovementContext,
  type WmsMovementType,
} from '@/models/wms/WmsMovement';
import WmsReservationModel, { ensureWmsReservationIndexes } from '@/models/wms/WmsReservation';
import { enqueueIntegrationEvent } from '@/models/integrations/IntegrationEventOutbox';
import { currentSiteKey } from '@/services/settings/siteScope';

export type BalanceStatus =
  | 'available'
  | 'reserved'
  | 'blocked'
  | 'damaged'
  | 'qc-hold'
  | 'in-transit';

export type MovementSource = 'admin-panel' | 'mobile-scan' | 'sync-gateway' | 'iot' | 'api';

export type ApplyMovementInput = {
  type: WmsMovementType;
  /** Signed change applied to the bin balance and the sellable variant quantity. */
  quantityDelta: number;
  barcode?: string;
  productId?: string;
  variantId?: string;
  warehouseCode?: string;
  binCode?: string;
  status?: BalanceStatus;
  lotNo?: string;
  serialNo?: string;
  ownerCode?: string;
  batchNo?: string;
  expiresAt?: string | Date;
  note?: string;
  idempotencyKey?: string;
  actorId?: string;
  source?: MovementSource;
  context?: WmsMovementContext;
  rollbackOf?: string;
  /** Skip the sellable-variant sync (used when reconciling or moving non-sellable status). */
  skipVariantSync?: boolean;
  /** Join an existing WMS transaction (used when consuming a reservation). */
  session?: ClientSession;
};

export type ApplyMovementResult = {
  movementId: string;
  duplicate: boolean;
  productId: string;
  variantId: string;
  title?: string;
  sku?: string;
  barcode?: string;
  quantityBefore: number;
  quantityAfter: number;
  quantityDelta: number;
  warehouseCode: string;
  binCode?: string;
};

function objectId(value?: string) {
  return value && Types.ObjectId.isValid(value) ? new Types.ObjectId(value) : undefined;
}

type ResolvedVariant = {
  product: mongoose.HydratedDocument<any>;
  variant: any;
};

export function assertWmsTrackingQuantity(trackingUnit: unknown, quantity: number) {
  if (typeof trackingUnit !== 'string') {
    throw new Error('واحد شمارش موجودی واریانت مشخص نیست.');
  }
  if ((trackingUnit === 'unit' || trackingUnit === 'pair') && !Number.isInteger(quantity)) {
    throw new Error('برای واحد «عدد/جفت»، مقدار موجودی باید عدد صحیح باشد.');
  }
}

export async function assertVariantWmsTrackingQuantities(
  variantId: unknown,
  quantities: number[],
  session: ClientSession,
) {
  const variantObjectId =
    variantId instanceof Types.ObjectId ? variantId : new Types.ObjectId(String(variantId));
  const product = await ProductModel.findOne(
    { 'variants._id': variantObjectId },
    { 'variants.$': 1 },
  )
    .session(session)
    .lean()
    .exec();
  const trackingUnit = product?.variants?.[0]?.inventory?.trackingUnit;
  if (!trackingUnit) throw new Error(`variant_not_found:${String(variantObjectId)}`);
  quantities.forEach((quantity) => assertWmsTrackingQuantity(trackingUnit, quantity));
  return trackingUnit;
}

export async function coordinateWmsOnlyMovement(variantId: unknown, session: ClientSession) {
  const variantObjectId =
    variantId instanceof Types.ObjectId ? variantId : new Types.ObjectId(String(variantId));
  const result = await ProductModel.updateOne(
    { 'variants._id': variantObjectId },
    { $inc: { 'variants.$.inventory.wmsVersion': 1 } },
    { session },
  ).exec();
  if (result.matchedCount === 0) {
    throw new Error(`variant_not_found:${String(variantObjectId)}`);
  }
}

/**
 * Fail closed until the order ledger is bridged to WMS allocations. Reservations
 * and outbound movements may only start from a fully aligned Product/WMS state.
 */
export async function assertWmsProductParity(variantId: unknown, session: ClientSession) {
  const variantObjectId =
    variantId instanceof Types.ObjectId ? variantId : new Types.ObjectId(String(variantId));
  const [totals, product] = await Promise.all([
    WmsInventoryBalanceModel.aggregate([
      { $match: { variantId: variantObjectId, status: 'available' } },
      {
        $group: {
          _id: '$variantId',
          onHandQuantity: { $sum: { $ifNull: ['$quantity', 0] } },
          reservedQuantity: { $sum: { $ifNull: ['$reservedQuantity', 0] } },
        },
      },
    ])
      .session(session)
      .exec(),
    ProductModel.findOne({ 'variants._id': variantObjectId }, { 'variants.$': 1 })
      .session(session)
      .lean()
      .exec(),
  ]);
  const inventory = product?.variants?.[0]?.inventory;
  if (!inventory) throw new Error(`variant_not_found:${String(variantObjectId)}`);

  const onHandQuantity = normalizeInventoryQuantity(totals[0]?.onHandQuantity);
  const binReservedQuantity = normalizeInventoryQuantity(totals[0]?.reservedQuantity);
  const baseQuantity = getInventoryBaseQuantity(inventory);
  const reservations = getInventoryReservations(inventory);
  const expectedAvailable = computeSellableQuantity({ baseQuantity, reservations });
  const marketplaceReserved = roundInventoryQuantity(
    reservations.digikala + reservations.snapp + reservations.basalaam,
  );
  const availableFromBins = normalizeInventoryQuantity(
    onHandQuantity - binReservedQuantity - marketplaceReserved,
  );

  if (
    !inventoryQuantitiesEqual(onHandQuantity, baseQuantity) ||
    !inventoryQuantitiesEqual(binReservedQuantity, reservations.site) ||
    !inventoryQuantitiesEqual(inventory.quantity, expectedAvailable) ||
    !inventoryQuantitiesEqual(inventory.quantity, availableFromBins)
  ) {
    throw new Error(
      'wms_order_bridge_required: موجودی محصول و WMS هم‌تراز نیستند؛ رزرو/خروج تا اتصال سفارش به WMS مسدود است.',
    );
  }

  return { trackingUnit: inventory.trackingUnit, onHandQuantity, binReservedQuantity };
}

async function resolveVariant(
  input: ApplyMovementInput,
  session: ClientSession,
): Promise<ResolvedVariant> {
  const barcode = input.barcode?.trim();
  const variantId = objectId(input.variantId);

  let product: mongoose.HydratedDocument<any> | null = null;
  if (variantId) {
    product = await ProductModel.findOne({ 'variants._id': variantId }).session(session).exec();
  } else if (barcode) {
    product = await ProductModel.findOne({ 'variants.barcode': barcode }).session(session).exec();
  }
  if (!product) {
    throw new Error('کالایی با این مشخصات پیدا نشد.');
  }

  const variant = variantId
    ? product.variants.find((item: any) => String(item._id) === String(variantId))
    : product.variants.find((item: any) => item.barcode === barcode);
  if (!variant) {
    throw new Error('تنوع کالا برای این مشخصات پیدا نشد.');
  }
  return { product, variant };
}

export async function assertActiveWmsLocationCapacity(
  warehouseCode: string,
  binCode: string | undefined,
  delta: number,
  session: ClientSession,
) {
  if (!binCode) throw new Error('location_not_found_or_inactive: کد مکان انبار الزامی است.');
  // Incrementing a per-location version acquires a write lock in this transaction.
  // Receipts for different variant balances in the same bin are therefore
  // serialized before the aggregate capacity check (prevents write-skew overflow).
  const location = await WmsLocationModel.findOneAndUpdate(
    { warehouseCode, binCode, active: true },
    { $inc: { inventoryVersion: 1 } },
    { new: true, session },
  )
    .lean()
    .exec();
  if (!location) {
    throw new Error(
      `location_not_found_or_inactive: مکان ${warehouseCode}/${binCode} ثبت نشده یا غیرفعال است.`,
    );
  }
  if (delta <= 0) return;
  const maxUnits = location?.capacity?.maxUnits;
  if (!maxUnits) return;
  const agg = await WmsInventoryBalanceModel.aggregate([
    { $match: { warehouseCode, binCode } },
    { $group: { _id: null, total: { $sum: '$quantity' } } },
  ]).session(session);
  const current = Number(agg[0]?.total ?? 0);
  if (roundInventoryQuantity(current + delta) > maxUnits) {
    throw new Error(`ظرفیت مکان ${binCode} کافی نیست (ظرفیت ${maxUnits}، موجودی فعلی ${current}).`);
  }
}

/**
 * Single source of truth for any stock change. Runs inside a transaction and keeps
 * three things consistent: the bin-level WmsInventoryBalance, the sellable
 * variant.inventory.quantity, and an immutable WmsMovement audit row.
 */
function movementResult(previous: any): ApplyMovementResult {
  return {
    movementId: previous._id.toString(),
    duplicate: true,
    productId: previous.productId?.toString() ?? '',
    variantId: previous.variantId?.toString() ?? '',
    barcode: previous.barcode ?? undefined,
    sku: previous.sku ?? undefined,
    quantityBefore: previous.quantityBefore,
    quantityAfter: previous.quantityAfter,
    quantityDelta: previous.quantityDelta,
    warehouseCode: previous.warehouseCode,
    binCode: previous.binCode ?? undefined,
  };
}

function assertSameMovementRequest(
  previous: any,
  input: ApplyMovementInput,
  delta: number,
  warehouseCode: string,
  binCode: string | undefined,
) {
  const requestedVariantId = objectId(input.variantId)?.toString();
  const requestedRollbackOf = objectId(input.rollbackOf)?.toString();
  if (
    previous.type !== input.type ||
    roundInventoryQuantity(previous.quantityDelta) !== delta ||
    previous.warehouseCode !== warehouseCode ||
    (previous.binCode ?? undefined) !== binCode ||
    (previous.lotNo ?? undefined) !== (input.lotNo?.trim() || undefined) ||
    (previous.serialNo ?? undefined) !== (input.serialNo?.trim() || undefined) ||
    (previous.ownerCode ?? undefined) !== (input.ownerCode?.trim() || undefined) ||
    previous.balanceStatus !== (input.status ?? 'available') ||
    previous.context !== (input.context ?? 'standalone') ||
    previous.affectsVariantQuantity !==
      (!input.skipVariantSync && (input.status ?? 'available') === 'available') ||
    (requestedVariantId && String(previous.variantId) !== requestedVariantId) ||
    (input.barcode?.trim() && previous.barcode !== input.barcode.trim()) ||
    (requestedRollbackOf && String(previous.rollbackOf) !== requestedRollbackOf)
  ) {
    throw new Error('کلید تکرار با یک تغییر موجودی متفاوت استفاده شده است.');
  }
}

async function applyMovementInSession(
  input: ApplyMovementInput,
  session: ClientSession,
): Promise<ApplyMovementResult> {
  const delta = roundInventoryQuantity(input.quantityDelta);
  const warehouseCode = input.warehouseCode?.trim() || 'MAIN';
  const binCode = input.binCode?.trim() || undefined;
  if (!binCode) throw new Error('کد مکان انبار برای هر تغییر موجودی الزامی است.');
  const status: BalanceStatus = input.status ?? 'available';
  const context: WmsMovementContext = input.context ?? 'standalone';
  if (input.type === 'shipment' && context !== 'reservation-shipment') {
    throw new Error(
      'ارسال عمومی موجودی تا اتصال سفارش به فرآیند تخصیص WMS مسدود است؛ از ارسال رزرو استفاده کنید.',
    );
  }
  const affectsVariantQuantity = !input.skipVariantSync && status === 'available';

  if (input.idempotencyKey) {
    const previous = await WmsMovementModel.findOne({ idempotencyKey: input.idempotencyKey })
      .session(session)
      .lean()
      .exec();
    if (previous) {
      assertSameMovementRequest(previous, input, delta, warehouseCode, binCode);
      return movementResult(previous);
    }
  }

  const { product, variant } = await resolveVariant(input, session);
  assertWmsTrackingQuantity(variant.inventory?.trackingUnit, Math.abs(delta));
  if (delta < 0 && status === 'available') {
    await assertWmsProductParity(variant._id, session);
  }
  await assertActiveWmsLocationCapacity(warehouseCode, binCode, delta, session);

  // A conditional write (rather than read-then-save) prevents concurrent outbound
  // movements from consuming the same free units. Reserved units are not eligible
  // for a direct shipment; shipReservation releases its own units in this transaction.
  if (binCode) {
    const identity = {
      warehouseCode,
      binCode,
      variantId: variant._id,
      // Explicit null keeps an untracked lot/serial from accidentally matching a
      // different tracked lot after Mongoose strips undefined query values.
      lotNo: input.lotNo?.trim() || null,
      serialNo: input.serialNo?.trim() || null,
      ownerCode: input.ownerCode?.trim() || 'OWN',
      status,
    };
    if (delta < 0) {
      const needed = Math.abs(delta);
      const freeStockGuard =
        status === 'available'
          ? {
              $expr: {
                $gte: [
                  {
                    $round: [
                      {
                        $subtract: [
                          { $ifNull: ['$quantity', 0] },
                          { $ifNull: ['$reservedQuantity', 0] },
                        ],
                      },
                      INVENTORY_DECIMAL_PLACES,
                    ],
                  },
                  needed,
                ],
              },
            }
          : {
              $expr: {
                $gte: [
                  { $round: [{ $ifNull: ['$quantity', 0] }, INVENTORY_DECIMAL_PLACES] },
                  needed,
                ],
              },
            };
      const balance = await WmsInventoryBalanceModel.findOneAndUpdate(
        { ...identity, ...freeStockGuard },
        [
          {
            $set: {
              quantity: {
                $round: [{ $add: [{ $ifNull: ['$quantity', 0] }, delta] }, 3],
              },
              ...(input.expiresAt ? { expiresAt: new Date(input.expiresAt) } : {}),
            },
          },
        ],
        { new: true, session },
      )
        .lean()
        .exec();
      if (!balance) {
        throw new Error(`موجودی آزاد مکان ${binCode} برای درخواست ${needed} کافی نیست.`);
      }
    } else {
      await WmsInventoryBalanceModel.findOneAndUpdate(
        identity,
        [
          {
            $set: {
              ...identity,
              quantity: {
                $round: [{ $add: [{ $ifNull: ['$quantity', 0] }, delta] }, 3],
              },
              reservedQuantity: { $ifNull: ['$reservedQuantity', 0] },
              productId: product._id,
              sku: variant.sku,
              barcode: variant.barcode,
              ...(input.expiresAt ? { expiresAt: new Date(input.expiresAt) } : {}),
            },
          },
        ],
        { upsert: true, new: true, session, setDefaultsOnInsert: true },
      ).exec();
    }
  }

  const quantityBefore = roundInventoryQuantity(variant.inventory?.quantity ?? 0);
  let quantityAfter = quantityBefore;
  if (affectsVariantQuantity) {
    quantityAfter =
      (await adjustVariantBaseQuantity(variant._id, delta, {
        session,
        enforceReservationFloor: delta < 0,
        reason: `wms:${input.type}`,
      })) ?? 0;
  } else {
    // Non-sellable/transfer movements still write Product in this transaction.
    // This coordination counter prevents a concurrent structural update from
    // deleting the variant between its WMS existence check and Product commit.
    await coordinateWmsOnlyMovement(variant._id, session);
  }

  const [movement] = await WmsMovementModel.create(
    [
      {
        type: input.type,
        productId: product._id,
        variantId: variant._id,
        barcode: variant.barcode,
        sku: variant.sku,
        quantityDelta: delta,
        quantityBefore,
        quantityAfter,
        warehouseCode,
        binCode,
        balanceStatus: status,
        affectsVariantQuantity,
        context,
        lotNo: input.lotNo?.trim() || undefined,
        serialNo: input.serialNo?.trim() || undefined,
        ownerCode: input.ownerCode?.trim() || undefined,
        batchNo: input.batchNo?.trim() || undefined,
        expiresAt: input.expiresAt ? new Date(input.expiresAt) : undefined,
        source: input.source ?? 'admin-panel',
        idempotencyKey: input.idempotencyKey,
        actorId: objectId(input.actorId),
        note: input.note?.trim() || undefined,
        rollbackOf: objectId(input.rollbackOf),
      },
    ],
    { session },
  );

  if (process.env.AI_INTEGRATION_OUTBOX_ENABLED === 'true') {
    await enqueueIntegrationEvent(
      {
        eventId: `inventory.changed:${movement._id.toString()}`,
        eventType: 'inventory.changed',
        eventVersion: '1.0.0',
        ecosystemId: 'unified-commerce-ecosystem',
        componentId: 'padira-site',
        siteId: currentSiteKey(),
        aggregateType: 'Variant',
        aggregateId: variant._id.toString(),
        correlationId: input.idempotencyKey?.trim() || movement._id.toString(),
        occurredAt: new Date(),
        payload: {
          movementId: movement._id.toString(),
          movementType: input.type,
          quantityBefore,
          quantityAfter,
          quantityDelta: delta,
          affectsVariantQuantity,
          warehouseCode,
          binCode,
        },
      },
      session,
    );
  }

  return {
    movementId: movement._id.toString(),
    duplicate: false,
    productId: product._id.toString(),
    variantId: variant._id.toString(),
    title: product.title,
    sku: variant.sku,
    barcode: variant.barcode,
    quantityBefore,
    quantityAfter,
    quantityDelta: delta,
    warehouseCode,
    binCode,
  };
}

export async function applyMovement(input: ApplyMovementInput): Promise<ApplyMovementResult> {
  await connectMongoose();
  await ensureWmsInventoryBalanceIndexes();
  await ensureWmsMovementIndexes();
  const parsedDelta = Number(input.quantityDelta);
  const delta = roundInventoryQuantity(parsedDelta);
  if (!Number.isFinite(parsedDelta) || delta === 0) {
    throw new Error('تغییر موجودی باید عددی غیر صفر باشد.');
  }
  if (!hasSupportedInventoryPrecision(parsedDelta)) {
    throw new Error('تغییر موجودی حداکثر می‌تواند سه رقم اعشار داشته باشد.');
  }
  const normalizedInput = {
    ...input,
    quantityDelta: delta,
    idempotencyKey: input.idempotencyKey?.trim() || undefined,
  };
  if (input.session) return applyMovementInSession(normalizedInput, input.session);

  const session = await mongoose.startSession();
  try {
    let result: ApplyMovementResult | undefined;
    await session.withTransaction(async () => {
      result = await applyMovementInSession(normalizedInput, session);
    });
    if (!result) throw new Error('تراکنش تغییر موجودی بدون نتیجه پایان یافت.');
    return result;
  } catch (error) {
    if (
      normalizedInput.idempotencyKey &&
      error &&
      typeof error === 'object' &&
      (error as { code?: number }).code === 11000
    ) {
      const previous = await WmsMovementModel.findOne({
        idempotencyKey: normalizedInput.idempotencyKey,
      })
        .lean()
        .exec();
      if (previous) {
        assertSameMovementRequest(
          previous,
          normalizedInput,
          delta,
          input.warehouseCode?.trim() || 'MAIN',
          input.binCode?.trim() || undefined,
        );
        return movementResult(previous);
      }
    }
    throw error;
  } finally {
    await session.endSession();
  }
}

export async function rollbackMovement(movementId: string, actorId?: string) {
  await connectMongoose();
  await Promise.all([ensureWmsMovementIndexes(), ensureWmsReservationIndexes()]);
  if (!Types.ObjectId.isValid(movementId)) throw new Error('شناسه حرکت معتبر نیست.');
  const original = await WmsMovementModel.findById(movementId).lean().exec();
  if (!original) throw new Error('حرکت موجودی پیدا نشد.');
  if (original.type === 'rollback' || original.rollbackOf) {
    throw new Error('این حرکت قبلاً برگشت خورده یا خود یک برگشت است.');
  }
  const reservationShipment = await WmsReservationModel.exists({
    status: 'shipped',
    shipmentMovementIds: original._id,
  });
  if (reservationShipment) {
    throw new Error('حرکت مربوط به ارسال رزرو است و باید از فرایند برگشت سفارش اصلاح شود.');
  }
  if (
    !original.context ||
    !original.balanceStatus ||
    original.affectsVariantQuantity === undefined
  ) {
    throw new Error('حرکت قدیمی فاقد زمینه قطعی است و برگشت خودکار آن ایمن نیست.');
  }
  if (original.context === 'order-fulfilment') {
    // Undoing the bin without undoing the sale would put the catalog and the
    // floor straight back out of parity.
    throw new Error(
      'این حرکت مربوط به یک سفارش است و باید از طریق لغو/برگشت همان سفارش اصلاح شود.',
    );
  }
  if (
    original.context === 'transfer' ||
    original.context === 'reservation-shipment' ||
    original.context === 'workflow' ||
    !original.affectsVariantQuantity
  ) {
    throw new Error('این حرکت باید از فرایند برگشت تخصصی WMS اصلاح شود.');
  }
  return applyMovement({
    type: 'rollback',
    quantityDelta: -original.quantityDelta,
    variantId: original.variantId?.toString(),
    warehouseCode: original.warehouseCode,
    binCode: original.binCode ?? undefined,
    lotNo: original.lotNo ?? undefined,
    serialNo: original.serialNo ?? undefined,
    ownerCode: original.ownerCode ?? undefined,
    status: original.balanceStatus,
    note: `برگشت حرکت ${movementId}`,
    rollbackOf: movementId,
    idempotencyKey: rollbackMovementIdempotencyKey(movementId),
    actorId,
    source: 'admin-panel',
    context: 'rollback',
  });
}

export function rollbackMovementIdempotencyKey(movementId: string) {
  return `wms-movement:${movementId}:rollback`;
}

import mongoose, { Types, type ClientSession } from 'mongoose';
import { connectMongoose } from '@/lib/mongoose';
import { inventoryQuantitiesEqual, roundInventoryQuantity } from '@/lib/inventory-state';
import WmsInventoryBalanceModel, {
  ensureWmsInventoryBalanceIndexes,
} from '@/models/wms/WmsInventoryBalance';
import { ensureWmsMovementIndexes } from '@/models/wms/WmsMovement';
import WmsReservationModel, { ensureWmsReservationIndexes } from '@/models/wms/WmsReservation';
import { adjustVariantSiteReservation } from '@/services/inventory/variant-inventory-state';
import {
  applyMovement,
  assertVariantWmsTrackingQuantities,
  assertWmsProductParity,
  assertWmsTrackingQuantity,
} from '@/services/wms/inventoryEngine';
import {
  normalizePositiveWmsQuantity,
  planReservationFromBalances,
  releasableReservationFilter,
  reservationCapacityFilter,
  shippableReservationFilter,
  type ReservationAllocation,
} from '@/services/wms/reservation-allocation';

export type ReservationLine = Omit<ReservationAllocation, 'balanceId' | 'expiresAt'> & {
  balanceId?: string;
  expiresAt?: Date;
};

/**
 * Release reservations whose complete allocation set has expired. A reservation
 * with mixed expiry dates is left active until every allocation is eligible, so
 * a short-lived bin cannot release a still-valid bin from the same order.
 */
export async function releaseExpiredReservations(options: { limit?: number } = {}) {
  await connectMongoose();
  await ensureWmsReservationIndexes();
  // Keep legacy workers and unit-test model doubles compatible while the
  // expiration sweep rolls out. The normal Mongoose model always exposes find.
  if (typeof (WmsReservationModel as any).find !== 'function') {
    return { scanned: 0, released: 0, errors: [] };
  }
  const now = new Date();
  const limit = Math.max(1, Math.min(200, Math.floor(options.limit ?? 50)));
  const rows = await WmsReservationModel.find({
    status: 'active',
    allocations: { $elemMatch: { expiresAt: { $ne: null, $lte: now } } },
    $nor: [{ allocations: { $elemMatch: { expiresAt: { $gt: now } } } }],
  })
    .sort({ createdAt: 1, _id: 1 })
    .limit(limit)
    .select({ _id: 1, variantId: 1, warehouseCode: 1 })
    .lean()
    .exec();

  let released = 0;
  const errors: string[] = [];
  for (const row of rows) {
    try {
      await releaseReservation({
        reservationId: String(row._id),
        variantId: String(row.variantId),
        warehouseCode: row.warehouseCode,
        note: 'automatic-expiration-sweep',
      });
      released += 1;
    } catch (error) {
      errors.push(`${String(row._id)}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  return { scanned: rows.length, released, errors };
}

type LifecycleParams = {
  variantId: string;
  warehouseCode?: string;
  /** Preferred stable reference returned by reserveForOrder. */
  reservationId?: string;
  /** Kept for callers created before reservation records existed. */
  reservations?: ReservationLine[];
  /** Idempotency key for this lifecycle operation. */
  idempotencyKey?: string;
  actorId?: string;
  note?: string;
  /** Commit inside the caller's transaction instead of opening a new one. */
  session?: ClientSession;
};

class ReservationCapacityChangedError extends Error {}

function operationKey(value?: string) {
  const key = value?.trim();
  return key || undefined;
}

function actorObjectId(value?: string) {
  return value && Types.ObjectId.isValid(value) ? new Types.ObjectId(value) : undefined;
}

function isDuplicateKeyError(error: unknown) {
  return Boolean(error && typeof error === 'object' && (error as { code?: number }).code === 11000);
}

function assertVariantId(variantId: string) {
  if (!Types.ObjectId.isValid(variantId)) throw new Error('شناسه تنوع کالا معتبر نیست.');
  return new Types.ObjectId(variantId);
}

function publicAllocations(allocations: any[]): ReservationAllocation[] {
  return allocations.map((line) => ({
    balanceId: String(line.balanceId),
    binCode: line.binCode,
    lotNo: line.lotNo ?? undefined,
    serialNo: line.serialNo ?? undefined,
    ownerCode: line.ownerCode ?? undefined,
    take: roundInventoryQuantity(line.take),
    expiresAt: line.expiresAt ?? undefined,
  }));
}

function assertUniqueReservationAllocations(lines: ReservationAllocation[]) {
  const balanceIds = new Set<string>();
  const identities = new Set<string>();
  for (const line of lines) {
    const balanceId = String(line.balanceId);
    const identity = [
      line.binCode,
      line.lotNo ?? '',
      line.serialNo ?? '',
      line.ownerCode ?? 'OWN',
    ].join('\u0000');
    if (balanceIds.has(balanceId) || identities.has(identity)) {
      throw new Error('reservation_allocation_duplicate: تخصیص تکراری در رزرو ثبت‌شده مجاز نیست.');
    }
    balanceIds.add(balanceId);
    identities.add(identity);
  }
  return lines;
}

function assertSameReservationRequest(
  reservation: any,
  input: { variantId: string; warehouseCode: string; quantity: number },
) {
  if (
    String(reservation.variantId) !== input.variantId ||
    reservation.warehouseCode !== input.warehouseCode ||
    !inventoryQuantitiesEqual(reservation.quantity, input.quantity)
  ) {
    throw new Error('کلید تکرار با یک درخواست رزرو متفاوت استفاده شده است.');
  }
}

function assertSameLifecycleRequest(
  reservation: any,
  params: LifecycleParams,
  warehouseCode: string,
  expectedStatus: 'released' | 'shipped',
) {
  const variantId = String(assertVariantId(params.variantId));
  if (
    String(reservation.variantId) !== variantId ||
    reservation.warehouseCode !== warehouseCode ||
    reservation.status !== expectedStatus ||
    (params.reservationId && String(reservation._id) !== params.reservationId)
  ) {
    throw new Error('کلید تکرار با یک عملیات رزرو متفاوت استفاده شده است.');
  }
}

/**
 * Join the caller's transaction when there is one. An invoice that reserves
 * stock must commit the reservation with itself — a second, independent
 * transaction would leave the units held after the invoice rolled back.
 */
async function runTransaction<T>(
  work: (session: ClientSession) => Promise<T>,
  existing?: ClientSession,
) {
  if (existing) return work(existing);
  const session = await mongoose.startSession();
  try {
    let result: T | undefined;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    if (result === undefined) throw new Error('تراکنش رزرو بدون نتیجه پایان یافت.');
    return result;
  } finally {
    await session.endSession();
  }
}

/**
 * Reserve a variant across FEFO bins. Planning and conditional increments happen
 * in one transaction. Every increment asserts that free stock is still sufficient,
 * so two concurrent orders cannot reserve the same units.
 */
export async function reserveForOrder(params: {
  variantId: string;
  quantity: number;
  warehouseCode?: string;
  idempotencyKey?: string;
  actorId?: string;
  note?: string;
  /** Commit inside the caller's transaction instead of opening a new one. */
  session?: ClientSession;
}) {
  await connectMongoose();
  await ensureWmsInventoryBalanceIndexes();
  await ensureWmsReservationIndexes();
  // Free expired holds before calculating capacity for this new order. This is
  // bounded and idempotent, so it also repairs stale reservations after a
  // worker restart without requiring a separate request from the customer.
  await releaseExpiredReservations({ limit: 50 });
  const variantObjectId = assertVariantId(params.variantId);
  const quantity = normalizePositiveWmsQuantity(
    params.quantity,
    'تعداد رزرو باید یک عدد مثبت باشد.',
  );
  const warehouseCode = params.warehouseCode?.trim() || 'MAIN';
  const reserveKey = operationKey(params.idempotencyKey);

  const duplicateResult = async () => {
    if (!reserveKey) return null;
    const previous = await WmsReservationModel.findOne({ reserveKey })
      .session(params.session ?? null)
      .lean()
      .exec();
    if (!previous) return null;
    assertSameReservationRequest(previous, {
      variantId: String(variantObjectId),
      warehouseCode,
      quantity,
    });
    return {
      reservationId: String(previous._id),
      reservations: publicAllocations(previous.allocations as any[]),
      warehouseCode,
      status: previous.status,
      duplicate: true,
    };
  };

  const previous = await duplicateResult();
  if (previous) return previous;

  // A conditional miss can happen when another transaction consumes the selected
  // balance between planning and writing. Re-plan against a fresh snapshot.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await runTransaction(async (session) => {
        if (reserveKey) {
          const existing = await WmsReservationModel.findOne({ reserveKey })
            .session(session)
            .lean()
            .exec();
          if (existing) {
            assertSameReservationRequest(existing, {
              variantId: String(variantObjectId),
              warehouseCode,
              quantity,
            });
            return {
              reservationId: String(existing._id),
              reservations: publicAllocations(existing.allocations as any[]),
              warehouseCode,
              status: existing.status,
              duplicate: true,
            };
          }
        }

        const parity = await assertWmsProductParity(variantObjectId, session);
        assertWmsTrackingQuantity(parity.trackingUnit, quantity);

        const balances = await WmsInventoryBalanceModel.find({
          warehouseCode,
          variantId: variantObjectId,
          status: 'available',
          quantity: { $gt: 0 },
        })
          .sort({ expiresAt: 1, updatedAt: 1, _id: 1 })
          .session(session)
          .lean()
          .exec();
        const { plan, fulfilled, shortfall } = planReservationFromBalances(balances, quantity);
        if (!fulfilled) {
          throw new Error(`موجودی قابل رزرو کافی نیست؛ کسری ${shortfall} عدد.`);
        }

        for (const line of plan) {
          const updated = await WmsInventoryBalanceModel.findOneAndUpdate(
            reservationCapacityFilter(new Types.ObjectId(line.balanceId), line.take),
            [
              {
                $set: {
                  reservedQuantity: {
                    $round: [{ $add: [{ $ifNull: ['$reservedQuantity', 0] }, line.take] }, 3],
                  },
                },
              },
            ],
            { new: true, session },
          )
            .lean()
            .exec();
          if (!updated) throw new ReservationCapacityChangedError('ظرفیت رزرو هم‌زمان تغییر کرد.');
        }

        await adjustVariantSiteReservation(variantObjectId, quantity, {
          session,
          reason: 'wms:reservation:hold',
        });

        const [reservation] = await WmsReservationModel.create(
          [
            {
              variantId: variantObjectId,
              warehouseCode,
              quantity,
              allocations: plan,
              status: 'active',
              reserveKey,
              actorId: actorObjectId(params.actorId),
              note: params.note?.trim() || undefined,
            },
          ],
          { session },
        );

        return {
          reservationId: String(reservation._id),
          reservations: plan,
          warehouseCode,
          status: 'active' as const,
          duplicate: false,
        };
      }, params.session);
    } catch (error) {
      // Inside a caller's transaction a duplicate key has already aborted it,
      // so adopting the winner here is not possible — let the caller retry.
      if (isDuplicateKeyError(error) && reserveKey && !params.session) {
        const duplicate = await duplicateResult();
        if (duplicate) return duplicate;
      }
      if (error instanceof ReservationCapacityChangedError && attempt < 2) continue;
      throw error;
    }
  }

  throw new Error('رزرو به علت تغییر هم‌زمان موجودی انجام نشد؛ دوباره تلاش کنید.');
}

async function loadLifecycleReservation(
  params: LifecycleParams,
  warehouseCode: string,
  session: ClientSession,
) {
  if (!params.reservationId) {
    throw new Error(
      'reservation_id_required: آزادسازی و ارسال فقط با شناسه رزرو ثبت‌شده مجاز است.',
    );
  }
  if (!Types.ObjectId.isValid(params.reservationId)) throw new Error('شناسه رزرو معتبر نیست.');
  const reservation = await WmsReservationModel.findById(params.reservationId)
    .session(session)
    .lean()
    .exec();
  if (!reservation) throw new Error('رزرو WMS پیدا نشد.');
  if (
    String(reservation.variantId) !== String(assertVariantId(params.variantId)) ||
    reservation.warehouseCode !== warehouseCode
  ) {
    throw new Error('رزرو با تنوع کالا یا انبار درخواست‌شده مطابقت ندارد.');
  }
  return reservation;
}

async function conditionallyConsumeReservedLine(options: {
  operation: 'release' | 'ship';
  variantId: Types.ObjectId;
  warehouseCode: string;
  line: ReservationLine;
  session: ClientSession;
}) {
  const { operation, variantId, warehouseCode, line, session } = options;
  if (!line.balanceId || !Types.ObjectId.isValid(line.balanceId)) {
    throw new Error('شناسه موجودی تخصیص‌یافته در رزرو معتبر نیست.');
  }
  const capacity = {
    ...(operation === 'ship'
      ? shippableReservationFilter(new Types.ObjectId(line.balanceId), line.take)
      : releasableReservationFilter(new Types.ObjectId(line.balanceId), line.take)),
    variantId,
    warehouseCode,
    binCode: line.binCode,
    lotNo: line.lotNo ?? null,
    serialNo: line.serialNo ?? null,
    ownerCode: line.ownerCode ?? 'OWN',
  };

  const balance = await WmsInventoryBalanceModel.findOneAndUpdate(
    capacity,
    [
      {
        $set: {
          reservedQuantity: {
            $round: [{ $subtract: [{ $ifNull: ['$reservedQuantity', 0] }, line.take] }, 3],
          },
        },
      },
    ],
    { new: true, session },
  )
    .lean()
    .exec();
  if (!balance) {
    throw new Error(
      operation === 'ship'
        ? `رزرو یا موجودی مکان ${line.binCode} برای ارسال کافی نیست.`
        : `رزرو مکان ${line.binCode} برای آزادسازی کافی نیست.`,
    );
  }
  return balance;
}

/** Release a previous reservation atomically. Retrying a reservation id is a no-op. */
export async function releaseReservation(params: LifecycleParams) {
  if (!params.reservationId) {
    throw new Error('reservation_id_required: آزادسازی فقط با شناسه رزرو ثبت‌شده مجاز است.');
  }
  await connectMongoose();
  await ensureWmsInventoryBalanceIndexes();
  await ensureWmsReservationIndexes();
  const variantObjectId = assertVariantId(params.variantId);
  const warehouseCode = params.warehouseCode?.trim() || 'MAIN';
  const releaseKey = operationKey(params.idempotencyKey);

  const duplicateByKey = async () => {
    if (!releaseKey) return null;
    const previous = await WmsReservationModel.findOne({ releaseKey })
      .session(params.session ?? null)
      .lean()
      .exec();
    if (!previous) return null;
    assertSameLifecycleRequest(previous, params, warehouseCode, 'released');
    return {
      reservationId: String(previous._id),
      released: previous.allocations.length,
      status: previous.status,
      duplicate: true,
    };
  };
  const duplicate = await duplicateByKey();
  if (duplicate) return duplicate;

  try {
    return await runTransaction(async (session) => {
      const stored = await loadLifecycleReservation(params, warehouseCode, session);
      if (stored?.status === 'released') {
        return {
          reservationId: String(stored._id),
          released: stored.allocations.length,
          status: 'released' as const,
          duplicate: true,
        };
      }
      if (stored?.status === 'shipped') throw new Error('رزرو ارسال‌شده قابل آزادسازی نیست.');

      const lines = assertUniqueReservationAllocations(
        publicAllocations(stored.allocations as any[]),
      );
      await assertVariantWmsTrackingQuantities(
        variantObjectId,
        lines.map((line) => line.take),
        session,
      );
      const consumed: ReservationAllocation[] = [];
      for (const line of lines) {
        const balance = await conditionallyConsumeReservedLine({
          operation: 'release',
          variantId: variantObjectId,
          warehouseCode,
          line,
          session,
        });
        consumed.push({
          ...line,
          balanceId: String(balance._id),
          ownerCode: balance.ownerCode ?? line.ownerCode,
          serialNo: balance.serialNo ?? line.serialNo,
          lotNo: balance.lotNo ?? line.lotNo,
        });
      }
      const releasedQuantity = roundInventoryQuantity(
        consumed.reduce((sum, line) => sum + line.take, 0),
      );
      await adjustVariantSiteReservation(variantObjectId, -releasedQuantity, {
        session,
        reason: 'wms:reservation:release',
      });

      const now = new Date();
      const transitioned = await WmsReservationModel.findOneAndUpdate(
        { _id: stored._id, status: 'active' },
        { $set: { status: 'released', releasedAt: now, releaseKey } },
        { new: true, session },
      )
        .lean()
        .exec();
      if (!transitioned) throw new Error('وضعیت رزرو هم‌زمان تغییر کرده است.');
      const reservationId = String(transitioned._id);
      return {
        reservationId,
        released: consumed.length,
        status: 'released' as const,
        duplicate: false,
      };
    }, params.session);
  } catch (error) {
    if (isDuplicateKeyError(error) && releaseKey && !params.session) {
      const prior = await duplicateByKey();
      if (prior) return prior;
    }
    throw error;
  }
}

/**
 * Atomically consume a reservation: reserved and physical bin quantities, product
 * base quantity, movement audit rows, and reservation state commit together.
 */
export async function shipReservation(
  params: LifecycleParams & {
    barcode?: string;
  },
) {
  if (!params.reservationId) {
    throw new Error('reservation_id_required: ارسال فقط با شناسه رزرو ثبت‌شده مجاز است.');
  }
  await connectMongoose();
  await ensureWmsInventoryBalanceIndexes();
  await ensureWmsReservationIndexes();
  await ensureWmsMovementIndexes();
  const variantObjectId = assertVariantId(params.variantId);
  const warehouseCode = params.warehouseCode?.trim() || 'MAIN';
  const shipmentKey = operationKey(params.idempotencyKey);

  const duplicateByKey = async () => {
    if (!shipmentKey) return null;
    const previous = await WmsReservationModel.findOne({ shipmentKey })
      .session(params.session ?? null)
      .lean()
      .exec();
    if (!previous) return null;
    assertSameLifecycleRequest(previous, params, warehouseCode, 'shipped');
    return {
      reservationId: String(previous._id),
      shipments: [],
      movementIds: previous.shipmentMovementIds.map(String),
      status: previous.status,
      duplicate: true,
    };
  };
  const duplicate = await duplicateByKey();
  if (duplicate) return duplicate;

  try {
    return await runTransaction(async (session) => {
      const stored = await loadLifecycleReservation(params, warehouseCode, session);
      if (stored?.status === 'shipped') {
        return {
          reservationId: String(stored._id),
          shipments: [],
          movementIds: stored.shipmentMovementIds.map(String),
          status: 'shipped' as const,
          duplicate: true,
        };
      }
      if (stored?.status === 'released') throw new Error('رزرو آزادشده قابل ارسال نیست.');

      const lines = assertUniqueReservationAllocations(
        publicAllocations(stored.allocations as any[]),
      );
      const parity = await assertWmsProductParity(variantObjectId, session);
      lines.forEach((line) => assertWmsTrackingQuantity(parity.trackingUnit, line.take));
      const shipments = [];
      const consumed: ReservationAllocation[] = [];
      const stableShipmentKey = shipmentKey || `wms-reservation:${String(stored._id)}:shipment`;

      for (const line of lines) {
        const balance = await conditionallyConsumeReservedLine({
          operation: 'ship',
          variantId: variantObjectId,
          warehouseCode,
          line,
          session,
        });
        const exactLine = {
          ...line,
          balanceId: String(balance._id),
          ownerCode: balance.ownerCode ?? line.ownerCode,
          serialNo: balance.serialNo ?? line.serialNo,
          lotNo: balance.lotNo ?? line.lotNo,
        };
        consumed.push(exactLine);
      }

      const shippedQuantity = roundInventoryQuantity(
        consumed.reduce((sum, line) => sum + line.take, 0),
      );
      // Settle the site's matching hold before reducing Product.baseQuantity.
      // The generic movement guard can then protect every remaining marketplace
      // reservation without rejecting a legitimate shipment of site-reserved stock.
      await adjustVariantSiteReservation(variantObjectId, -shippedQuantity, {
        session,
        reason: 'wms:reservation:ship',
      });

      for (const line of consumed) {
        shipments.push(
          await applyMovement({
            type: 'shipment',
            quantityDelta: -line.take,
            variantId: params.variantId,
            barcode: params.barcode,
            warehouseCode,
            binCode: line.binCode,
            lotNo: line.lotNo ?? undefined,
            serialNo: line.serialNo ?? undefined,
            ownerCode: line.ownerCode ?? undefined,
            actorId: params.actorId,
            note: params.note,
            source: 'admin-panel',
            context: 'reservation-shipment',
            idempotencyKey: stableShipmentKey
              ? `${stableShipmentKey}:${line.balanceId}`
              : undefined,
            session,
          }),
        );
      }

      const movementIds = shipments.map((item) => item.movementId);
      const now = new Date();
      const transitioned = await WmsReservationModel.findOneAndUpdate(
        { _id: stored._id, status: 'active' },
        {
          $set: {
            status: 'shipped',
            shippedAt: now,
            shipmentKey,
            shipmentMovementIds: movementIds.map((id) => new Types.ObjectId(id)),
          },
        },
        { new: true, session },
      )
        .lean()
        .exec();
      if (!transitioned) throw new Error('وضعیت رزرو هم‌زمان تغییر کرده است.');
      const reservationId = String(transitioned._id);

      return {
        reservationId,
        shipments,
        movementIds,
        status: 'shipped' as const,
        duplicate: false,
      };
    }, params.session);
  } catch (error) {
    if (isDuplicateKeyError(error) && shipmentKey && !params.session) {
      const prior = await duplicateByKey();
      if (prior) return prior;
    }
    throw error;
  }
}

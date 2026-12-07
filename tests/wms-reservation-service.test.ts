import mongoose from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const reservationModel = {
  findOne: vi.fn(),
  findById: vi.fn(),
  findOneAndUpdate: vi.fn(),
  create: vi.fn(),
};
const balanceModel = {
  find: vi.fn(),
  findOneAndUpdate: vi.fn(),
};
const ensureReservationIndexes = vi.fn().mockResolvedValue(undefined);
const ensureBalanceIndexes = vi.fn().mockResolvedValue(undefined);
const applyMovement = vi.fn();
const assertWmsProductParity = vi.fn();
const assertVariantWmsTrackingQuantities = vi.fn();
const assertWmsTrackingQuantity = vi.fn();
const adjustVariantSiteReservation = vi.fn().mockResolvedValue(0);

vi.mock('@/lib/mongoose', () => ({ connectMongoose: vi.fn().mockResolvedValue(undefined) }));
vi.mock('@/models/wms/WmsReservation', () => ({
  default: reservationModel,
  ensureWmsReservationIndexes: ensureReservationIndexes,
}));
vi.mock('@/models/wms/WmsInventoryBalance', () => ({
  default: balanceModel,
  ensureWmsInventoryBalanceIndexes: ensureBalanceIndexes,
}));
vi.mock('@/models/wms/WmsMovement', () => ({
  ensureWmsMovementIndexes: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('@/services/wms/inventoryEngine', () => ({
  applyMovement,
  assertWmsProductParity,
  assertVariantWmsTrackingQuantities,
  assertWmsTrackingQuantity,
}));
vi.mock('@/services/inventory/variant-inventory-state', () => ({
  adjustVariantSiteReservation,
}));

function sessionLeanResult(value: unknown) {
  return {
    session: vi.fn().mockReturnValue({
      lean: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(value) }),
    }),
  };
}

function sortedSessionLeanResult(value: unknown) {
  return {
    sort: vi.fn().mockReturnValue({
      session: vi.fn().mockReturnValue({
        lean: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(value) }),
      }),
    }),
  };
}

function leanResult(value: unknown) {
  return {
    lean: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(value) }),
  };
}

describe('WMS reservation service', () => {
  const variantId = '507f1f77bcf86cd799439011';
  const reservationId = '507f191e810c19729de860ea';
  const balanceId = '507f191e810c19729de860eb';
  const session = {
    withTransaction: vi.fn(async (work: () => Promise<unknown>) => work()),
    endSession: vi.fn().mockResolvedValue(undefined),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    ensureReservationIndexes.mockResolvedValue(undefined);
    ensureBalanceIndexes.mockResolvedValue(undefined);
    adjustVariantSiteReservation.mockResolvedValue(0);
    assertWmsProductParity.mockResolvedValue({ trackingUnit: 'kg' });
    assertVariantWmsTrackingQuantities.mockResolvedValue('kg');
    assertWmsTrackingQuantity.mockImplementation((trackingUnit: string, quantity: number) => {
      if ((trackingUnit === 'unit' || trackingUnit === 'pair') && !Number.isInteger(quantity)) {
        throw new Error('برای واحد «عدد/جفت»، مقدار موجودی باید عدد صحیح باشد.');
      }
    });
    session.withTransaction.mockImplementation(async (work: () => Promise<unknown>) => work());
    session.endSession.mockResolvedValue(undefined);
    vi.spyOn(mongoose, 'startSession').mockResolvedValue(session as any);
  });

  it('makes a repeated release by reservation id an idempotent no-op', async () => {
    reservationModel.findById.mockReturnValue(
      sessionLeanResult({
        _id: reservationId,
        variantId,
        warehouseCode: 'MAIN',
        status: 'released',
        allocations: [{ balanceId, binCode: 'A-01', take: 0.5 }],
      }),
    );

    const { releaseReservation } = await import('@/services/wms/reservationService');
    const result = await releaseReservation({ variantId, reservationId });

    expect(result).toMatchObject({
      reservationId,
      released: 1,
      status: 'released',
      duplicate: true,
    });
    expect(balanceModel.findOneAndUpdate).not.toHaveBeenCalled();
    expect(reservationModel.findOneAndUpdate).not.toHaveBeenCalled();
    expect(adjustVariantSiteReservation).not.toHaveBeenCalled();
  });

  it('makes a repeated shipment by reservation id an idempotent no-op', async () => {
    const movementId = '507f191e810c19729de860ec';
    reservationModel.findById.mockReturnValue(
      sessionLeanResult({
        _id: reservationId,
        variantId,
        warehouseCode: 'MAIN',
        status: 'shipped',
        allocations: [{ balanceId, binCode: 'A-01', take: 0.5 }],
        shipmentMovementIds: [movementId],
      }),
    );

    const { shipReservation } = await import('@/services/wms/reservationService');
    const result = await shipReservation({ variantId, reservationId });

    expect(result).toMatchObject({
      reservationId,
      movementIds: [movementId],
      status: 'shipped',
      duplicate: true,
    });
    expect(balanceModel.findOneAndUpdate).not.toHaveBeenCalled();
    expect(applyMovement).not.toHaveBeenCalled();
    expect(adjustVariantSiteReservation).not.toHaveBeenCalled();
  });

  it('can release a reservation after its balance is moved to a blocked status', async () => {
    reservationModel.findById.mockReturnValue(
      sessionLeanResult({
        _id: reservationId,
        variantId,
        warehouseCode: 'MAIN',
        status: 'active',
        allocations: [{ balanceId, binCode: 'A-01', take: 0.5 }],
      }),
    );
    balanceModel.findOneAndUpdate.mockReturnValue(
      leanResult({
        _id: balanceId,
        binCode: 'A-01',
        status: 'blocked',
        reservedQuantity: 0,
      }),
    );
    reservationModel.findOneAndUpdate.mockReturnValue(
      leanResult({ _id: reservationId, status: 'released' }),
    );

    const { releaseReservation } = await import('@/services/wms/reservationService');
    const result = await releaseReservation({ variantId, reservationId });

    const [filter] = balanceModel.findOneAndUpdate.mock.calls[0];
    expect(filter).not.toHaveProperty('status');
    expect(filter).toMatchObject({
      variantId: expect.objectContaining({ toString: expect.any(Function) }),
      warehouseCode: 'MAIN',
      binCode: 'A-01',
      lotNo: null,
      serialNo: null,
      ownerCode: 'OWN',
    });
    expect(result).toMatchObject({ status: 'released', duplicate: false });
    expect(adjustVariantSiteReservation).toHaveBeenCalledWith(
      expect.objectContaining({ toString: expect.any(Function) }),
      -0.5,
      { session, reason: 'wms:reservation:release' },
    );
  });

  it('increments the Product site reservation in the same reserve transaction', async () => {
    balanceModel.find.mockReturnValue(
      sortedSessionLeanResult([
        {
          _id: balanceId,
          binCode: 'A-01',
          quantity: 2,
          reservedQuantity: 0,
          ownerCode: 'OWN',
        },
      ]),
    );
    balanceModel.findOneAndUpdate.mockReturnValue(
      leanResult({ _id: balanceId, binCode: 'A-01', quantity: 2, reservedQuantity: 0.5 }),
    );
    reservationModel.create.mockResolvedValue([{ _id: reservationId }]);

    const { reserveForOrder } = await import('@/services/wms/reservationService');
    const result = await reserveForOrder({ variantId, quantity: 0.5 });

    expect(result).toMatchObject({ reservationId, duplicate: false });
    expect(adjustVariantSiteReservation).toHaveBeenCalledWith(
      expect.objectContaining({ toString: expect.any(Function) }),
      0.5,
      { session, reason: 'wms:reservation:hold' },
    );
    expect(assertWmsProductParity).toHaveBeenCalledWith(
      expect.objectContaining({ toString: expect.any(Function) }),
      session,
    );
  });

  it('decrements site reservation while shipping the physical/base quantity', async () => {
    const movementId = '507f191e810c19729de860ec';
    reservationModel.findById.mockReturnValue(
      sessionLeanResult({
        _id: reservationId,
        variantId,
        warehouseCode: 'MAIN',
        status: 'active',
        allocations: [{ balanceId, binCode: 'A-01', take: 0.5, ownerCode: 'OWN' }],
        shipmentMovementIds: [],
      }),
    );
    balanceModel.findOneAndUpdate.mockReturnValue(
      leanResult({
        _id: balanceId,
        binCode: 'A-01',
        status: 'available',
        quantity: 2,
        reservedQuantity: 0,
        ownerCode: 'OWN',
      }),
    );
    applyMovement.mockResolvedValue({ movementId, quantityDelta: -0.5 });
    reservationModel.findOneAndUpdate.mockReturnValue(
      leanResult({ _id: reservationId, status: 'shipped' }),
    );

    const { shipReservation } = await import('@/services/wms/reservationService');
    const result = await shipReservation({ variantId, reservationId });

    expect(result).toMatchObject({ status: 'shipped', duplicate: false });
    expect(applyMovement).toHaveBeenCalledWith(
      expect.objectContaining({
        quantityDelta: -0.5,
        context: 'reservation-shipment',
        session,
      }),
    );
    expect(adjustVariantSiteReservation).toHaveBeenCalledWith(
      expect.objectContaining({ toString: expect.any(Function) }),
      -0.5,
      { session, reason: 'wms:reservation:ship' },
    );
    expect(assertWmsProductParity).toHaveBeenCalledWith(
      expect.objectContaining({ toString: expect.any(Function) }),
      session,
    );
    expect(adjustVariantSiteReservation.mock.invocationCallOrder[0]).toBeLessThan(
      applyMovement.mock.invocationCallOrder[0],
    );
  });

  it('never increments a reservation after the atomic free-capacity check loses a race', async () => {
    balanceModel.find.mockReturnValue(
      sortedSessionLeanResult([
        {
          _id: balanceId,
          binCode: 'A-01',
          quantity: 1,
          reservedQuantity: 0,
          ownerCode: 'OWN',
        },
      ]),
    );
    balanceModel.findOneAndUpdate.mockReturnValue(leanResult(null));

    const { reserveForOrder } = await import('@/services/wms/reservationService');
    await expect(reserveForOrder({ variantId, quantity: 1 })).rejects.toThrow(
      'ظرفیت رزرو هم‌زمان تغییر کرد',
    );

    expect(balanceModel.findOneAndUpdate).toHaveBeenCalledTimes(3);
    const [filter, update] = balanceModel.findOneAndUpdate.mock.calls[0];
    expect(filter.$expr.$gte[0].$round).toEqual([
      {
        $subtract: [{ $ifNull: ['$quantity', 0] }, { $ifNull: ['$reservedQuantity', 0] }],
      },
      3,
    ]);
    expect(filter.$expr.$gte[1]).toBe(1);
    expect(update).toEqual([
      {
        $set: {
          reservedQuantity: {
            $round: [{ $add: [{ $ifNull: ['$reservedQuantity', 0] }, 1] }, 3],
          },
        },
      },
    ]);
    expect(reservationModel.create).not.toHaveBeenCalled();
    expect(ensureBalanceIndexes).toHaveBeenCalledTimes(1);
    expect(adjustVariantSiteReservation).not.toHaveBeenCalled();
  });

  it('rejects raw or duplicated legacy allocations without a persisted reservation id', async () => {
    const { releaseReservation, shipReservation } =
      await import('@/services/wms/reservationService');
    const duplicateLines = [
      { balanceId, binCode: 'A-01', take: 1 },
      { balanceId, binCode: 'A-01', take: 1 },
    ];

    await expect(releaseReservation({ variantId, reservations: duplicateLines })).rejects.toThrow(
      'reservation_id_required',
    );
    await expect(shipReservation({ variantId, reservations: duplicateLines })).rejects.toThrow(
      'reservation_id_required',
    );
    expect(balanceModel.findOneAndUpdate).not.toHaveBeenCalled();
    expect(adjustVariantSiteReservation).not.toHaveBeenCalled();
  });

  it('rejects duplicate allocations even if a persisted reservation is corrupted', async () => {
    reservationModel.findById.mockReturnValue(
      sessionLeanResult({
        _id: reservationId,
        variantId,
        warehouseCode: 'MAIN',
        status: 'active',
        allocations: [
          { balanceId, binCode: 'A-01', take: 0.5 },
          { balanceId, binCode: 'A-01', take: 0.5 },
        ],
      }),
    );

    const { releaseReservation } = await import('@/services/wms/reservationService');
    await expect(releaseReservation({ variantId, reservationId })).rejects.toThrow(
      'reservation_allocation_duplicate',
    );
    expect(balanceModel.findOneAndUpdate).not.toHaveBeenCalled();
    expect(adjustVariantSiteReservation).not.toHaveBeenCalled();
  });

  it('rejects fractional reservations for unit-tracked variants', async () => {
    assertWmsProductParity.mockResolvedValue({ trackingUnit: 'unit' });

    const { reserveForOrder } = await import('@/services/wms/reservationService');
    await expect(reserveForOrder({ variantId, quantity: 0.5 })).rejects.toThrow('عدد صحیح');
    expect(balanceModel.find).not.toHaveBeenCalled();
    expect(adjustVariantSiteReservation).not.toHaveBeenCalled();
  });
});

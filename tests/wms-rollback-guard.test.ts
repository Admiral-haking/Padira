import mongoose from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const movementId = '507f191e810c19729de860ec';
const movementModel = { findById: vi.fn() };
const reservationModel = { exists: vi.fn() };

vi.mock('@/lib/mongoose', () => ({ connectMongoose: vi.fn().mockResolvedValue(undefined) }));
vi.mock('@/models/catalog/Product', () => ({ default: {} }));
vi.mock('@/models/wms/WmsInventoryBalance', () => ({
  default: {},
  ensureWmsInventoryBalanceIndexes: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('@/models/wms/WmsLocation', () => ({ default: {} }));
vi.mock('@/models/wms/WmsMovement', () => ({
  default: movementModel,
  ensureWmsMovementIndexes: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('@/models/wms/WmsReservation', () => ({
  default: reservationModel,
  ensureWmsReservationIndexes: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('@/services/inventory/variant-inventory-state', () => ({
  adjustVariantBaseQuantity: vi.fn(),
}));

function movementResult(overrides: Record<string, unknown> = {}) {
  return {
    _id: movementId,
    type: 'shipment',
    quantityDelta: -1,
    variantId: '507f1f77bcf86cd799439011',
    warehouseCode: 'MAIN',
    balanceStatus: 'available',
    affectsVariantQuantity: true,
    context: 'standalone',
    ...overrides,
  };
}

function leanResult(value: unknown) {
  return {
    lean: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(value) }),
  };
}

describe('WMS movement rollback guard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    movementModel.findById.mockReturnValue(leanResult(movementResult()));
    reservationModel.exists.mockResolvedValue(null);
    vi.spyOn(mongoose, 'startSession').mockResolvedValue({
      withTransaction: vi.fn(async (work: () => Promise<unknown>) => work()),
      endSession: vi.fn().mockResolvedValue(undefined),
    } as any);
  });

  it('rejects generic rollback for a shipped reservation movement', async () => {
    reservationModel.exists.mockResolvedValue({ _id: 'reservation' });
    const { rollbackMovement } = await import('@/services/wms/inventoryEngine');

    await expect(rollbackMovement(movementId)).rejects.toThrow('فرایند برگشت سفارش');
    expect(reservationModel.exists).toHaveBeenCalledWith({
      status: 'shipped',
      shipmentMovementIds: movementId,
    });
  });

  it('rejects legacy movements without deterministic rollback semantics', async () => {
    movementModel.findById.mockReturnValue(
      leanResult(
        movementResult({
          balanceStatus: undefined,
          affectsVariantQuantity: undefined,
          context: undefined,
        }),
      ),
    );
    const { rollbackMovement } = await import('@/services/wms/inventoryEngine');

    await expect(rollbackMovement(movementId)).rejects.toThrow('حرکت قدیمی');
  });

  it('rejects one-sided rollback of an atomic transfer', async () => {
    movementModel.findById.mockReturnValue(
      leanResult(movementResult({ type: 'adjustment', context: 'transfer' })),
    );
    const { rollbackMovement } = await import('@/services/wms/inventoryEngine');

    await expect(rollbackMovement(movementId)).rejects.toThrow('برگشت تخصصی WMS');
  });

  it('rejects movements that intentionally skipped Product inventory', async () => {
    movementModel.findById.mockReturnValue(
      leanResult(movementResult({ affectsVariantQuantity: false, balanceStatus: 'blocked' })),
    );
    const { rollbackMovement } = await import('@/services/wms/inventoryEngine');

    await expect(rollbackMovement(movementId)).rejects.toThrow('برگشت تخصصی WMS');
  });

  it('rejects generic rollback of workflow-owned inventory state', async () => {
    movementModel.findById.mockReturnValue(
      leanResult(movementResult({ context: 'workflow', type: 'receipt' })),
    );
    const { rollbackMovement } = await import('@/services/wms/inventoryEngine');

    await expect(rollbackMovement(movementId)).rejects.toThrow('برگشت تخصصی WMS');
  });

  it('rejects every movement without a physical bin before touching Product', async () => {
    const { applyMovement } = await import('@/services/wms/inventoryEngine');
    await expect(
      applyMovement({ type: 'adjustment', quantityDelta: 1, variantId: movementId }),
    ).rejects.toThrow('کد مکان انبار');
  });

  it('fails closed for generic shipments until the order-to-WMS bridge exists', async () => {
    const { applyMovement } = await import('@/services/wms/inventoryEngine');
    await expect(
      applyMovement({
        type: 'shipment',
        quantityDelta: -1,
        variantId: movementId,
        binCode: 'A-01',
      }),
    ).rejects.toThrow('ارسال عمومی موجودی');
  });
});

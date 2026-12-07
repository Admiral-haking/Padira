import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WMS_ENABLED } from '@/lib/feature-flags';

const variantId = new Types.ObjectId('507f191e810c19729de860ea');
const reservationId = new Types.ObjectId('507f1f77bcf86cd799439011');

const state = vi.hoisted(() => ({
  /** Bins holding this variant; empty means the variant is not WMS stock. */
  hasBalance: true,
  reserveError: null as Error | null,
  releaseError: null as Error | null,
  shipError: null as Error | null,
  persisted: [] as any[][],
}));

const reserveForOrder = vi.hoisted(() => vi.fn());
const releaseReservation = vi.hoisted(() => vi.fn());
const shipReservation = vi.hoisted(() => vi.fn());

vi.mock('@/services/wms/reservationService', () => ({
  reserveForOrder,
  releaseReservation,
  shipReservation,
}));

vi.mock('@/models/wms/WmsInventoryBalance', () => ({
  default: {
    findOne: vi.fn(() => {
      const chain: any = {};
      chain.session = vi.fn(() => chain);
      chain.lean = vi.fn(() => chain);
      chain.exec = vi.fn(async () => (state.hasBalance ? { _id: new Types.ObjectId() } : null));
      return chain;
    }),
  },
}));

vi.mock('@/models/orders/Invoice', () => ({
  InvoiceModel: {
    updateOne: vi.fn((_filter: any, update: any) => ({
      exec: vi.fn(async () => {
        state.persisted.push(update.$set.fulfilment);
        return { matchedCount: 1 };
      }),
    })),
  },
}));

vi.mock('@/observability/error-log', () => ({ logErrorLater: vi.fn() }));

function invoice(fulfilment?: any[]) {
  return {
    _id: new Types.ObjectId(),
    number: 'INV-1001',
    ...(fulfilment ? { fulfilment } : {}),
  } as any;
}

const line = { variantId, delta: 2 };

describe.skipIf(!WMS_ENABLED)('invoice warehouse fulfilment', () => {
  beforeEach(() => {
    state.hasBalance = true;
    state.reserveError = null;
    state.releaseError = null;
    state.shipError = null;
    state.persisted.length = 0;
    vi.clearAllMocks();
    reserveForOrder.mockImplementation(async () => {
      if (state.reserveError) throw state.reserveError;
      return { reservationId: String(reservationId), warehouseCode: 'MAIN', status: 'active' };
    });
    releaseReservation.mockImplementation(async () => {
      if (state.releaseError) throw state.releaseError;
      return { reservationId: String(reservationId), status: 'released' };
    });
    shipReservation.mockImplementation(async () => {
      if (state.shipError) throw state.shipError;
      return { reservationId: String(reservationId), status: 'shipped' };
    });
  });

  it('holds a warehouse-backed line instead of deducting the catalog', async () => {
    const { holdInvoiceLineInWarehouse } = await import('@/services/orders/invoice-fulfilment');
    const doc = invoice();

    await expect(holdInvoiceLineInWarehouse(doc, line)).resolves.toBe(true);

    expect(reserveForOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        variantId: String(variantId),
        quantity: 2,
        idempotencyKey: `invoice:INV-1001:${String(variantId)}:reserve:0`,
      }),
    );
    expect(state.persisted.at(-1)).toEqual([
      expect.objectContaining({ quantity: 2, warehouseCode: 'MAIN', reservationId }),
    ]);
  });

  it('takes a fresh hold when a cancelled order is revived', async () => {
    const { holdInvoiceLineInWarehouse } = await import('@/services/orders/invoice-fulfilment');
    const doc = invoice([{ variantId, quantity: 2, reservationId, releasedAt: new Date() }]);

    await expect(holdInvoiceLineInWarehouse(doc, line)).resolves.toBe(true);

    // A spent hold must not be resurrected by reusing its idempotency key.
    expect(reserveForOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        idempotencyKey: `invoice:INV-1001:${String(variantId)}:reserve:1`,
      }),
    );
    expect(state.persisted.at(-1)).toHaveLength(2);
  });

  it('refuses to record a hold the warehouse did not actually open', async () => {
    reserveForOrder.mockResolvedValue({
      reservationId: String(reservationId),
      warehouseCode: 'MAIN',
      status: 'released',
    });
    const { holdInvoiceLineInWarehouse } = await import('@/services/orders/invoice-fulfilment');

    await expect(holdInvoiceLineInWarehouse(invoice(), line)).resolves.toBe(false);
    expect(state.persisted).toHaveLength(0);
  });

  it('never reaches the warehouse for a variant that sits in no bin', async () => {
    state.hasBalance = false;
    const { holdInvoiceLineInWarehouse } = await import('@/services/orders/invoice-fulfilment');

    await expect(holdInvoiceLineInWarehouse(invoice(), line)).resolves.toBe(false);

    expect(reserveForOrder).not.toHaveBeenCalled();
  });

  it('falls back to a catalog deduction rather than failing a sale', async () => {
    // What a drifted warehouse actually throws: parity refused the hold.
    state.reserveError = new Error('wms_order_bridge_required');
    const { holdInvoiceLineInWarehouse } = await import('@/services/orders/invoice-fulfilment');

    await expect(holdInvoiceLineInWarehouse(invoice(), line)).resolves.toBe(false);

    expect(state.persisted).toHaveLength(0);
  });

  it('treats an existing open hold as already held', async () => {
    const { holdInvoiceLineInWarehouse } = await import('@/services/orders/invoice-fulfilment');
    const doc = invoice([{ variantId, quantity: 2, reservationId }]);

    await expect(holdInvoiceLineInWarehouse(doc, line)).resolves.toBe(true);

    expect(reserveForOrder).not.toHaveBeenCalled();
  });

  it('releases a cancelled hold instead of restoring catalog stock', async () => {
    const { releaseInvoiceLineInWarehouse } = await import('@/services/orders/invoice-fulfilment');
    const doc = invoice([{ variantId, quantity: 2, reservationId, warehouseCode: 'MAIN' }]);

    await expect(releaseInvoiceLineInWarehouse(doc, line)).resolves.toBe(true);

    expect(releaseReservation).toHaveBeenCalledWith(
      expect.objectContaining({ reservationId: String(reservationId), warehouseCode: 'MAIN' }),
    );
    expect(state.persisted.at(-1)?.[0].releasedAt).toBeInstanceOf(Date);
  });

  it('leaves a line that was never held to the catalog restore path', async () => {
    const { releaseInvoiceLineInWarehouse } = await import('@/services/orders/invoice-fulfilment');

    await expect(releaseInvoiceLineInWarehouse(invoice(), line)).resolves.toBe(false);

    expect(releaseReservation).not.toHaveBeenCalled();
  });

  it('does not re-release a hold that already shipped', async () => {
    const { releaseInvoiceLineInWarehouse } = await import('@/services/orders/invoice-fulfilment');
    const doc = invoice([{ variantId, quantity: 2, reservationId, shippedAt: new Date() }]);

    // The units are gone, not held — the catalog restore is the right undo.
    await expect(releaseInvoiceLineInWarehouse(doc, line)).resolves.toBe(false);
    expect(releaseReservation).not.toHaveBeenCalled();
  });

  it('does not invent catalog units when releasing a hold fails', async () => {
    state.releaseError = new Error('رزرو مکان A-01 برای آزادسازی کافی نیست.');
    const { releaseInvoiceLineInWarehouse } = await import('@/services/orders/invoice-fulfilment');
    const doc = invoice([{ variantId, quantity: 2, reservationId }]);

    // Reporting false would send the caller off to restore stock that was never
    // deducted; the hold stays open instead.
    await expect(releaseInvoiceLineInWarehouse(doc, line)).resolves.toBe(true);
    expect(state.persisted).toHaveLength(0);
  });

  it('settles every open hold when the order is posted, once', async () => {
    const { shipInvoiceHolds } = await import('@/services/orders/invoice-fulfilment');
    const doc = invoice([{ variantId, quantity: 2, reservationId, warehouseCode: 'MAIN' }]);

    await expect(shipInvoiceHolds(doc)).resolves.toEqual({ shipped: 1, failed: 0 });
    expect(shipReservation).toHaveBeenCalledTimes(1);
    expect(state.persisted.at(-1)?.[0].shippedAt).toBeInstanceOf(Date);

    // The invoice now carries a shipped hold, so posting again settles nothing.
    await expect(shipInvoiceHolds(doc)).resolves.toEqual({ shipped: 0, failed: 0 });
    expect(shipReservation).toHaveBeenCalledTimes(1);
  });

  it('reports a shipment it could not settle instead of marking it shipped', async () => {
    state.shipError = new Error('رزرو یا موجودی مکان A-01 برای ارسال کافی نیست.');
    const { shipInvoiceHolds } = await import('@/services/orders/invoice-fulfilment');
    const doc = invoice([{ variantId, quantity: 2, reservationId }]);

    await expect(shipInvoiceHolds(doc)).resolves.toEqual({ shipped: 0, failed: 1 });
    expect(state.persisted).toHaveLength(0);
  });

  it('has nothing to settle for an order with no holds', async () => {
    const { shipInvoiceHolds } = await import('@/services/orders/invoice-fulfilment');

    await expect(shipInvoiceHolds(invoice())).resolves.toEqual({ shipped: 0, failed: 0 });
    expect(shipReservation).not.toHaveBeenCalled();
  });
});

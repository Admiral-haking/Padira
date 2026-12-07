import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const productId = new Types.ObjectId('507f1f77bcf86cd799439011');
const variantId = new Types.ObjectId('507f191e810c19729de860ea');

type Balance = {
  _id: Types.ObjectId;
  variantId: Types.ObjectId;
  warehouseCode: string;
  binCode: string;
  quantity: number;
  reservedQuantity: number;
  lotNo: string | null;
  serialNo: string | null;
  ownerCode: string;
  status: string;
  expiresAt: Date | null;
};

const state = vi.hoisted(() => ({
  balances: [] as any[],
  movements: [] as any[],
}));

function query<T>(value: () => T | Promise<T>) {
  const chain: any = {};
  chain.sort = vi.fn(() => chain);
  chain.session = vi.fn(() => chain);
  chain.lean = vi.fn(() => chain);
  chain.exec = vi.fn(() => Promise.resolve(value()));
  return chain;
}

function matchesIdentity(balance: any, filter: Record<string, any>) {
  return (
    balance.warehouseCode === filter.warehouseCode &&
    balance.binCode === filter.binCode &&
    String(balance.variantId) === String(filter.variantId) &&
    (balance.lotNo ?? null) === (filter.lotNo ?? null) &&
    (balance.serialNo ?? null) === (filter.serialNo ?? null) &&
    (balance.ownerCode ?? 'OWN') === (filter.ownerCode ?? 'OWN') &&
    balance.status === filter.status
  );
}

vi.mock('@/models/wms/WmsInventoryBalance', () => ({
  default: {
    find: vi.fn(() =>
      query(() =>
        state.balances
          .filter((row) => row.status === 'available' && row.quantity > 0)
          .sort(
            (left, right) =>
              (left.expiresAt?.getTime() ?? Infinity) - (right.expiresAt?.getTime() ?? Infinity),
          ),
      ),
    ),
    findOneAndUpdate: vi.fn((filter: any, pipeline: any, options: any) =>
      query(() => {
        // Consumption path: matched by _id with a free-stock guard.
        if (filter._id) {
          const balance = state.balances.find((row) => String(row._id) === String(filter._id));
          if (!balance) return null;
          const take = filter.$expr.$gte[1];
          if (balance.quantity - balance.reservedQuantity < take) return null;
          balance.quantity = Number((balance.quantity - take).toFixed(3));
          return balance;
        }
        // Return path: upsert by bin identity.
        const existing = state.balances.find((row) => matchesIdentity(row, filter));
        const give = pipeline[0].$set.quantity.$round[0].$add[1];
        if (existing) {
          existing.quantity = Number((existing.quantity + give).toFixed(3));
          return existing;
        }
        if (!options?.upsert) return null;
        const created = {
          _id: new Types.ObjectId(),
          ...filter,
          quantity: give,
          reservedQuantity: 0,
          expiresAt: null,
        };
        state.balances.push(created);
        return created;
      }),
    ),
  },
}));

vi.mock('@/models/wms/WmsMovement', () => ({
  default: {
    find: vi.fn((filter: any) =>
      query(() =>
        state.movements
          .filter(
            (row) =>
              row.context === filter.context &&
              row.metadata?.orderReference === filter['metadata.orderReference'],
          )
          .slice()
          .reverse(),
      ),
    ),
    create: vi.fn(async ([movement]: any[]) => {
      const created = { ...movement, _id: new Types.ObjectId() };
      state.movements.push(created);
      return [created];
    }),
  },
}));

vi.mock('@/models/catalog/Product', () => ({
  default: {
    findOne: vi.fn(() =>
      query(() => ({
        _id: productId,
        variants: [{ sku: 'SKU-1', barcode: 'BC-1', inventory: { quantity: 7 } }],
      })),
    ),
  },
}));

function balance(binCode: string, quantity: number, expiresAt: Date | null): Balance {
  return {
    _id: new Types.ObjectId(),
    variantId,
    warehouseCode: 'MAIN',
    binCode,
    quantity,
    reservedQuantity: 0,
    lotNo: null,
    serialNo: null,
    ownerCode: 'OWN',
    status: 'available',
    expiresAt,
  };
}

const session = {} as any;
const orderLine = {
  variantId,
  channel: 'digikala' as const,
  orderKey: 'vendor-1:900:line-1',
  session,
};

describe('WMS order stock bridge', () => {
  beforeEach(() => {
    state.balances.length = 0;
    state.movements.length = 0;
    vi.clearAllMocks();
  });

  it('skips a variant that sits in no bin instead of inventing warehouse stock', async () => {
    const { consumeWmsStockForOrder } = await import('@/services/wms/orderStockBridge');

    const result = await consumeWmsStockForOrder({ ...orderLine, quantity: 2 });

    expect(result.managed).toBe(false);
    expect(state.movements).toHaveLength(0);
  });

  it('consumes earliest-expiry bins first and records a movement per bin', async () => {
    state.balances.push(
      balance('A-01', 2, new Date('2027-01-01')),
      balance('B-02', 5, new Date('2026-01-01')),
    );
    const { consumeWmsStockForOrder } = await import('@/services/wms/orderStockBridge');

    const result = await consumeWmsStockForOrder({ ...orderLine, quantity: 3 });

    expect(result).toMatchObject({ managed: true, appliedQuantity: 3, shortfallQuantity: 0 });
    expect(result.allocations.map((item) => [item.binCode, item.quantity])).toEqual([['B-02', 3]]);
    expect(state.balances.map((row) => [row.binCode, row.quantity])).toEqual([
      ['A-01', 2],
      ['B-02', 2],
    ]);
    expect(state.movements).toHaveLength(1);
    expect(state.movements[0]).toMatchObject({
      type: 'shipment',
      context: 'order-fulfilment',
      quantityDelta: -3,
      // The order ledger owns the sellable quantity; this row only moves the bin.
      affectsVariantQuantity: false,
    });
  });

  it('spreads a sale across bins and reports what the floor could not cover', async () => {
    state.balances.push(
      balance('B-02', 1, new Date('2026-01-01')),
      balance('A-01', 1, new Date('2027-01-01')),
    );
    const { consumeWmsStockForOrder } = await import('@/services/wms/orderStockBridge');

    const result = await consumeWmsStockForOrder({ ...orderLine, quantity: 5 });

    expect(result).toMatchObject({ managed: true, appliedQuantity: 2, shortfallQuantity: 3 });
    expect(state.balances.every((row) => row.quantity === 0)).toBe(true);
  });

  it('leaves units another order already reserved alone', async () => {
    const held = balance('A-01', 4, null);
    held.reservedQuantity = 3;
    state.balances.push(held);
    const { consumeWmsStockForOrder } = await import('@/services/wms/orderStockBridge');

    const result = await consumeWmsStockForOrder({ ...orderLine, quantity: 4 });

    expect(result).toMatchObject({ appliedQuantity: 1, shortfallQuantity: 3 });
    expect(held.quantity).toBe(3);
  });

  it('returns cancelled units to the exact bins they left, and never more', async () => {
    state.balances.push(
      balance('B-02', 1, new Date('2026-01-01')),
      balance('A-01', 4, new Date('2027-01-01')),
    );
    const { consumeWmsStockForOrder, returnWmsStockForOrder } =
      await import('@/services/wms/orderStockBridge');

    await consumeWmsStockForOrder({ ...orderLine, quantity: 3 });
    expect(state.balances.map((row) => [row.binCode, row.quantity])).toEqual([
      ['B-02', 0],
      ['A-01', 2],
    ]);

    const returned = await returnWmsStockForOrder({ ...orderLine, quantity: 3 });

    expect(returned).toMatchObject({ managed: true, appliedQuantity: 3, shortfallQuantity: 0 });
    expect(state.balances.map((row) => [row.binCode, row.quantity])).toEqual([
      ['B-02', 1],
      ['A-01', 4],
    ]);

    // A second cancellation of the same line has nothing left to give back.
    const again = await returnWmsStockForOrder({ ...orderLine, quantity: 3 });
    expect(again.appliedQuantity).toBe(0);
    expect(state.balances.map((row) => [row.binCode, row.quantity])).toEqual([
      ['B-02', 1],
      ['A-01', 4],
    ]);
  });

  it('has nothing to return for an order that never consumed a bin', async () => {
    state.balances.push(balance('A-01', 4, null));
    const { returnWmsStockForOrder } = await import('@/services/wms/orderStockBridge');

    const result = await returnWmsStockForOrder({ ...orderLine, quantity: 2 });

    expect(result.managed).toBe(false);
    expect(state.balances[0].quantity).toBe(4);
  });
});

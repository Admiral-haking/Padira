import { beforeEach, describe, expect, it, vi } from 'vitest';

const updateOneMock = vi.fn();
const findOneMock = vi.fn();

vi.mock('@/models/catalog/Product', () => ({
  default: {
    updateOne: updateOneMock,
    findOne: findOneMock,
  },
}));

function mockLeanResult(value: unknown) {
  return {
    session: vi.fn().mockReturnValue({
      lean: vi.fn().mockResolvedValue(value),
    }),
  };
}

describe('variant inventory state service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects negative base adjustments when the atomic update does not match', async () => {
    updateOneMock.mockReturnValue({
      exec: vi.fn().mockResolvedValue({ matchedCount: 0 }),
    });

    const { adjustVariantBaseQuantity } =
      await import('@/services/inventory/variant-inventory-state');

    await expect(adjustVariantBaseQuantity('507f1f77bcf86cd799439011', -2)).rejects.toThrow(
      'insufficient_base_inventory',
    );
  });

  it('checks the reservation-adjusted sellable amount for storefront deductions', async () => {
    updateOneMock.mockReturnValue({
      exec: vi.fn().mockResolvedValue({ matchedCount: 0 }),
    });

    const { adjustVariantBaseQuantity } =
      await import('@/services/inventory/variant-inventory-state');

    await expect(
      adjustVariantBaseQuantity('507f1f77bcf86cd799439011', -11, {
        enforceSellable: true,
      }),
    ).rejects.toThrow('insufficient_sellable_inventory');

    const [filter] = updateOneMock.mock.calls[0];
    expect(JSON.stringify(filter)).toContain('inventory.reservations.digikala');
    expect(JSON.stringify(filter)).toContain('inventory.reservations.site');
  });

  it('enforces the same atomic reservation floor for WMS physical deductions', async () => {
    updateOneMock.mockReturnValue({
      exec: vi.fn().mockResolvedValue({ matchedCount: 0 }),
    });

    const { adjustVariantBaseQuantity } =
      await import('@/services/inventory/variant-inventory-state');

    await expect(
      adjustVariantBaseQuantity('507f1f77bcf86cd799439011', -3, {
        enforceReservationFloor: true,
      }),
    ).rejects.toThrow('insufficient_reservation_floor');

    const [filter] = updateOneMock.mock.calls[0];
    const serialized = JSON.stringify(filter);
    expect(serialized).toContain('inventory.reservations.site');
    expect(serialized).toContain('inventory.reservations.digikala');
    expect(serialized).toContain('$round');
  });

  it('recomputes sellable stock after setting Digikala reservation absolutely', async () => {
    updateOneMock.mockReturnValue({
      exec: vi.fn().mockResolvedValue({ matchedCount: 1 }),
    });
    findOneMock.mockReturnValue(
      mockLeanResult({
        variants: [
          {
            inventory: {
              baseQuantity: 25,
              quantity: 19,
              reservations: {
                digikala: 6,
                site: 0,
                snapp: 0,
                basalaam: 0,
              },
            },
          },
        ],
      }),
    );

    const { setVariantDigikalaReservation } =
      await import('@/services/inventory/variant-inventory-state');

    await expect(setVariantDigikalaReservation('507f1f77bcf86cd799439011', 6)).resolves.toBe(19);
    expect(updateOneMock).toHaveBeenCalledTimes(1);
  });

  it('preserves a fractional base adjustment instead of truncating it', async () => {
    updateOneMock.mockReturnValue({
      exec: vi.fn().mockResolvedValue({ matchedCount: 1 }),
    });
    findOneMock.mockReturnValue(
      mockLeanResult({
        variants: [
          {
            inventory: {
              baseQuantity: 4.5,
              quantity: 4.5,
              reservations: {},
            },
          },
        ],
      }),
    );

    const { adjustVariantBaseQuantity } =
      await import('@/services/inventory/variant-inventory-state');

    await expect(adjustVariantBaseQuantity('507f1f77bcf86cd799439011', -0.5)).resolves.toBe(4.5);
    expect(JSON.stringify(updateOneMock.mock.calls[0]?.[1])).toContain('-0.5');
  });

  it('rejects a non-zero delta below supported precision', async () => {
    const { adjustVariantBaseQuantity } =
      await import('@/services/inventory/variant-inventory-state');

    await expect(adjustVariantBaseQuantity('507f1f77bcf86cd799439011', -0.0001)).rejects.toThrow(
      'inventory_delta_below_precision',
    );
    expect(updateOneMock).not.toHaveBeenCalled();
  });

  it('rejects deltas with more than three decimal places', async () => {
    const { adjustVariantBaseQuantity } =
      await import('@/services/inventory/variant-inventory-state');

    await expect(adjustVariantBaseQuantity('507f1f77bcf86cd799439011', -0.1234)).rejects.toThrow(
      'inventory_delta_precision_exceeded',
    );
    expect(updateOneMock).not.toHaveBeenCalled();
  });

  it('guards site reservation increases by derived sellable inventory', async () => {
    updateOneMock.mockReturnValue({
      exec: vi.fn().mockResolvedValue({ matchedCount: 0 }),
    });

    const { adjustVariantSiteReservation } =
      await import('@/services/inventory/variant-inventory-state');

    await expect(adjustVariantSiteReservation('507f1f77bcf86cd799439011', 2.5)).rejects.toThrow(
      'insufficient_sellable_inventory',
    );
    const [filter] = updateOneMock.mock.calls[0];
    expect(JSON.stringify(filter)).toContain('inventory.reservations.site');
    expect(JSON.stringify(filter)).toContain('inventory.reservations.digikala');
    expect(JSON.stringify(filter)).toContain('2.5');
    expect(JSON.stringify(filter)).toContain('$round');
  });

  it('guards site reservation releases from going below zero', async () => {
    updateOneMock.mockReturnValue({
      exec: vi.fn().mockResolvedValue({ matchedCount: 0 }),
    });

    const { adjustVariantSiteReservation } =
      await import('@/services/inventory/variant-inventory-state');

    await expect(adjustVariantSiteReservation('507f1f77bcf86cd799439011', -0.5)).rejects.toThrow(
      'insufficient_site_reservation',
    );
  });

  it('rounds the atomic capacity predicate before comparing decimal stock', async () => {
    updateOneMock.mockReturnValue({
      exec: vi.fn().mockResolvedValue({ matchedCount: 0 }),
    });

    const { adjustVariantSiteReservation } =
      await import('@/services/inventory/variant-inventory-state');
    await expect(adjustVariantSiteReservation('507f1f77bcf86cd799439011', 0.2)).rejects.toThrow(
      'insufficient_sellable_inventory',
    );

    const [filter] = updateOneMock.mock.calls[0];
    expect(JSON.stringify(filter)).toContain('"$round"');
    expect(JSON.stringify(filter)).toContain('0.2');
  });

  it('recomputes available quantity after a fractional site reservation change', async () => {
    updateOneMock.mockReturnValue({
      exec: vi.fn().mockResolvedValue({ matchedCount: 1 }),
    });
    findOneMock.mockReturnValue(
      mockLeanResult({
        variants: [
          {
            inventory: {
              baseQuantity: 10,
              quantity: 7.5,
              reservations: { site: 1.5, digikala: 1, snapp: 0, basalaam: 0 },
            },
          },
        ],
      }),
    );

    const { adjustVariantSiteReservation } =
      await import('@/services/inventory/variant-inventory-state');

    await expect(adjustVariantSiteReservation('507f1f77bcf86cd799439011', 0.5)).resolves.toBe(7.5);
    expect(JSON.stringify(updateOneMock.mock.calls[0]?.[1])).toContain('$round');
  });

  it('rejects a base set when a concurrent reservation moves above the requested floor', async () => {
    updateOneMock.mockReturnValue({
      exec: vi.fn().mockResolvedValue({ matchedCount: 0 }),
    });

    const { setVariantBaseQuantity } = await import('@/services/inventory/variant-inventory-state');

    await expect(
      setVariantBaseQuantity('507f1f77bcf86cd799439011', 5, {
        enforceReservationFloor: true,
      }),
    ).rejects.toThrow(
      'موجودی اصلی نمی‌تواند کمتر از مجموع رزرو فعال باشد؛ رزروها هم‌زمان تغییر کرده‌اند.',
    );

    const [filter] = updateOneMock.mock.calls[0];
    const serializedFilter = JSON.stringify(filter);
    expect(serializedFilter).toContain('inventory.reservations.site');
    expect(serializedFilter).toContain('inventory.reservations.digikala');
    expect(serializedFilter).toContain('inventory.reservations.snapp');
    expect(serializedFilter).toContain('inventory.reservations.basalaam');
    expect(serializedFilter).toContain('$round');
    expect(findOneMock).not.toHaveBeenCalled();
  });
});

import { describe, expect, it } from 'vitest';
import { shouldLoadShopSpecificOptions } from '@/views/admin/orders/components/tapin-options-state';

describe('Tapin shop-scoped options guard', () => {
  it('reloads options when the selected shop has not been loaded yet', () => {
    expect(shouldLoadShopSpecificOptions('shop-1', null, true)).toBe(true);
  });

  it('does not reload options for the shop already loaded', () => {
    expect(shouldLoadShopSpecificOptions('shop-1', 'shop-1', true)).toBe(false);
  });

  it('waits until the initial options response exists and a shop is selected', () => {
    expect(shouldLoadShopSpecificOptions('', null, true)).toBe(false);
    expect(shouldLoadShopSpecificOptions('shop-1', null, false)).toBe(false);
  });
});

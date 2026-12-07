import { describe, expect, it } from 'vitest';
import { normalizeMarketplaceCategoryTheme } from '../src/views/admin/marketplace-product-creation/product-creation-context';

describe('marketplace product creation context', () => {
  it('exposes only supported category themes', () => {
    expect(normalizeMarketplaceCategoryTheme('colored')).toBe('colored');
    expect(normalizeMarketplaceCategoryTheme('sized')).toBe('sized');
    expect(normalizeMarketplaceCategoryTheme('unknown')).toBe('no_color_no_size');
  });
});

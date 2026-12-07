import type { MarketplaceCategoryTheme } from './product-creation-contract';

export function normalizeMarketplaceCategoryTheme(value: unknown): MarketplaceCategoryTheme {
  return value === 'colored' || value === 'sized' ? value : 'no_color_no_size';
}

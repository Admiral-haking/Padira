import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const primitiveSource = readFileSync('src/components/storefront/storefront-primitives.tsx', 'utf8');
const cardSource = readFileSync('src/components/product/card.product-card-view.tsx', 'utf8');
const mobileNavSource = readFileSync('src/layout/core/mobile-bottom-nav.client.tsx', 'utf8');
const railSource = readFileSync('src/components/product/recently-viewed.tsx', 'utf8');

describe('storefront UX contract', () => {
  it('provides shared storefront primitives', () => {
    for (const name of [
      'StorefrontHeader',
      'CategoryNav',
      'PriceBlock',
      'AvailabilityBadge',
      'ProductGallery',
      'SectionHeader',
      'StorefrontEmptyState',
    ])
      expect(primitiveSource).toContain(name);
  });
  it('keeps product card information accessible', () => {
    expect(cardSource).toContain('alt={title}');
    expect(cardSource).toContain('ناموجود');
    expect(cardSource).toContain('minHeight');
  });
  it('includes keyboard focus and reduced-motion contracts', () => {
    expect(primitiveSource).toContain('focus-visible');
    expect(primitiveSource).toContain('prefers-reduced-motion');
    expect(primitiveSource).toContain('minHeight: 44');
  });
  it('keeps interactive storefront controls at the touch target minimum', () => {
    expect(mobileNavSource).toContain('width: 44');
    expect(mobileNavSource).toContain('height: 44');
    expect(railSource).toContain('width: 44');
    expect(railSource).toContain('height: 44');
  });
});

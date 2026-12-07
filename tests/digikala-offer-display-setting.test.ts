import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SHOW_DIGIKALA_OFFER_ON_PRODUCT_CARDS,
  resolveShowDigikalaOfferOnProductCards,
} from '@/components/product/card.shared';

describe('Digikala product-card display setting', () => {
  it('keeps the existing display behaviour unless an administrator explicitly disables it', () => {
    expect(DEFAULT_SHOW_DIGIKALA_OFFER_ON_PRODUCT_CARDS).toBe(true);
    expect(resolveShowDigikalaOfferOnProductCards(undefined)).toBe(true);
    expect(resolveShowDigikalaOfferOnProductCards(null)).toBe(true);
    expect(resolveShowDigikalaOfferOnProductCards('unexpected')).toBe(true);
  });

  it('supports persisted boolean and legacy string values without treating truthy strings as enabled', () => {
    expect(resolveShowDigikalaOfferOnProductCards(true)).toBe(true);
    expect(resolveShowDigikalaOfferOnProductCards(false)).toBe(false);
    expect(resolveShowDigikalaOfferOnProductCards(' true ')).toBe(true);
    expect(resolveShowDigikalaOfferOnProductCards(' false ')).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { resolveColorSwatch } from '@/components/product/card.shared';

describe('color swatch resolution', () => {
  it('keeps database hex and CSS values authoritative', () => {
    expect(resolveColorSwatch('#12abef')).toBe('#12abef');
    expect(resolveColorSwatch('rgb(1, 2, 3)')).toBe('rgb(1 2 3)');
  });

  it('maps common database color names instead of hashing them', () => {
    expect(resolveColorSwatch('مشکی')).toBe('#000000');
    expect(resolveColorSwatch('قرمز')).toBe('#D32F2F');
    expect(resolveColorSwatch({ name: 'navyblue' })).toBe('#14213D');
  });
});

import { describe, expect, it } from 'vitest';
import {
  normalizeSupplierCode,
  resolveUniqueSupplierVariant,
} from '@/services/digikala/variant-lookup';

describe('Digikala supplier variant lookup', () => {
  it('returns the only exact supplier-code match', () => {
    const match = resolveUniqueSupplierVariant(
      [
        { supplier_code: 'A-1', id: 1 },
        { supplier_code: 'B-2', id: 2 },
      ],
      ' A-1 ',
    );
    expect(match).toEqual({ match: { supplier_code: 'A-1', id: 1 }, ambiguous: false });
  });

  it('blocks duplicate supplier-code matches instead of choosing the first row', () => {
    const result = resolveUniqueSupplierVariant(
      [
        { supplier_code: 'A-1', id: 1 },
        { supplier_code: 'A-1', id: 2 },
      ],
      'A-1',
    );
    expect(result).toEqual({ match: undefined, ambiguous: true });
  });

  it('accepts seller-code aliases returned by the marketplace', () => {
    expect(
      resolveUniqueSupplierVariant([{ seller_code: '007-000100', id: 1 }], '007-000100'),
    ).toEqual({
      match: { seller_code: '007-000100', id: 1 },
      ambiguous: false,
    });
    expect(
      resolveUniqueSupplierVariant([{ seller: { code: '007-000100' }, id: 2 }], '007-000100'),
    ).toEqual({
      match: { seller: { code: '007-000100' }, id: 2 },
      ambiguous: false,
    });
  });

  it('matches nested seller codes with Persian digits and formatting marks', () => {
    const row = { seller: { supplier_code: '۰07-000100\u200c' }, id: 3 };
    expect(resolveUniqueSupplierVariant([row], '007-000100')).toEqual({
      match: row,
      ambiguous: false,
    });
    expect(normalizeSupplierCode(' 007 - 000100 ')).toBe('007-000100');
  });
});

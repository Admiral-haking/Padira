import { describe, expect, it } from 'vitest';
import {
  buildBulkAttributePatch,
  buildBulkDiscount,
  buildBulkPrice,
} from '../src/views/admin/catalog/variants/variants-bulk-payload';

describe('variant bulk payload builders', () => {
  it('normalizes a multi-value attribute patch without empty values', () => {
    expect(
      buildBulkAttributePatch({ key: ' color ', value: 'قرمز، , آبی', multiple: true }),
    ).toEqual({
      key: 'color',
      value: ['قرمز', 'آبی'],
    });
  });

  it('omits rounding for fixed prices and keeps target metadata', () => {
    expect(
      buildBulkPrice({ targets: ['site'], mode: 'set', value: 120000, roundTo: 1000 }),
    ).toEqual({
      targets: ['site'],
      mode: 'set',
      value: 120000,
    });
  });

  it('builds discount payload with only supplied optional fields', () => {
    expect(
      buildBulkDiscount({
        targets: ['site', 'dgk'],
        percent: 15,
        finalPrice: undefined,
        roundTo: 1000,
        label: 'فروش ویژه',
        startsAt: '1405-01-01',
        endsAt: '1405-01-10',
      }),
    ).toEqual({
      targets: ['site', 'dgk'],
      percent: 15,
      roundTo: 1000,
      label: 'فروش ویژه',
      startsAt: '1405-01-01',
      endsAt: '1405-01-10',
    });
  });
});

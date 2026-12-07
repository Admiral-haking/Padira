import { describe, expect, it } from 'vitest';
import { mapGeneratedCategoryIds } from '@/views/admin/digikala/components/variant-helpers';

describe('Digikala import category normalization', () => {
  it('does not throw when marketplace category fields are missing', () => {
    expect(
      mapGeneratedCategoryIds('شال', [
        { id: '1', name: undefined, path: undefined },
        { id: '2', name: 'شال و روسری' },
      ]),
    ).toEqual(['2']);
  });

  it('maps ids, names, paths and removes duplicate matches', () => {
    expect(
      mapGeneratedCategoryIds(['1', 'پوشاک', 'پوشاک'], [{ id: '1', name: 'لباس', path: 'پوشاک' }]),
    ).toEqual(['1']);
  });
});

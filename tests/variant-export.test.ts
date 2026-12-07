import { describe, expect, it } from 'vitest';
import { buildVariantExportUrl } from '../src/views/admin/catalog/variants/variant-export';

describe('variant export urls', () => {
  it('encodes selected ids for the default export', () => {
    expect(buildVariantExportUrl(['a/b', '۲'])).toBe(
      '/api/admin/catalog/variants/bulk?ids=a%2Fb%2C%DB%B2',
    );
  });

  it('adds the xlsx format without changing the selected ids', () => {
    expect(buildVariantExportUrl(['one', 'two'], 'xlsx')).toBe(
      '/api/admin/catalog/variants/bulk?ids=one%2Ctwo&format=xlsx',
    );
  });
});

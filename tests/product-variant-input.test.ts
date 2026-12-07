import { describe, expect, it } from 'vitest';
import { prepareAppendedVariant } from '../src/views/admin/catalog/products/components/product-variant-input';
import { moveMediaIdToPrimary } from '../src/views/admin/catalog/products/components/product-media-order';

describe('prepareAppendedVariant', () => {
  it('removes database identity and supplies the default weight without mutating input', () => {
    const source = { _id: 'existing', attributeValues: { color: 'black' } };
    expect(prepareAppendedVariant(source)).toEqual({
      attributeValues: { color: 'black', weightGrams: 313 },
    });
    expect(source).toEqual({ _id: 'existing', attributeValues: { color: 'black' } });
  });

  it('handles an absent variant', () => {
    expect(prepareAppendedVariant(undefined)).toBeNull();
  });

  it('moves an existing media id to the front and ignores duplicates', () => {
    expect(moveMediaIdToPrimary(['a', 'b', 'a'], 'b')).toEqual(['b', 'a']);
    expect(moveMediaIdToPrimary(undefined, 'b')).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import { parseAIFormValue } from '../src/views/admin/catalog/products/components/product-form-value';

describe('parseAIFormValue', () => {
  it('parses JSON strings and preserves plain text', () => {
    expect(parseAIFormValue('{"stock":2}')).toEqual({ stock: 2 });
    expect(parseAIFormValue('plain text')).toBe('plain text');
    expect(parseAIFormValue(2)).toBe(2);
  });
});

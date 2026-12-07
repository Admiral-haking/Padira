import { describe, expect, it } from 'vitest';
import {
  normalizeAttributeResponse,
  normalizeColorValueResponse,
  normalizeProductTypeUpdatePayload,
} from '@/views/admin/catalog/products/product-normalizers';

describe('AI product type color normalization', () => {
  it('converts Persian color keys and textual swatches to database-safe values', () => {
    const result = normalizeProductTypeUpdatePayload({
      name: 'کفش',
      attributes: [
        {
          key: 'color',
          label: 'رنگ',
          kind: 'color',
          values: [
            { key: 'مشکی مات', name: 'مشکی مات', swatches: ['مشکی'] },
            { name: 'سفید و آبی', swatches: ['#fff', 'آبی'] },
          ],
        },
      ],
    });

    const values = result.attributes?.[0]?.values ?? [];
    expect(values).toHaveLength(2);
    expect(values[0].key).toBe('meshki-mat');
    expect(values[0].swatches).toEqual(['#000000']);
    expect(values[1].key).toBe('sefid-o-abi');
    expect(values[1].swatches).toEqual(['#FFFFFF', '#1976D2']);
  });

  it('derives a stable swatch when a legacy color has no swatch', () => {
    const first = normalizeColorValueResponse({ name: 'کرم' });
    const second = normalizeColorValueResponse({ name: 'کرم' });
    expect(first?.swatches).toHaveLength(1);
    expect(first?.swatches[0]).toMatch(/^#[0-9A-F]{6}$/);
    expect(second?.swatches).toEqual(first?.swatches);
  });

  it('rejects empty or non-object color values without throwing', () => {
    expect(normalizeColorValueResponse(null)).toBeNull();
    expect(normalizeColorValueResponse({ name: '' })).toBeNull();
    expect(normalizeColorValueResponse({ key: 'meshki' })).toBeNull();
  });

  it('normalizes unsupported attribute kinds to text', () => {
    const result = normalizeAttributeResponse({ key: 'material', label: 'جنس', kind: 'unknown' });
    expect(result?.kind).toBe('text');
  });

  it('drops malformed color values while preserving valid ones', () => {
    const result = normalizeAttributeResponse({
      key: 'color',
      label: 'رنگ',
      kind: 'color',
      values: [{ name: 'مشکی' }, null, { name: '' }],
    });
    expect(result?.values?.map((value) => value.name)).toEqual(['مشکی']);
  });

  it('merges duplicate color keys before product type validation', () => {
    const result = normalizeProductTypeUpdatePayload({
      name: 'لباس',
      attributes: [
        {
          key: 'color',
          label: 'رنگ',
          kind: 'color',
          values: [
            { key: 'brown', name: 'قهوه ای', swatches: ['#6D4C41'] },
            { key: 'brown', name: 'brown', swatches: ['#8B4513'] },
          ],
        },
      ],
    });

    const values = result.attributes?.[0]?.values ?? [];
    expect(values).toHaveLength(1);
    expect(values[0].key).toBe('brown');
    expect(values[0].swatches).toEqual(['#6D4C41', '#8B4513']);
    expect(values[0].aliases).toContain('brown');
  });
});

import { describe, expect, it } from 'vitest';
import {
  collectSearchableValues,
  computeSearchableText,
  materializeFilterableAttributes,
  serializeFilterableValue,
} from '@/services/catalog/product-search';
import type { AttributeDef } from '@/models/catalog/ProductType';

const color: AttributeDef = {
  key: 'color',
  label: 'رنگ',
  kind: 'color',
  variant: true,
  filterable: true,
  searchable: true,
};
const size: AttributeDef = {
  key: 'size',
  label: 'سایز',
  kind: 'text',
  variant: true,
  filterable: true,
  searchable: true,
};

describe('catalog search attribute materialization', () => {
  it('collects color names, keys and aliases for search', () => {
    expect(
      collectSearchableValues(
        [color],
        [
          {
            key: 'color',
            value: { name: 'آبی نفتی', key: 'abi-nafti', aliases: ['سرمه‌ای'] },
          },
        ],
      ),
    ).toEqual(['آبی نفتی', 'abi-nafti', 'سرمه‌ای']);
  });

  it('serializes object colors by stable key and preserves multi-values', () => {
    expect(serializeFilterableValue(color, { name: 'مشکی', key: 'meshki' })).toBe('meshki');
    expect(
      serializeFilterableValue(color, [
        { name: 'مشکی', key: 'meshki' },
        { name: 'سفید', key: 'sefid' },
      ]),
    ).toEqual(['meshki', 'sefid']);
  });

  it('omits empty and null values instead of creating unusable filters', () => {
    expect(serializeFilterableValue(size, undefined)).toBeUndefined();
    expect(serializeFilterableValue(size, null)).toBeUndefined();
    expect(serializeFilterableValue(size, [])).toBeUndefined();
  });

  it('materializes filterable global and variant values without duplicates', () => {
    const global: AttributeDef = {
      key: 'material',
      label: 'جنس',
      kind: 'text',
      filterable: true,
      searchable: true,
    };
    expect(
      materializeFilterableAttributes(
        [global, color, size],
        [{ key: 'material', value: 'پشم' }],
        [
          {
            attributeValues: [
              { key: 'color', value: { key: 'black' } },
              { key: 'size', value: 'M' },
            ],
          },
          {
            attributeValues: [
              { key: 'color', value: { key: 'black' } },
              { key: 'size', value: 'L' },
            ],
          },
        ],
      ),
    ).toEqual({ material: 'پشم', color: ['black'], size: ['M', 'L'] });
  });

  it('builds searchable text from title, brand, globals and every variant', () => {
    const text = computeSearchableText(
      'شال زنانه',
      'برند تست',
      [
        { ...color, variant: true },
        { key: 'material', label: 'جنس', kind: 'text', searchable: true },
        { ...size, variant: true },
      ],
      [{ key: 'material', value: 'نخ پنبه‌ای' }],
      [
        {
          attributeValues: [
            { key: 'color', value: { name: 'آبی', key: 'blue', aliases: ['کبود'] } },
            { key: 'size', value: 'فری سایز' },
          ],
        },
      ],
    );

    expect(text).toContain('شال زنانه');
    expect(text).toContain('برند تست');
    expect(text).toContain('نخ پنبهای');
    expect(text).toContain('ابی blue کبود');
    expect(text).toContain('فری سایز');
  });
});

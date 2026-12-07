import { describe, expect, it } from 'vitest';
import {
  buildColorMap,
  canonicalizeColorInput,
  colorHexForName,
  displayColorName,
  ensureColorValuesForInputs,
  normalizeColorLookup,
  repairColorAttribute,
} from '@/services/catalog/product-color';

describe('marketplace color import normalization', () => {
  const attribute = {
    key: 'color',
    label: 'رنگ',
    kind: 'color' as const,
    variant: true,
    values: [
      { key: 'ghahvei', name: 'قهوه‌ای', rtlName: 'قهوه‌ای', swatches: ['#6F4E37'], active: true },
      { key: 'meshki', name: 'مشکی', swatches: ['#000000'], active: true },
    ],
  };

  it('treats Persian spacing and punctuation variants as the same color', () => {
    expect(normalizeColorLookup('قهوه‌ای')).toBe(normalizeColorLookup('قهوه ای'));
    const result = ensureColorValuesForInputs(attribute, ['قهوه‌ای', 'قهوه ای']);
    expect(result.added).toHaveLength(0);
  });

  it('collapses a combined duplicate spelling into one existing color alias', () => {
    const result = ensureColorValuesForInputs(attribute, ['قهوه‌ای, قهوه ای']);
    expect(result.added).toHaveLength(0);
    expect(result.changed).toBe(true);
    expect(result.attribute.values[0].aliases).toContain('قهوه‌ای, قهوه ای');
    expect(buildColorMap(result.attribute).get(normalizeColorLookup('قهوه‌ای, قهوه ای'))?.key).toBe(
      'ghahvei',
    );
  });

  it('maps known legacy names to valid display swatches and ignores technical keys', () => {
    expect(colorHexForName('brown')).toBe('#6D4C41');
    expect(colorHexForName('قهوه‌ای')).toBe('#6D4C41');
    expect(colorHexForName('color-21eb1d4959b5')).toBeUndefined();
    expect(displayColorName('brown', 'color-21eb1d4959b5')).toBe('قهوه‌ای');
    expect(displayColorName('color-21eb1d4959b5', 'سبز فلورسنت')).toBe('سبز فلورسنت');
    expect(colorHexForName('سبز فلورسنت')).toBe('#7CFC00');
  });

  it('reads color labels and swatches from object-shaped attribute values', () => {
    expect(displayColorName({ key: 'brown', name: 'brown' })).toBe('قهوه‌ای');
    expect(colorHexForName({ key: 'brown', name: 'brown' })).toBe('#6D4C41');
  });

  it('adds an unseen marketplace color once with a valid deterministic swatch', () => {
    const first = ensureColorValuesForInputs(attribute, ['آبی کاربنی']);
    const second = ensureColorValuesForInputs(
      { ...attribute, values: [...attribute.values, ...first.added] },
      ['آبی کاربنی'],
    );
    expect(first.added).toHaveLength(1);
    expect(second.added).toHaveLength(0);
    expect(first.added[0].key).toMatch(/^color-/);
    expect(first.added[0].swatches[0]).toBe('#0047AB');
  });

  it('resolves an imported object and aliases to the persisted key', () => {
    const imported = ensureColorValuesForInputs(attribute, [
      { name: 'نقره ای', swatches: ['#C0C0C0'] },
    ]);
    const map = buildColorMap({ ...attribute, values: [...attribute.values, ...imported.added] });
    expect(map.get(normalizeColorLookup('نقره‌ای'))?.key).toBe(imported.added[0].key);
  });

  it('resolves a color by alias and returns a defensive swatch copy', () => {
    const color = {
      key: 'abi',
      name: 'آبی',
      aliases: ['آبی کاربنی'],
      swatches: ['#1976D2'],
      active: true,
    };
    const attr = { ...attribute, values: [...attribute.values, color] };
    const map = buildColorMap(attr);
    const result = canonicalizeColorInput('آبی کاربنی', attr, map, 'sku-1');
    expect(result?.colorKey).toBe('abi');
    result!.colorSwatches[0] = '#000000';
    expect(color.swatches[0]).toBe('#1976D2');
  });

  it('rejects an inactive or unknown color with a useful variant error', () => {
    const inactive = { ...attribute.values[0], active: false };
    const attr = { ...attribute, values: [...attribute.values, inactive] };
    const map = buildColorMap(attr);
    expect(() => canonicalizeColorInput(inactive.key, attr, map, 'sku-2')).toThrow('inactive');
    expect(() => canonicalizeColorInput('رنگ ناشناخته', attr, map, 'sku-3')).toThrow('sku-3');
  });

  it('does not add blank marketplace color inputs', () => {
    const result = ensureColorValuesForInputs(attribute, ['', '   ', null, undefined]);
    expect(result.added).toEqual([]);
    expect(result.attribute.values).toHaveLength(attribute.values.length);
  });

  it('repairs duplicate keys and malformed swatches without losing aliases', () => {
    const result = repairColorAttribute({
      ...attribute,
      values: [
        ...attribute.values,
        {
          key: 'brown',
          name: 'قهوه‌ای',
          swatches: ['#795548'],
          active: true,
        } as any,
        {
          key: 'brown',
          name: 'قهوه ای',
          aliases: ['قهوه‌ای'],
          swatches: ['brown'],
          active: true,
        } as any,
      ],
    });
    expect(result.changed).toBe(true);
    expect(result.attribute.values.filter((value) => value.key === 'brown')).toHaveLength(1);
    expect(result.attribute.values.find((value) => value.key === 'brown')?.aliases).toContain(
      'قهوه ای',
    );
    expect(result.attribute.values.find((value) => value.key === 'brown')?.swatches[0]).toBe(
      '#6D4C41',
    );
  });
});

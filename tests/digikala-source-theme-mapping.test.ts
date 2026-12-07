import { describe, expect, it } from 'vitest';
import {
  mapDigikalaVariantThemeIds,
  normalizeDigikalaVariantThemeValues,
} from '@/services/digikala/transfer-planner';

describe('Digikala source theme mapping', () => {
  const rules = {
    variantTheme: 'sized',
    themes: [
      {
        id: 7,
        type: 'sized',
        values: [
          { id: 501, titleFa: '۴۱' },
          { id: 502, titleFa: '۴۲' },
        ],
      },
      {
        id: 3,
        type: 'colored',
        values: [{ id: 601, titleFa: 'مشکی' }],
      },
    ],
    sizeGuide: { required: true, fields: [{ id: 'foot', required: true }] },
  } as any;

  it('normalizes seller theme_values shapes into stable ids and labels', () => {
    expect(
      normalizeDigikalaVariantThemeValues([
        {
          themeId: 7,
          themeType: 'sized',
          themeValue: { id: 100091, titleFa: '۴۲' },
        },
      ]),
    ).toEqual([expect.objectContaining({ theme_id: 7, theme_value_id: 100091, label: '۴۲' })]);
  });

  it('maps source labels to destination ids instead of guessing ids', () => {
    const mapped = mapDigikalaVariantThemeIds(
      {
        product_variant_id: 1,
        size: '۴۲',
        theme_values: [
          { themeId: 7, themeType: 'sized', themeValue: { id: 100091, titleFa: '۴۲' } },
        ],
      },
      rules,
    );
    expect(mapped.size_id).toBe(502);
    expect(mapped.theme_values).toEqual(
      expect.arrayContaining([expect.objectContaining({ theme_id: 7, theme_value_id: 502 })]),
    );
  });

  it('maps the actual Seller API themeValue response shape', () => {
    const mapped = mapDigikalaVariantThemeIds(
      {
        product_variant_id: 1,
        size: '۴۲',
        theme_values: [
          { themeId: 7, themeType: 'sized', themeValue: { id: 100091, titleFa: '۴۲' } },
        ],
      },
      {
        ...rules,
        themes: [
          {
            id: 7,
            type: 'sized',
            values: [{ themeId: 7, themeType: 'sized', themeValue: { id: 502, titleFa: '۴۲' } }],
          },
        ],
      } as any,
    );
    expect(mapped.size_id).toBe(502);
  });

  it('leaves an ambiguous label unresolved', () => {
    const mapped = mapDigikalaVariantThemeIds({ product_variant_id: 1, size: '۴۲' }, {
      ...rules,
      themes: [
        {
          id: 7,
          type: 'sized',
          values: [
            { id: 1, titleFa: '۴۲' },
            { id: 2, titleFa: '۴۲' },
          ],
        },
      ],
    } as any);
    expect(mapped.size_id).toBeUndefined();
  });
});

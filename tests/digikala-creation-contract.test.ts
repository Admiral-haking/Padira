import { describe, expect, it } from 'vitest';
import {
  mergeDigikalaThemeValues,
  validateDigikalaCreationFields,
} from '@/services/digikala/creation-contract';

describe('Digikala creation contract', () => {
  it('preserves unrelated provider theme values while replacing known values', () => {
    expect(
      mergeDigikalaThemeValues(
        [
          { theme_id: 1, theme_value_id: 10 },
          { theme_id: 9, theme_value_id: 90 },
        ],
        [
          { theme_id: 1, theme_value_id: 11 },
          { theme_id: 2, theme_value_id: 20 },
        ],
      ),
    ).toEqual([
      { theme_id: 1, theme_value_id: 11 },
      { theme_id: 9, theme_value_id: 90 },
      { theme_id: 2, theme_value_id: 20 },
    ]);
  });

  it('blocks an unmapped size before a malformed write request', () => {
    expect(
      validateDigikalaCreationFields({
        variantTheme: 'sized',
        size: '44',
        sizeThemeId: 4,
        themes: [{ id: 4, themeType: 'sized' }],
      }),
    ).toMatchObject([{ field: 'size_id', code: 'theme_value_missing' }]);
  });

  it('requires every configured size-guide field when the destination requires a guide', () => {
    expect(
      validateDigikalaCreationFields({
        variantTheme: 'sized',
        size: '42',
        sizeId: 42,
        sizeGuideRequired: true,
        sizeGuideConfig: [{ id: 'chest' }, { id: 'length' }],
        sizeGuideValues: [{ id: 'chest', value: 96 }],
      }),
    ).toMatchObject([{ field: 'sizes', code: 'size_guide_incomplete' }]);
  });

  it('does not reject a complete multi-theme payload', () => {
    expect(
      validateDigikalaCreationFields({
        variantTheme: 'colored',
        color: 'مشکی',
        colorThemeId: 2,
        colorId: 20,
        themes: [
          { id: 1, themeType: 'sized' },
          { id: 2, themeType: 'colored' },
          { id: 9, themeType: 'material' },
        ],
        themeValues: [
          { theme_id: 1, theme_value_id: 10 },
          { theme_id: 2, theme_value_id: 20 },
          { theme_id: 9, theme_value_id: 90 },
        ],
      }),
    ).toEqual([]);
  });
});

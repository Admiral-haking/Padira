import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  missingRequiredDigikalaSizeGuideFields,
  normalizeDigikalaSizeGuideNumber,
  normalizeDigikalaCreationRules,
  resolveDigikalaSizeGuideValues,
  validateDigikalaCreationFields,
  validateDigikalaSizeGuideConfig,
  buildDigikalaThemeValueIndex,
  normalizeDigikalaThemeLabel,
  resolveDigikalaThemeValueId,
} from '@/services/digikala/creation-contract';
import { evaluateDigikalaTransferPreflight } from '@/services/digikala/transfer-preflight';

const fields = [
  { id: 11, title: 'دور سینه', required: true },
  { id: 12, title: 'قد لباس', required: true },
  { id: 13, title: 'عرض شانه', required: false },
];

describe('Digikala size-guide contract', () => {
  it('normalizes creation rules from the destination envelope without sharing product state', () => {
    const first = normalizeDigikalaCreationRules({
      variant_theme: 'sized',
      size_guide: {
        is_required_on_create: true,
        fields: [{ field_id: 'chest', label: 'دور سینه', is_required: true }],
      },
    });
    const second = normalizeDigikalaCreationRules({
      variant_theme: 'colored',
      size_guide: { required: false, config: [] },
    });
    expect(first.sizeGuide).toEqual({
      required: true,
      fields: [expect.objectContaining({ id: 'chest', title: 'دور سینه', required: true })],
    });
    expect(second.sizeGuide).toEqual({ required: false, fields: [] });
  });

  it('keeps deferred destination rules on a preparation path instead of faking preview success', () => {
    const route = readFileSync('src/app/api/digikala/become-seller/route.ts', 'utf8');
    expect(route).toContain("body?.step === 'prepare'");
    expect(route).toContain("path: ['product-creation', 'assign']");
    expect(route).toContain("step: 'prepared'");
    expect(route).toContain('prepared: true');
  });
  it('resolves required guides independently of the product variant theme', () => {
    const route = readFileSync('src/app/api/digikala/become-seller/route.ts', 'utf8');
    expect(route).toContain('if (sizeGuideRequired && sizeGuideConfig.length)');
    expect(route).not.toContain('if (sizeThemeId && sizeGuideRequired && sizeGuideConfig.length)');
  });

  it('resolves values by provider field id from the operator payload', () => {
    expect(
      resolveDigikalaSizeGuideValues(fields, [
        { id: '11', value: '102.5' },
        { field_id: 12, amount: 75 },
      ]),
    ).toEqual([
      { id: '11', value: 102.5 },
      { id: '12', value: 75 },
    ]);
  });

  it('supports legacy title and extraData shapes without weakening required-field checks', () => {
    const source = {
      values: [{ name: 'دور سینه', content: '100' }, { extraData: { 'قد لباس': '72' } }],
    };
    expect(resolveDigikalaSizeGuideValues(fields, source)).toEqual([
      { id: '11', value: 100 },
      { id: '12', value: 72 },
    ]);
    expect(missingRequiredDigikalaSizeGuideFields(fields, source)).toEqual([]);
  });

  it('reports only missing mandatory fields and keeps server validation authoritative', () => {
    const values = resolveDigikalaSizeGuideValues(fields, [{ id: 11, value: 99 }]);
    expect(missingRequiredDigikalaSizeGuideFields(fields, values).map((field) => field.id)).toEqual(
      [12],
    );
    expect(
      validateDigikalaCreationFields({
        variantTheme: 'sized',
        size: '42',
        sizeId: 42,
        sizeGuideRequired: true,
        sizeGuideConfig: fields,
        sizeGuideValues: values,
      }),
    ).toEqual([expect.objectContaining({ field: 'sizes', code: 'size_guide_incomplete' })]);
  });

  it('accepts Seller API sizes when the UI row has no size_guide alias', () => {
    expect(
      evaluateDigikalaTransferPreflight({
        body: {
          creationRules: {
            variantTheme: 'sized',
            themes: [],
            sizeGuide: { required: true, fields: [{ id: 'foot', required: true }] },
          },
        },
        variants: [
          {
            product_variant_id: 10,
            size: '40',
            sizes: [{ id: 'foot', value: 25.5 }],
          },
        ],
      }),
    ).toMatchObject({ state: 'ready' });
  });

  it('rejects absent and non-numeric values instead of coercing them into a payload', () => {
    expect(
      resolveDigikalaSizeGuideValues(fields, [{ id: 11, value: 'not-a-number' }, { id: 12 }]),
    ).toEqual([]);
    expect(
      resolveDigikalaSizeGuideValues(fields, [
        { id: 11, value: '' },
        { id: 12, value: null },
        { id: 13, value: 0 },
      ]),
    ).toEqual([]);
    expect(missingRequiredDigikalaSizeGuideFields(fields, [])).toHaveLength(2);
  });

  it('normalizes Persian and Arabic numerals and keeps positive decimals', () => {
    expect(normalizeDigikalaSizeGuideNumber('۱۰۲٫۵')).toBe(102.5);
    expect(normalizeDigikalaSizeGuideNumber('١٠٠,٢٥')).toBe(100.25);
    expect(normalizeDigikalaSizeGuideNumber('۰')).toBeUndefined();
    expect(resolveDigikalaSizeGuideValues(fields, [{ id: 11, value: '۱۰۲٫۵' }])).toEqual([
      { id: '11', value: 102.5 },
    ]);
  });

  it('fails closed for missing or duplicate provider field ids', () => {
    expect(
      validateDigikalaSizeGuideConfig([{ title: 'دور سینه' }, { id: 11 }, { id: 11 }]),
    ).toMatchObject([{ code: 'missing_id' }, { code: 'duplicate_id' }]);
    expect(
      validateDigikalaCreationFields({
        variantTheme: 'sized',
        sizeGuideRequired: true,
        sizeGuideConfig: [],
        sizeGuideValues: [],
      }),
    ).toEqual(
      expect.arrayContaining([expect.objectContaining({ code: 'size_guide_config_invalid' })]),
    );
  });

  it('keeps required-field failures isolated to the incomplete variant', () => {
    const complete = resolveDigikalaSizeGuideValues(fields, [
      { id: 11, value: 99 },
      { id: 12, value: 72 },
    ]);
    const incomplete = resolveDigikalaSizeGuideValues(fields, [{ id: 11, value: 99 }]);
    expect(missingRequiredDigikalaSizeGuideFields(fields, complete)).toEqual([]);
    expect(
      missingRequiredDigikalaSizeGuideFields(fields, incomplete).map((item) => item.id),
    ).toEqual([12]);
  });

  it('treats deferred destination rules as preparation instead of a bulk block', () => {
    expect(
      evaluateDigikalaTransferPreflight({
        body: {
          canSell: true,
          creationRulesDeferred: true,
          creationRulesWarning: 'HTTP 400 قبل از seller assignment',
        },
        variants: [],
      }),
    ).toEqual({
      state: 'deferred',
      message: 'HTTP 400 قبل از seller assignment',
    });
  });

  it('keeps non-deferred destination warnings blocked', () => {
    expect(
      evaluateDigikalaTransferPreflight({
        body: { canSell: true, creationRulesWarning: 'قوانین مقصد دریافت نشد' },
        variants: [],
      }).state,
    ).toBe('blocked');
  });

  it('retains destination rules when required values are missing', () => {
    const rules = {
      sizeGuide: { required: true, fields: [{ id: 'foot_length', title: 'طول کف پا' }] },
    };
    const decision = evaluateDigikalaTransferPreflight({
      body: { canSell: true, creationRules: rules },
      variants: [{ supplier_code: 'A' }],
    });
    expect(decision.state).toBe('blocked');
    expect(decision.creationRules).toEqual(rules);
  });

  it('does not require size ids or a size guide for a colour-only destination variant', () => {
    const decision = evaluateDigikalaTransferPreflight({
      body: {
        canSell: true,
        creationRules: {
          variantTheme: 'colored',
          sizeGuide: { required: true, fields: [{ id: 'foot_length', title: 'طول کف پا' }] },
        },
      },
      variants: [{ product_variant_id: 123, supplier_code: 'SKU-1', color_id: 1 }],
    });
    expect(decision.state).toBe('ready');
  });

  it('normalizes Persian and Arabic labels and blocks ambiguous destination ids', () => {
    expect(normalizeDigikalaThemeLabel(' قهوه‌اي  روشن ')).toBe('قهوه ای روشن');
    const index = buildDigikalaThemeValueIndex([
      { id: 1, titleFa: 'قهوه‌ای روشن' },
      { id: 2, titleFa: 'مشکی' },
      { id: 3, titleFa: 'مشکی' },
    ]);
    expect(resolveDigikalaThemeValueId(index, 'قهوه ای روشن')).toEqual({
      id: 1,
      ambiguous: false,
    });
    expect(resolveDigikalaThemeValueId(index, 'مشکی')).toEqual({ ambiguous: true });
  });
});

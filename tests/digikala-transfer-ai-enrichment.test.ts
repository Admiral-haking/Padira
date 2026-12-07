import { describe, expect, it, vi } from 'vitest';

vi.mock('@/utils/ai-proxy', () => ({
  chatCompletionWithRetry: vi.fn().mockResolvedValue({
    data: { choices: [{ message: { content: '{"fields":[]}' } }] },
  }),
}));
import {
  buildDigikalaAiEnrichmentContext,
  buildDigikalaStandardSizeGuideFields,
  digikalaEnrichmentResponseStatus,
  enrichDigikalaSnapshotWithAi,
  inferDigikalaStandardSizeGuide,
  mergeDigikalaSourceEnrichment,
  missingDigikalaAiFields,
  normalizeDigikalaSizeGuideFields,
  parseDigikalaAiEnrichment,
  validateDigikalaAiEnrichment,
} from '@/services/digikala/transfer-ai-enrichment';

describe('Digikala transfer AI enrichment', () => {
  it('uses the destination title when its field id is numeric', () => {
    expect(
      inferDigikalaStandardSizeGuide({
        variantKey: '84025185',
        title: 'دمپایی زنانه مدل پریسا کمند کد 350',
        size: '40',
        fieldId: '9',
        fieldTitle: 'طول کف پا',
      })?.value,
    ).toEqual({ '9': 25.4 });
  });

  it('does not request size-guide enrichment for a colour-only destination', () => {
    const snapshot = {
      product: { title: 'شال زنانه' },
      variants: [{ product_variant_id: 1, color: 'کرم', supplier_code: 'SKU-1' }],
    };
    expect(
      missingDigikalaAiFields({
        snapshot,
        rules: {
          variantTheme: 'colored',
          sizeGuide: { required: true, fields: [{ id: 'foot_length', title: 'طول کف پا' }] },
        },
      }),
    ).not.toContain('size_guide');
    expect(
      buildDigikalaStandardSizeGuideFields(snapshot, {
        variantTheme: 'colored',
        sizeGuide: { fields: [{ id: 'foot_length', title: 'طول کف پا' }] },
      }),
    ).toEqual([]);
  });
  it('maps business validation failures to HTTP 422', () => {
    expect(digikalaEnrichmentResponseStatus([{ field: 'size_guide' }])).toBe(422);
    expect(digikalaEnrichmentResponseStatus([])).toBe(200);
  });

  it('sends each variant title to DeepSeek and requests missing guide values even when optional', () => {
    const snapshot = {
      product: { title: 'نیم بوت زنانه' },
      variants: [
        {
          product_variant_id: '001-1',
          title: 'نیم بوت زنانه سایز ۴۰ طول کف پا 26.5',
          supplier_code: '001-1',
        },
      ],
    };

    expect(buildDigikalaAiEnrichmentContext(snapshot).variants[0]).toMatchObject({
      variantKey: '001-1',
      title: 'نیم بوت زنانه سایز ۴۰ طول کف پا 26.5',
      supplier_code: '001-1',
    });
    expect(
      missingDigikalaAiFields({
        snapshot,
        rules: { sizeGuide: { required: false, fields: [{ id: 'foot_length' }] } },
      }),
    ).toContain('size_guide');
  });

  it('rejects low-confidence guide inference', () => {
    expect(
      validateDigikalaAiEnrichment(
        [
          {
            field: 'size_guide',
            variantKey: '001-2844755',
            value: { foot_length: 26 },
            unit: 'cm',
            source: 'deepseek_inferred',
            confidence: 0.79,
            rationale: 'test',
          },
        ],
        { sizeGuide: { foot_length: {} } },
      ),
    ).toEqual([expect.objectContaining({ code: 'confidence_too_low' })]);
  });

  it('maps a scalar or single unknown guide key to the real destination field id', () => {
    const scalar = normalizeDigikalaSizeGuideFields(
      [
        {
          field: 'size_guide',
          variantKey: 'belt-40',
          value: 105,
          source: 'deepseek_inferred',
          confidence: 0.9,
          rationale: 'belt size mapping',
        },
      ],
      { sizeGuide: { fields: [{ id: 'belt_length_cm' }] } },
    );
    expect(scalar[0]?.value).toEqual({ belt_length_cm: 105 });

    const aliased = normalizeDigikalaSizeGuideFields(
      [
        {
          field: 'size_guide',
          variantKey: 'belt-39',
          value: { length: 100 },
          source: 'deepseek_inferred',
          confidence: 0.9,
          rationale: 'belt size mapping',
        },
      ],
      { sizeGuide: { fields: [{ id: 'belt_length_cm' }] } },
    );
    expect(aliased[0]?.value).toEqual({ belt_length_cm: 100 });
  });

  it('infers a separate standard foot length for each shoe variant title', () => {
    expect(
      inferDigikalaStandardSizeGuide({
        variantKey: '001-2844755',
        title: 'کفش راحتی مردانه مدل RB _99 بندی | سبز | سایز 41',
        size: '41',
        category: 'کفش مردانه',
        fieldId: 'foot_length',
      }),
    ).toMatchObject({
      field: 'size_guide',
      variantKey: '001-2844755',
      value: { foot_length: 26 },
      unit: 'cm',
      source: 'standard_size_inferred',
    });
    expect(
      inferDigikalaStandardSizeGuide({
        variantKey: '001-2844754',
        title: 'کفش راحتی مردانه مدل RB _99 بندی | سبز | سایز 42',
        size: '42',
        category: 'کفش مردانه',
        fieldId: 'foot_length',
      })?.value,
    ).toEqual({ foot_length: 26.5 });
  });

  it('infers foot length for Persian slipper and sandal variants', () => {
    expect(
      inferDigikalaStandardSizeGuide({
        variantKey: '002-002773',
        title: 'دمپایی زنانه مدل پریسا کمند کد 350 | قرمز | سایز 40',
        size: '40',
        category: 'دمپایی زنانه',
        fieldId: 'foot_length',
      }),
    ).toMatchObject({ value: { foot_length: 25.4 }, unit: 'cm' });
  });

  it('uses a bounded EU-size fallback when the seller row omits its product title', () => {
    expect(
      inferDigikalaStandardSizeGuide({
        variantKey: 'row-41',
        title: 'مشکی | سایز ۴۱',
        size: '۴۱',
        fieldId: '9',
        fieldTitle: 'طول کف پا',
      }),
    ).toMatchObject({ value: { '9': 26 }, source: 'standard_size_inferred' });
  });

  it('extracts sized theme objects from seller listings before standard inference', () => {
    const result = buildDigikalaStandardSizeGuideFields(
      {
        product: { title: 'دمپایی زنانه', category: 'دمپایی زنانه' },
        variants: [
          {
            product_variant_id: 'variant-40',
            title: 'دمپایی زنانه مدل پریسا | قرمز',
            theme_values: [
              { theme_type: 'colored', titleFa: 'رنگ', value: { titleFa: 'قرمز' } },
              { theme_type: 'sized', titleFa: 'سایز', value: { titleFa: '۴۰' } },
            ],
          },
        ],
      },
      { sizeGuide: { fields: [{ id: 'foot_length', title: 'طول کف پا' }] } },
    );
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      variantKey: 'variant-40',
      value: { foot_length: 25.4 },
      source: 'standard_size_inferred',
    });
  });

  it('accepts AI guide values returned as destination-field arrays', () => {
    const fields = parseDigikalaAiEnrichment({
      fields: [
        {
          field: 'size_guide',
          variantKey: 'variant-40',
          value: [{ id: 'foot_length', value: 25.4 }],
          confidence: 0.9,
        },
      ],
    });
    expect(
      validateDigikalaAiEnrichment(fields, { sizeGuide: { foot_length: { min: 20, max: 35 } } }),
    ).toEqual([]);
  });

  it('creates independent guide values for a twenty-variant 41-to-44 shoe set', () => {
    const colors = ['سبز', 'آبی', 'سفید', 'مشکی', 'آبی یخی'];
    const sizes = ['41', '42', '43', '44'];
    const values = colors.flatMap((color, colorIndex) =>
      sizes.map((size, sizeIndex) =>
        inferDigikalaStandardSizeGuide({
          variantKey: `sku-${colorIndex}-${size}`,
          title: `کفش راحتی مردانه مدل RB _99 بندی | ${color} | سایز ${size}`,
          size,
          category: 'کفش مردانه',
          fieldId: 'foot_length',
        }),
      ),
    );
    expect(values).toHaveLength(20);
    expect(new Set(values.map((value) => value?.variantKey)).size).toBe(20);
    expect(values.every((value) => value?.unit === 'cm')).toBe(true);
  });

  it('fills a canonical seller snapshot when DeepSeek returns no guide fields', async () => {
    const result = await enrichDigikalaSnapshotWithAi({
      snapshot: {
        product: {
          title: 'دمپایی زنانه مدل پریسا',
          category: 'دمپایی زنانه',
          packageDimensions: { weight: 350, width: 21, length: 32, height: 12 },
        },
        variants: [
          {
            product_variant_id: '84025185',
            supplier_code: '002-002773',
            theme_values: [
              { theme_type: 'colored', theme_value_id: 3, label: 'قرمز' },
              { theme_type: 'sized', theme_value_id: 100083, label: '۴۰' },
            ],
          },
        ],
      },
      rules: {
        variantTheme: 'sized',
        sizeGuide: { required: true, fields: [{ id: '9', title: 'طول کف پا' }] },
      },
      cacheKey: 'canonical-snapshot-regression',
    });

    expect(result.variants[0]?.size_guide).toEqual([{ id: '9', value: 25.4 }]);
    expect(result.fields).toEqual([
      expect.objectContaining({
        field: 'size_guide',
        variantKey: '84025185',
        source: 'standard_size_inferred',
      }),
    ]);
    expect(result.missing).not.toContain('size_guide');
  });

  it('parses only the structured fallback fields and preserves provenance', () => {
    const result = parseDigikalaAiEnrichment({
      fields: [
        {
          field: 'package_dimensions',
          value: { width: 21, length: 32, height: 12, weight: 350 },
          unit: 'mm/g',
          confidence: 0.91,
          rationale: 'category match',
        },
      ],
    });

    expect(result).toEqual([
      expect.objectContaining({
        field: 'package_dimensions',
        source: 'deepseek_inferred',
        confidence: 0.91,
      }),
    ]);
  });

  it('rejects AI values for identities, prices, stock and invalid size guides', () => {
    const fields = parseDigikalaAiEnrichment({
      fields: [
        { field: 'color_id', value: 7, confidence: 1 },
        { field: 'price', value: 100, confidence: 1 },
        { field: 'size_guide', variantKey: '001', value: { '9': 2 }, confidence: 0.9 },
      ],
    });

    expect(
      validateDigikalaAiEnrichment(fields, { sizeGuide: { '9': { min: 5, max: 50 } } }),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: 'field_not_allowed' }),
        expect.objectContaining({ code: 'size_guide_invalid' }),
      ]),
    );
  });

  it('never overwrites source values and applies only valid fallback values', () => {
    const result = mergeDigikalaSourceEnrichment(
      {
        packageDimensions: { weight: 350 },
        variants: { '001': { size_guide: [{ id: '9', value: 26 }] } },
      },
      [
        {
          field: 'package_dimensions',
          value: { weight: 900, width: 20, length: 30, height: 10 },
          confidence: 0.95,
          source: 'deepseek_inferred',
          rationale: 'source dimensions are incomplete',
        },
        {
          field: 'size_guide',
          variantKey: '002',
          value: { '9': 25.5 },
          confidence: 0.9,
          source: 'deepseek_inferred',
          rationale: 'variant size match',
        },
      ],
    );

    expect(result.packageDimensions).toMatchObject({ weight: 350, width: 20 });
    expect(result.variants['001'].size_guide).toEqual([{ id: '9', value: 26 }]);
    expect(result.variants['002'].size_guide).toEqual([{ id: '9', value: 25.5 }]);
  });

  it('applies enrichment returned with the seller code to the matching variant', () => {
    const result = mergeDigikalaSourceEnrichment(
      {
        variants: {
          '90320437': {
            product_variant_id: 90320437,
            supplier_code: '001-2845250',
          },
        },
      },
      [
        {
          field: 'size_guide',
          variantKey: '001-2845250',
          value: { foot_length: 26.5 },
          confidence: 0.9,
          source: 'deepseek_inferred',
          rationale: 'variant title match',
        },
      ],
    );

    expect(result.variants['90320437'].size_guide).toEqual([{ id: 'foot_length', value: 26.5 }]);
  });

  it('fills an empty or partial source guide without overwriting source values', () => {
    const result = mergeDigikalaSourceEnrichment(
      {
        variants: {
          empty: { size_guide: [] },
          partial: { size_guide: [{ id: 'foot_width', value: 10 }] },
        },
      },
      [
        {
          field: 'size_guide',
          variantKey: 'empty',
          value: { foot_length: 26.5 },
          confidence: 0.9,
          source: 'deepseek_inferred',
          rationale: 'variant title',
        },
        {
          field: 'size_guide',
          variantKey: 'partial',
          value: { foot_length: 26.5, foot_width: 9.5 },
          confidence: 0.9,
          source: 'deepseek_inferred',
          rationale: 'variant title',
        },
      ],
    );

    expect(result.variants.empty.size_guide).toEqual([{ id: 'foot_length', value: 26.5 }]);
    expect(result.variants.partial.size_guide).toEqual([
      { id: 'foot_length', value: 26.5 },
      { id: 'foot_width', value: 10 },
    ]);
  });
});

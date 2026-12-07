import { describe, expect, it } from 'vitest';
import { buildSafeProductTypeValueUpdate } from '@/views/admin/catalog/products/product-type-safe-update';

describe('AI product type safe update', () => {
  it('allows value additions while preserving the complete structure', () => {
    const current: any = {
      id: 'type-1',
      name: 'لباس و کیف',
      version: 7,
      attributes: [
        {
          key: 'color',
          label: 'رنگ',
          kind: 'color',
          required: true,
          variant: true,
          values: [{ key: 'black', name: 'مشکی', swatches: ['#000000'] }],
        },
        {
          key: 'size',
          label: 'سایز',
          kind: 'enum',
          required: true,
          variant: true,
          enumValues: ['فری سایز'],
        },
        { key: 'material', label: 'جنس', kind: 'text', searchable: true },
      ],
    };
    const result = buildSafeProductTypeValueUpdate(current, {
      name: 'نوع خراب مدل',
      version: 999,
      attributes: [
        {
          key: 'color',
          label: 'حذف شود',
          kind: 'color',
          required: false,
          variant: false,
          values: [{ key: 'blue', name: 'آبی', swatches: ['blue'] }],
        },
        {
          key: 'size',
          label: 'سایز خراب',
          kind: 'enum',
          required: false,
          enumValues: ['42'],
        },
        { key: 'material', label: 'جنس', kind: 'enum', enumValues: ['نخی'] },
        { key: 'invented', label: 'ساختگی', kind: 'text' },
      ],
    });

    expect(result.name).toBe('لباس و کیف');
    expect(result.version).toBe(7);
    expect(result.attributes.map((attribute) => attribute.key)).toEqual([
      'color',
      'size',
      'material',
    ]);
    expect(result.attributes[0]).toMatchObject({
      label: 'رنگ',
      kind: 'color',
      required: true,
      variant: true,
    });
    expect(result.attributes[0].values).toHaveLength(2);
    expect(result.attributes[1]).toMatchObject({
      label: 'سایز',
      kind: 'enum',
      required: true,
      variant: true,
      enumValues: ['فری سایز', '42'],
    });
    expect(result.attributes[2]).toEqual(current.attributes[2]);
  });

  it('collapses legacy duplicate color definitions before applying AI additions', () => {
    const result = buildSafeProductTypeValueUpdate(
      {
        id: 'type-1',
        attributes: [
          {
            key: 'color',
            label: 'رنگ',
            kind: 'color',
            values: [
              { key: 'brown', name: 'قهوه‌ای', swatches: ['#6D4C41'] },
              { key: 'brown', name: 'قهوه ای', swatches: ['#92400E'] },
            ],
          },
        ],
      } as any,
      { attributes: [{ key: 'color', kind: 'color', values: [] }] },
    );

    expect(result.attributes[0].values).toHaveLength(1);
    expect(result.attributes[0].values?.[0]).toMatchObject({ key: 'brown', name: 'قهوه‌ای' });
  });
});

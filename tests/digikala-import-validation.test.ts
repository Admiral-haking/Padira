import { describe, expect, it } from 'vitest';
import { Types } from 'mongoose';
import { validateDigikalaImportDraftAgainstType } from '@/services/catalog/digikala-import-validation';

const productType = {
  _id: new Types.ObjectId('6986feb067b04f36637c113c'),
  id: '6986feb067b04f36637c113c',
  name: 'لباس و کیف',
  version: 1,
  attributes: [
    {
      key: 'color',
      label: 'رنگ',
      kind: 'color',
      variant: true,
      required: true,
      values: [{ key: 'black', name: 'مشکی', swatches: ['#000000'] }],
    },
  ],
} as any;

function draft(overrides: Record<string, unknown> = {}) {
  return {
    productTypeId: '6986feb067b04f36637c113c',
    title: 'شال تست',
    slug: 'shal-test',
    status: 'draft',
    showInCart: false,
    categories: [],
    attributeValues: {},
    variants: [
      {
        sku: '84500001',
        active: true,
        priceModel: 'fixed',
        priceAmount: 100000,
        priceUnit: 'unit',
        inventoryTracking: 'unit',
        inventoryQuantity: 0,
        inventoryLowStock: 0,
        minimumOrderQuantity: 1,
        mediaIds: [],
        attributeValues: { color: 'black', weightGrams: 100 },
      },
    ],
    ...overrides,
  };
}

describe('Digikala import server validation gate', () => {
  it('returns a server-acceptable form draft after validating the nested save payload', () => {
    const result = validateDigikalaImportDraftAgainstType(draft(), productType);

    expect(result.valid).toBe(true);
    if (!result.valid) return;
    expect(result.draft.variants[0]).toMatchObject({
      sku: '84500001',
      priceAmount: 100000,
      inventoryQuantity: 0,
      attributeValues: { color: 'black', weightGrams: 100 },
    });
  });

  it('rejects drafts whose values would fail the server validator instead of redirecting them', () => {
    const result = validateDigikalaImportDraftAgainstType(
      draft({
        variants: [
          {
            ...draft().variants[0],
            priceAmount: '100000',
            attributeValues: { color: 'black', weightGrams: 'not-a-number' },
          },
        ],
      }),
      productType,
    );
    expect(result.valid).toBe(false);
    if (result.valid) return;
    expect(
      result.issues.some((issue) => issue.path.some((part) => String(part).includes('price'))),
    ).toBe(true);
    expect(result.issues.some((issue) => issue.path.includes('weightGrams'))).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import {
  PRODUCT_CREATION_STEPS,
  buildProductCreationReviewChecklist,
  buildProductCreationSummary,
  getNextProductCreationStep,
  getPreviousProductCreationStep,
  mapProductCreationIssues,
  validateProductCreationStep,
} from '../src/views/admin/marketplace-product-creation/product-creation-workflow';

const completeState = {
  source: 'local' as const,
  sourceProductId: 'product-1',
  platform: 'digikala' as const,
  vendorId: 'vendor-1',
  categoryId: '9415',
  productTypeId: '12478',
  name: 'شال تست',
  model: 'S-001',
  variants: [{ supplierCode: '001-000340', price: '1600000', stock: '2', colorId: '10' }],
  imageUrls: ['https://example.com/image.jpg'],
  destinations: [{ platform: 'digikala' as const, vendorId: 'vendor-1', categoryId: '9415' }],
};

describe('marketplace product creation workflow contract', () => {
  it('defines five user-facing steps in the real creation order', () => {
    expect(PRODUCT_CREATION_STEPS.map((step) => step.id)).toEqual([
      'source',
      'destination',
      'details',
      'variants',
      'review',
    ]);
  });

  it('allows next only when the current step is locally complete', () => {
    expect(getNextProductCreationStep(0, completeState)).toBe(1);
    expect(getNextProductCreationStep(0, { ...completeState, sourceProductId: '' })).toBeNull();
    expect(getNextProductCreationStep(1, { ...completeState, categoryId: '' })).toBeNull();
    expect(getNextProductCreationStep(3, { ...completeState, variants: [] })).toBeNull();
  });

  it('returns the previous step without validating or mutating draft state', () => {
    expect(getPreviousProductCreationStep(0)).toBeNull();
    expect(getPreviousProductCreationStep(3)).toBe(2);
  });

  it('builds a compact summary with blocking and pending issue counts', () => {
    expect(
      buildProductCreationSummary({
        ...completeState,
        variants: [
          ...completeState.variants,
          { supplierCode: '', price: '', stock: '-1', colorId: '' },
        ],
        pendingIssues: [{ code: 'context_pending', path: 'categoryId', message: 'در حال دریافت' }],
      }),
    ).toMatchObject({
      sourceLabel: 'محصول سایت',
      destinationCount: 1,
      variantCount: 2,
      blockingIssues: expect.any(Number),
      pendingIssues: 1,
    });
  });

  it('counts the primary destination plus unique additional destinations', () => {
    expect(
      buildProductCreationSummary({
        ...completeState,
        destinations: [{ platform: 'basalaam', vendorId: 'shop-2', categoryId: '20' }],
      }).destinationCount,
    ).toBe(2);
  });

  it('maps nested provider issues to stable field paths', () => {
    const issues = mapProductCreationIssues({
      errors: {
        variants: [{ price: ['قیمت نامعتبر است'] }],
        category_id: ['دسته لازم است'],
      },
    });
    expect(issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: 'variants.0.price', message: 'قیمت نامعتبر است' }),
        expect.objectContaining({ path: 'categoryId', message: 'دسته لازم است' }),
      ]),
    );
  });

  it('reports the first invalid field for a step', () => {
    const issues = validateProductCreationStep(3, {
      ...completeState,
      categoryTheme: 'colored',
      variants: [{ supplierCode: '', price: '', stock: '0', colorId: '' }],
    });
    expect(issues.map((issue) => issue.path)).toEqual(
      expect.arrayContaining(['variants.0.supplierCode', 'variants.0.price', 'variants.0.colorId']),
    );
  });

  it('requires only the attributes that the destination category actually uses', () => {
    const shoe = validateProductCreationStep(3, {
      ...completeState,
      categoryTheme: 'sized',
      variants: [{ supplierCode: '001', price: '100', stock: '1', sizeLabel: '' }],
    });
    expect(shoe.map((item) => item.code)).toContain('size_required');
    expect(shoe.map((item) => item.code)).not.toContain('color_required');

    const accessory = validateProductCreationStep(3, {
      ...completeState,
      categoryTheme: 'no_color_no_size',
      variants: [{ supplierCode: '001', price: '100', stock: '1' }],
    });
    expect(accessory).toEqual([]);
  });

  it('blocks submission when destination-required attributes or media are missing', () => {
    const issues = validateProductCreationStep(3, {
      ...completeState,
      imageUrls: [],
      mediaCount: 0,
      attributes: [],
      requiredAttributes: [{ id: 'brand', title: 'برند', required: true }],
    });
    expect(issues.map((item) => item.code)).toEqual(
      expect.arrayContaining(['required_attribute_missing', 'media_required']),
    );
  });

  it('builds a human-readable pre-submit checklist without treating preview as success', () => {
    const checklist = buildProductCreationReviewChecklist(completeState);
    expect(checklist).toHaveLength(5);
    expect(checklist.find((item) => item.id === 'source')).toMatchObject({ status: 'ready' });
    expect(checklist.find((item) => item.id === 'review')).toMatchObject({ status: 'pending' });
  });

  it('marks invalid destinations and variants before the review step', () => {
    const checklist = buildProductCreationReviewChecklist({
      ...completeState,
      vendorId: '',
      variants: [{ supplierCode: '', price: '0', stock: '-1' }],
    });
    expect(checklist.find((item) => item.id === 'destination')).toMatchObject({
      status: 'attention',
    });
    expect(checklist.find((item) => item.id === 'variants')).toMatchObject({ status: 'attention' });
    expect(checklist.find((item) => item.id === 'review')).toMatchObject({ status: 'attention' });
  });
});

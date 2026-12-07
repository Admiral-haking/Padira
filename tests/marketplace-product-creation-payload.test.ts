import { describe, expect, it } from 'vitest';
import {
  buildProductCreationDraft,
  buildProductCreationPayload,
} from '../src/views/admin/marketplace-product-creation/product-creation-payload';

describe('marketplace product creation payloads', () => {
  it('keeps the AI draft contract separate from the submit payload', () => {
    const form = {
      vendorId: 'vendor',
      categoryId: '12',
      productTypeId: 'type',
      brandId: 'brand',
      name: 'کالا',
      model: '',
      saleType: 'original' as const,
      identityType: 'common' as const,
      isIranian: false,
      fake: false,
      packageDimensions: { width: '1', height: '2', length: '3', weight: '4' },
      description: 'توضیح',
      variants: '[]',
      attributes: '[]',
      photosDetail: '{}',
      imageUrls: 'https://example.test/a.jpg\n',
      basalamPricing: { primaryPrice: '10', price: '9', stock: '2', weight: '5' },
    };
    expect(buildProductCreationDraft(form)).toMatchObject({ title: 'کالا', model: '' });
    expect(buildProductCreationPayload(form, 'digikala', [], [], {})).toMatchObject({
      categoryId: 12,
      model: 'کالا',
      packageWeight: 4,
      imageUrls: ['https://example.test/a.jpg'],
    });
  });

  it('builds the destination payload from structured variants without requiring JSON textareas', () => {
    const form = {
      vendorId: 'vendor',
      categoryId: '12',
      productTypeId: 'type',
      brandId: 'brand',
      name: 'کالا',
      model: '',
      saleType: 'original' as const,
      identityType: 'common' as const,
      isIranian: false,
      fake: false,
      packageDimensions: { width: '1', height: '2', length: '3', weight: '4' },
      description: 'توضیح',
      variants: [
        {
          localVariantId: 'variant-1',
          supplierCode: 'SITE-001',
          sku: 'SKU-001',
          price: '100000',
          stock: '2',
          active: true,
          colorId: '7',
          sizeId: '42',
          sizeGuide: [{ id: 'waist', value: '84' }],
          attributes: [{ id: 'material', value: 'چرم' }],
        },
      ],
      attributes: [{ id: 'gender', value: 'مردانه' }],
      photosDetail: { main_image: 'image-1', images: [{ encrypted_id: 'image-1', active: true }] },
      imageUrls: 'https://example.test/a.jpg\n',
      basalamPricing: { primaryPrice: '10', price: '9', stock: '2', weight: '5' },
    };

    expect(buildProductCreationPayload(form, 'digikala')).toMatchObject({
      categoryId: 12,
      variants: [
        expect.objectContaining({
          supplier_code: 'SITE-001',
          price: 100000,
          color_id: 7,
          size_id: 42,
          sizes: [{ id: 'waist', value: 84 }],
          attributes: { material: 'چرم' },
        }),
      ],
      attributes: [{ id: 'gender', value: 'مردانه' }],
      photosDetail: expect.objectContaining({ main_image: 'image-1' }),
    });
  });
});

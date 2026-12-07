import { describe, expect, it } from 'vitest';
import {
  selectProductCreationCategory,
  selectProductCreationPlatform,
  selectProductCreationVendor,
  type ProductCreationDestinationSelectionState,
} from '../src/views/admin/marketplace-product-creation/product-creation-selection';

const current: ProductCreationDestinationSelectionState = {
  platform: 'digikala',
  vendorId: 'seller-1',
  categoryId: '9415',
  productTypeId: '12478',
  brandId: '719',
  categoryQuery: 'شال',
  destinations: [{ platform: 'basalaam', vendorId: 'shop-2', categoryId: '20' }],
};

describe('product creation destination selection dependencies', () => {
  it('clears all destination-bound fields when the platform changes', () => {
    expect(selectProductCreationPlatform(current, 'basalaam')).toEqual({
      platform: 'basalaam',
      vendorId: '',
      categoryId: '',
      productTypeId: '',
      brandId: '',
      categoryQuery: '',
      destinations: [],
    });
  });

  it('clears category, product type and additional destinations when the vendor changes', () => {
    expect(selectProductCreationVendor(current, 'seller-2')).toEqual({
      ...current,
      vendorId: 'seller-2',
      categoryId: '',
      productTypeId: '',
      categoryQuery: '',
      destinations: [],
    });
  });

  it('clears category-specific product type and additional destinations when the category changes', () => {
    expect(selectProductCreationCategory(current, '9416')).toEqual({
      ...current,
      categoryId: '9416',
      productTypeId: '',
      destinations: [],
    });
  });
});

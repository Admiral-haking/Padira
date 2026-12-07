import { describe, expect, it } from 'vitest';
import {
  buildBundleProductOptions,
  buildOfferDialogVariants,
} from '../src/views/admin/catalog/products/product-save-derived';

describe('product save derived state', () => {
  it('maps offer fields into the bulk dialog model', () => {
    expect(
      buildOfferDialogVariants([
        {
          sku: 'sku-1',
          active: false,
          priceModel: 'fixed',
          priceAmount: '120000',
          priceUnit: 'عدد',
          offerEnabled: true,
          offerAmount: '90000',
          offerLabel: 'ویژه',
          offerStartsAt: '1405/01/01',
          offerEndsAt: '1405/01/10',
        } as never,
      ]),
    ).toMatchObject([
      {
        sku: 'sku-1',
        active: false,
        price: { amount: 120000, unitOfMeasure: 'عدد' },
        offer: { amount: 90000, label: 'ویژه' },
      },
    ]);
  });

  it('excludes the current product from bundle options', () => {
    expect(
      buildBundleProductOptions(
        [
          { id: 'current', title: 'خود محصول' },
          { id: 'other', title: 'محصول دیگر', slug: 'other-product' },
        ] as never,
        'current',
      ),
    ).toEqual([{ value: 'other', label: 'محصول دیگر (other-product)' }]);
  });
});

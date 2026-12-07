import { describe, expect, it } from 'vitest';
import {
  buildDraftFromLocalProduct,
  normalizeDigikalaProductSource,
  normalizeLocalProduct,
} from '../src/views/admin/marketplace-product-creation/product-creation-source';

describe('marketplace product creation local source', () => {
  it('keeps real product and variant identities while preparing editor rows', () => {
    const product = normalizeLocalProduct({
      id: 'product-1',
      title: 'کفش روزمره',
      slug: 'daily-shoe',
      productTypeId: 'type-1',
      variants: [
        {
          _id: 'variant-1',
          sku: 'SKU-001',
          barcode: 'BAR-001',
          price: { amount: 250000 },
          inventory: { baseQuantity: 4, quantity: 4, reservations: { site: 1 } },
          active: true,
          attributeValues: [
            { key: 'color', value: 'مشکی' },
            { key: 'size', value: '42' },
          ],
        },
      ],
    });

    expect(buildDraftFromLocalProduct(product)).toEqual([
      expect.objectContaining({
        localVariantId: 'variant-1',
        sku: 'SKU-001',
        supplierCode: 'BAR-001',
        price: '250000',
        stock: '3',
        attributes: expect.arrayContaining([
          { id: 'color', value: 'مشکی' },
          { id: 'size', value: '42' },
        ]),
      }),
    ]);
  });

  it('normalizes a Digikala response without pretending the external product is local', () => {
    const normalized = normalizeDigikalaProductSource({
      productId: 22867334,
      titleFa: 'شال زنانه مدل ترنم',
      brand: 'متفرقه',
      images: [{ url: 'https://cdn.example.test/product.jpg' }],
      variants: [
        {
          digikalaVariantId: 84304286,
          supplierCode: '۰۰۶-۰۰۰۳۴۰',
          sellingPriceRial: '۱۶٬۰۰۰٬۰۰۰',
          stock: '۵',
          color: { title: 'صورتی خاکستری' },
          size: { label: 'فری سایز' },
          images: [{ url: 'https://cdn.example.test/variant.jpg' }],
        },
      ],
    });

    expect(normalized.externalId).toBe('22867334');
    expect(normalized.product.id).toBe('');
    expect(normalized.imageUrls).toEqual([
      'https://cdn.example.test/product.jpg',
      'https://cdn.example.test/variant.jpg',
    ]);
    expect(normalized.variants).toEqual([
      expect.objectContaining({
        localVariantId: 'digikala:84304286',
        supplierCode: '۰۰۶-۰۰۰۳۴۰',
        price: '1600000',
        stock: '5',
        colorLabel: 'صورتی خاکستری',
        sizeLabel: 'فری سایز',
      }),
    ]);
  });
});

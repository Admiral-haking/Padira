import { describe, expect, it } from 'vitest';
import {
  normalizeDigikalaProductForPrompt,
  parseDigikalaProductId,
} from '@/services/digikala/product-prompt-source';
import { buildProductCopyPrompt } from '@/views/admin/catalog/products/product-copy-prompt';
import { selectProductTypeForDigikalaImport } from '@/views/admin/catalog/products/product-import-mapping';

describe('Digikala product copy prompt', () => {
  it('accepts a Digikala id and product URL', () => {
    expect(parseDigikalaProductId('18041103')).toBe('18041103');
    expect(parseDigikalaProductId('https://www.digikala.com/product/dkp-18041103/foo')).toBe(
      '18041103',
    );
    expect(parseDigikalaProductId('https://seller.digikala.com/pwa/product/22920717/variant')).toBe(
      '22920717',
    );
    expect(parseDigikalaProductId('dkp-18041103')).toBe('18041103');
    expect(parseDigikalaProductId('https://example.com/18041103')).toBeNull();
    expect(parseDigikalaProductId('https://example.com/product/dkp-18041103')).toBeNull();
  });

  it('keeps useful product facts and marks Digikala prices as rial', () => {
    const product = normalizeDigikalaProductForPrompt({
      id: 18041103,
      title_fa: 'عسل چند گیاه',
      brand: { title_fa: 'زنبورداران' },
      category: { title_fa: 'عسل طبیعی' },
      specifications: [{ title: 'مشخصات', attributes: [{ title: 'وزن', values: ['1900 گرم '] }] }],
      variants: [{ id: 10, price: { selling_price: 13290000, order_limit: 10 } }],
    });

    expect(product.specifications[0]).toEqual({
      section: 'مشخصات',
      title: 'وزن',
      values: ['1900 گرم'],
    });
    expect(product.variants[0].sellingPriceRial).toBe(13290000);
  });

  it('preserves variant-specific image URLs instead of losing the mapping', () => {
    const product = normalizeDigikalaProductForPrompt({
      id: 42,
      title_fa: 'شال',
      images: { main: { url: 'https://cdn.example/gallery.jpg?size=large' } },
      variants: [
        { id: 1, image: { url: 'https://cdn.example/blue.jpg?size=small' } },
        { id: 2, images: [{ url: 'https://cdn.example/red.jpg' }] },
      ],
    });

    expect(product.images).toEqual([
      'https://cdn.example/gallery.jpg?size=large',
      'https://cdn.example/blue.jpg?size=small',
      'https://cdn.example/red.jpg',
    ]);
    expect(product.variants.map((variant: { images: string[] }) => variant.images)).toEqual([
      ['https://cdn.example/blue.jpg?size=small'],
      ['https://cdn.example/red.jpg'],
    ]);
  });

  it('reads list images when Digikala returns the list as an object and keeps variant images', () => {
    const product = normalizeDigikalaProductForPrompt({
      id: 43,
      images: {
        main: { url: 'https://cdn.example/main.jpg?size=large' },
        list: {
          url: ['https://cdn.example/list-a.jpg?size=small', 'https://cdn.example/list-b.jpg'],
        },
      },
      variants_images: [
        { product_variant_id: 7, images: [{ url: 'https://cdn.example/variant-main.jpg' }] },
      ],
      variants: [{ id: 7 }],
    });

    expect(product.images).toEqual([
      'https://cdn.example/main.jpg?size=large',
      'https://cdn.example/list-a.jpg?size=small',
      'https://cdn.example/list-b.jpg',
      'https://cdn.example/variant-main.jpg',
    ]);
    expect(product.variants[0].images).toEqual(['https://cdn.example/variant-main.jpg']);
  });

  it('maps variant images from Digikala variant-image collections by variant id', () => {
    const product = normalizeDigikalaProductForPrompt({
      id: 42,
      variants: [{ id: 10 }, { id: 11 }],
      variants_images: [
        { product_variant_id: 10, images: [{ image_src: 'https://cdn.example/first.jpg' }] },
        { product_variant_id: 11, images: [{ url: 'https://cdn.example/second.jpg' }] },
      ],
    });

    expect(product.variants.map((variant: { images: string[] }) => variant.images)).toEqual([
      ['https://cdn.example/first.jpg'],
      ['https://cdn.example/second.jpg'],
    ]);
  });

  it('reads seller-panel color and size from sku_config and labelled theme values', () => {
    const product = normalizeDigikalaProductForPrompt({
      id: 22920717,
      variants: [
        { id: 1, sku_config: { color: 'مشکی', size: 'فری سایز' } },
        {
          id: 2,
          theme_values: [
            { themeLabel: 'رنگ', themeValue: { value: { value: 'آبی کاربنی' } } },
            { themeLabel: 'سایز', themeValue: '۴۰' },
          ],
        },
      ],
    });

    expect(product.variants.map((variant: any) => [variant.color, variant.size])).toEqual([
      ['مشکی', 'فری سایز'],
      ['آبی کاربنی', '۴۰'],
    ]);
  });

  it('does not infer attributes from unrelated theme values or variant order', () => {
    const product = normalizeDigikalaProductForPrompt({
      id: 42,
      colors: [
        { id: 1, title: 'مشکی' },
        { id: 2, title: 'سفید' },
      ],
      variants: [
        { id: 1, theme_values: [{ themeLabel: 'جنس', themeValue: { titleFa: 'نخی' } }] },
        { id: 2, theme_values: [{ themeLabel: 'گارانتی', themeValue: { titleFa: 'اصالت' } }] },
      ],
    });

    expect(product.variants.map((variant: any) => [variant.color, variant.size])).toEqual([
      ['', ''],
      ['', ''],
    ]);
  });

  it('enriches omitted public-api attributes from the matching cached variant id', () => {
    const product = normalizeDigikalaProductForPrompt(
      {
        id: 22920717,
        colors: [{ title: 'مشکی' }, { title: 'آبی کاربنی' }],
        variants: [{ id: 84579122 }, { id: 84579049 }],
      },
      {
        cachedVariants: {
          '84579122': { displayName: 'شال | مشکی | گارانتی اصالت' },
          '84579049': { displayName: 'شال | آبی کاربنی | گارانتی اصالت' },
        },
      },
    );

    expect(product.variants.map((variant: any) => variant.color)).toEqual(['مشکی', 'آبی کاربنی']);
  });

  it('adds cached seller-variant images to the imported gallery when public data has one image', () => {
    const product = normalizeDigikalaProductForPrompt(
      {
        id: 23368339,
        images: { main: { url: 'https://cdn.example/primary.jpg' } },
        variants: [{ id: 101 }, { id: 102 }],
      },
      {
        cachedVariants: {
          '101': {
            imageUrls: ['https://cdn.example/black.jpg?size=large'],
          },
          '102': {
            imageUrls: ['https://cdn.example/white.jpg?size=large'],
          },
        },
      },
    );

    expect(product.images).toEqual([
      'https://cdn.example/primary.jpg',
      'https://cdn.example/black.jpg?size=large',
      'https://cdn.example/white.jpg?size=large',
    ]);
    expect(product.variants.map((variant: any) => variant.images)).toEqual([
      ['https://cdn.example/black.jpg?size=large'],
      ['https://cdn.example/white.jpg?size=large'],
    ]);
  });

  it('generates a complete prompt containing source facts and form contract', () => {
    const prompt = buildProductCopyPrompt({
      digikalaProduct: { productId: '18041103', titleFa: 'عسل چند گیاه' },
      productTypes: [],
      categories: [],
      currentForm: { title: '', variants: [] },
    });

    expect(prompt).toContain('18041103');
    expect(prompt).toContain('priceAmount');
    expect(prompt).toContain('inventoryQuantity');
    expect(prompt).toContain('attributeValues');
    expect(prompt).toContain('بر ۱۰ تقسیم');
    expect(prompt).toContain('people-first');
    expect(prompt).toContain('دسترس‌پذیری و رسانه');
    expect(prompt).toContain('قواعد تخصصی وابسته به گروه کالا');
    expect(prompt).toContain('Product/Offer structured data');
  });

  it('does not crash when a product type has missing optional metadata', () => {
    expect(
      selectProductTypeForDigikalaImport(
        [{ id: 'type-1', name: undefined, attributes: undefined } as any],
        { titleFa: 'کالا', category: 'متفرقه' },
      )?.id,
    ).toBe('type-1');
  });
});

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildProductCreationDraft,
  buildProductCreationPayload,
  type ProductCreationFormValues,
} from '@/views/admin/marketplace-product-creation/product-creation-payload';

const form: ProductCreationFormValues = {
  vendorId: 'vendor-1',
  categoryId: '9415',
  productTypeId: '12478',
  brandId: '',
  name: 'کفش آریا',
  model: 'آریا',
  saleType: 'original',
  identityType: 'common',
  isIranian: false,
  fake: false,
  packageDimensions: { width: '10', height: '20', length: '30', weight: '350' },
  description: 'توضیح واقعی',
  advantages: 'طراحی ساده',
  disadvantages: 'نیازمند بررسی جدول سایز',
  seoTitle: 'خرید کفش آریا',
  seoDescription: 'مشخصات کفش آریا را ببینید.',
  contentSections: {
    usage: ['استفاده روزمره'],
    careInstructions: ['با دستمال نرم تمیز شود'],
    packageContents: ['یک جفت کفش'],
    warnings: ['جدول سایز بررسی شود'],
    specifications: [{ key: 'weight', label: 'وزن', value: '350 گرم' }],
    imageAlt: [{ imageRef: 'main', text: 'نمای اصلی کفش آریا' }],
  },
  variants: [],
  attributes: [],
  photosDetail: { main_image: 'https://cdn.example.test/main.jpg', images: [] },
  imageUrls: 'https://cdn.example.test/main.jpg',
  basalamPricing: { primaryPrice: '', price: '', stock: '', weight: '' },
  sourceKind: 'manual',
};

describe('product creation typed content fields', () => {
  it('keeps SEO and content sections in the durable draft and submission payload', () => {
    const draft = buildProductCreationDraft(form);
    const payload = buildProductCreationPayload(form, 'digikala');

    expect(draft).toMatchObject({
      seoTitle: form.seoTitle,
      seoDescription: form.seoDescription,
      contentSections: form.contentSections,
    });
    expect(payload).toMatchObject({
      seoTitle: form.seoTitle,
      seoDescription: form.seoDescription,
      contentSections: form.contentSections,
    });
  });

  it('keeps image alt references as content metadata rather than variant identity', () => {
    const draft = buildProductCreationDraft(form);
    expect((draft.contentSections as any).imageAlt).toEqual([
      { imageRef: 'main', text: 'نمای اصلی کفش آریا' },
    ]);
    expect(JSON.stringify(draft.contentSections)).not.toContain('price');
    expect(JSON.stringify(draft.contentSections)).not.toContain('stock');
  });

  it('uses content mode and never applies operational AI fields', () => {
    const hook = readFileSync(
      resolve(
        process.cwd(),
        'src/views/admin/marketplace-product-creation/use-product-creation-ai.ts',
      ),
      'utf8',
    );
    expect(hook).toContain("mode: 'content'");
    expect(hook).toContain('schemaVersion: 1');
    expect(hook).toContain('setSeoTitle');
    expect(hook).not.toContain('options.setBrandId');
    expect(hook).not.toContain('options.setCategoryId');
    expect(hook).not.toContain('options.setVariants');
    expect(hook).not.toContain('options.setAttributes');
    expect(hook).not.toContain('options.setSaleType');
  });
});

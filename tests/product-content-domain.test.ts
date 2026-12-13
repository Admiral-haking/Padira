import { describe, expect, it } from 'vitest';
import {
  buildProductContentFacts,
  digestProductContentFacts,
  digestProductContentProposal,
  parseProductContentProposal,
  selectProductContentProfile,
  validateProductContentProposal,
  type ProductContentProposal,
  type ProductContentRequestContext,
} from '@/domain/product-content';

const context: ProductContentRequestContext = {
  marketplace: 'digikala',
  categoryId: '9415',
  productTypeId: '12478',
  categoryLabel: 'مواد اولیه قنادی',
  contextVersion: 'ctx-1',
  siteKey: 'padira',
  images: [
    { ref: 'main', url: 'https://cdn.example.test/main.jpg' },
    { ref: 'side', url: 'https://cdn.example.test/side.jpg' },
  ],
};

const validProposal: ProductContentProposal = {
  schemaVersion: 1,
  title: 'پودر کاکائو قنادی مدل آریا',
  model: 'آریا',
  description: 'پودر کاکائو قنادی مدل آریا برای استفاده در تهیه کیک و دسر عرضه می‌شود.',
  advantages: ['بسته‌بندی مشخص', 'مناسب استفاده در دستورهای قنادی'],
  disadvantages: ['ترکیبات محصول را پیش از استفاده بررسی کنید'],
  usage: ['برای تهیه کیک و دسر مطابق دستور مصرف شود'],
  careInstructions: ['در جای خشک و خنک نگهداری شود'],
  packageContents: ['یک بسته پودر کاکائو'],
  warnings: ['اطلاعات حساسیت‌زا روی بسته‌بندی بررسی شود'],
  specifications: [
    { key: 'weight', label: 'وزن بسته‌بندی', value: '350 گرم' },
    { key: 'ingredients', label: 'ترکیبات', value: 'طبق اطلاعات درج‌شده روی بسته' },
  ],
  seoTitle: 'خرید پودر کاکائو قنادی مدل آریا',
  seoDescription: 'مشخصات و اطلاعات پودر کاکائو قنادی مدل آریا را مشاهده کنید.',
  imageAlt: [
    { imageRef: 'main', text: 'نمای بسته‌بندی پودر کاکائو قنادی مدل آریا' },
    { imageRef: 'side', text: 'نمای جانبی بسته‌بندی پودر کاکائو قنادی مدل آریا' },
  ],
  attributeSuggestions: [],
  evidence: [],
  needsReview: [],
};

describe('product content domain', () => {
  it('selects a specialist profile from the category/title without trusting the model', () => {
    expect(selectProductContentProfile({ categoryLabel: 'مواد اولیه قنادی' })).toBe('ingredients');
    expect(selectProductContentProfile({ categoryLabel: 'ابزار قنادی' })).toBe('tools');
    expect(selectProductContentProfile({ categoryLabel: 'کالای عمومی' })).toBe('generic');
  });

  it('builds provenance facts and excludes secrets and operational fields', () => {
    const facts = buildProductContentFacts({
      context,
      instruction: 'توضیحات واقعی و دقیق بنویس',
      draft: {
        title: 'پودر کاکائو آریا',
        model: 'آریا',
        description: 'توضیح منبع',
        brandId: 'private-brand-id',
        supplierCode: 'private-sku',
        price: 990000,
        stock: 5,
        apiKey: 'must-not-appear',
      },
    });

    expect(facts.some((fact) => fact.path === 'draft.title')).toBe(true);
    expect(facts.every((fact) => fact.source.retrievedAt)).toBe(true);
    expect(facts.map((fact) => JSON.stringify(fact)).join('\n')).not.toContain('must-not-appear');
    expect(facts.some((fact) => /brandId|supplierCode|price|stock|apiKey/.test(fact.path))).toBe(
      false,
    );
  });

  it('parses only content fields and strips operational model output', () => {
    const parsed = parseProductContentProposal({
      schemaVersion: 1,
      title: 'عنوان',
      description: 'معرفی',
      seoTitle: 'SEO',
      imageAlt: [{ imageRef: 'main', text: 'تصویر اصلی' }],
      price: 100,
      stock: 20,
      supplierCode: 'bad-sku',
      targetId: 'bad-target',
      variants: [{ active: true }],
    });

    expect(parsed.title).toBe('عنوان');
    expect(parsed.imageAlt).toEqual([{ imageRef: 'main', text: 'تصویر اصلی' }]);
    expect(parsed).not.toHaveProperty('price');
    expect(parsed).not.toHaveProperty('stock');
    expect(parsed).not.toHaveProperty('supplierCode');
    expect(parsed).not.toHaveProperty('targetId');
    expect(parsed).not.toHaveProperty('variants');
  });

  it('flags unsupported claims, unsupported numbers, markup, and unknown image refs', () => {
    const proposal = parseProductContentProposal({
      ...validProposal,
      description: '<b>درمان قطعی حساسیت غذایی با وزن 999 گرم</b>',
      imageAlt: [{ imageRef: 'missing', text: 'تصویر محصول' }],
    });
    const result = validateProductContentProposal({
      proposal,
      facts: buildProductContentFacts({ context, instruction: '', draft: { title: 'پودر کاکائو آریا' } }),
      profile: 'ingredients',
      images: context.images,
    });

    expect(result.quality.valid).toBe(false);
    expect(result.quality.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ severity: 'blocking' }),
        expect.objectContaining({ path: expect.stringContaining('imageAlt') }),
      ]),
    );
    expect(result.proposal.imageAlt).toEqual([]);
  });

  it('computes a deterministic full-quality score from server rules', () => {
    const facts = buildProductContentFacts({
      context,
      instruction: '',
      draft: {
        title: validProposal.title,
        model: validProposal.model,
        description: validProposal.description,
        packageDimensions: { weight: 350 },
      },
    });
    const first = validateProductContentProposal({
      proposal: validProposal,
      facts,
      profile: 'ingredients',
      images: context.images,
    });
    const second = validateProductContentProposal({
      proposal: validProposal,
      facts: [...facts].reverse(),
      profile: 'ingredients',
      images: context.images,
    });

    expect(first.quality).toEqual(second.quality);
    expect(first.quality.valid).toBe(true);
    expect(first.quality.score).toBe(1);
    expect(digestProductContentFacts(facts)).toBe(digestProductContentFacts([...facts].reverse()));
    expect(digestProductContentProposal(validProposal)).toBe(
      digestProductContentProposal({ ...validProposal }),
    );
  });
});

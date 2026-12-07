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
  categoryLabel: 'کفش ورزشی زنانه',
  contextVersion: 'ctx-1',
  siteKey: 'ghalb-dovom',
  images: [
    { ref: 'main', url: 'https://cdn.example.test/main.jpg' },
    { ref: 'side', url: 'https://cdn.example.test/side.jpg' },
  ],
};

const validProposal: ProductContentProposal = {
  schemaVersion: 1,
  title: 'کفش ورزشی زنانه مدل آریا',
  model: 'آریا',
  description: 'کفش ورزشی زنانه مدل آریا برای استفاده روزمره و فعالیت سبک طراحی شده است.',
  advantages: ['طراحی ساده', 'وزن بسته‌بندی مشخص'],
  disadvantages: ['برای فعالیت تخصصی باید مشخصات فنی بررسی شود'],
  usage: ['استفاده روزمره'],
  careInstructions: ['با دستمال نرم تمیز شود'],
  packageContents: ['یک جفت کفش'],
  warnings: ['پیش از خرید به جدول سایز توجه کنید'],
  specifications: [
    { key: 'weight', label: 'وزن بسته‌بندی', value: '350 گرم' },
    { key: 'material', label: 'جنس', value: 'طبق اطلاعات ثبت‌شده در منبع' },
  ],
  seoTitle: 'خرید کفش ورزشی زنانه مدل آریا',
  seoDescription: 'مشخصات و اطلاعات کفش ورزشی زنانه مدل آریا را مشاهده کنید.',
  imageAlt: [
    { imageRef: 'main', text: 'نمای اصلی کفش ورزشی زنانه مدل آریا' },
    { imageRef: 'side', text: 'نمای جانبی کفش ورزشی زنانه مدل آریا' },
  ],
  attributeSuggestions: [],
  evidence: [],
  needsReview: [],
};

describe('product content domain', () => {
  it('selects a specialist profile from the category/title without trusting the model', () => {
    expect(selectProductContentProfile({ categoryLabel: 'کفش ورزشی زنانه' })).toBe('footwear');
    expect(selectProductContentProfile({ categoryLabel: 'لپ تاپ و کامپیوتر' })).toBe('digital');
    expect(selectProductContentProfile({ categoryLabel: 'کالای عمومی' })).toBe('generic');
  });

  it('builds provenance facts and excludes secrets and operational fields', () => {
    const facts = buildProductContentFacts({
      context,
      instruction: 'توضیحات واقعی و دقیق بنویس',
      draft: {
        title: 'کفش آریا',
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
      description: '<b>درمان قطعی درد پا با وزن 999 گرم</b>',
      imageAlt: [{ imageRef: 'missing', text: 'تصویر محصول' }],
    });
    const result = validateProductContentProposal({
      proposal,
      facts: buildProductContentFacts({ context, instruction: '', draft: { title: 'کفش آریا' } }),
      profile: 'footwear',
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
      profile: 'footwear',
      images: context.images,
    });
    const second = validateProductContentProposal({
      proposal: validProposal,
      facts: [...facts].reverse(),
      profile: 'footwear',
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

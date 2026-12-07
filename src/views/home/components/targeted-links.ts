import { loadCategoryTree } from '@/lib/cache';

type LinkableCategory = {
  name?: string | null;
  slug?: string | null;
  path?: string | null;
};

type TargetLink = {
  href: string;
  label: string;
};

const FALLBACK_LINKS = {
  shoes: '/store?search=%DA%A9%D9%81%D8%B4',
  bags: '/store?search=%DA%A9%DB%8C%D9%81',
  fragrance: '/store?search=%D8%B9%D8%B7%D8%B1',
  apparel: '/store?search=%D9%BE%D9%88%D8%B4%D8%A7%DA%A9',
  sizeGuide: '/store?search=%D8%B3%D8%A7%DB%8C%D8%B2',
} as const;

const TARGETS = {
  shoes: ['کفش', 'shoe', 'shoes', 'sneaker'],
  bags: ['کیف', 'bag', 'bags'],
  fragrance: ['عطر', 'ادکلن', 'perfume', 'fragrance'],
  apparel: ['پوشاک', 'لباس', 'مانتو', 'شلوار', 'shirt', 'clothes', 'apparel'],
} as const;

function normalize(value: string): string {
  return value.trim().toLowerCase().replace(/[ي]/g, 'ی').replace(/[ك]/g, 'ک');
}

function categoryHref(category?: LinkableCategory): string | null {
  const path = category?.path?.trim();
  return path ? `/store/${path}` : null;
}

function findCategory(categories: LinkableCategory[], keywords: readonly string[]): string | null {
  const normalizedKeywords = keywords.map(normalize);

  const match = categories.find((category) => {
    const haystack = normalize(`${category.name} ${category.slug} ${category.path}`);
    return normalizedKeywords.some((keyword) => haystack.includes(keyword));
  });

  return categoryHref(match);
}

export async function loadHomeTargetLinks(): Promise<
  Record<keyof typeof TARGETS | 'sizeGuide', TargetLink>
> {
  const categories = (await loadCategoryTree().catch(() => [])) as LinkableCategory[];

  const shoes = findCategory(categories, TARGETS.shoes) || FALLBACK_LINKS.shoes;
  const bags = findCategory(categories, TARGETS.bags) || FALLBACK_LINKS.bags;
  const fragrance = findCategory(categories, TARGETS.fragrance) || FALLBACK_LINKS.fragrance;
  const apparel = findCategory(categories, TARGETS.apparel) || FALLBACK_LINKS.apparel;

  return {
    shoes: { href: shoes, label: 'کفش' },
    bags: { href: bags, label: 'کیف' },
    fragrance: { href: fragrance, label: 'عطر' },
    apparel: { href: apparel, label: 'پوشاک' },
    sizeGuide: { href: shoes || FALLBACK_LINKS.sizeGuide, label: 'راهنمای سایز' },
  };
}

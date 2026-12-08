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
  ingredients: '/store?search=%D9%85%D9%88%D8%A7%D8%AF%20%D8%A7%D9%88%D9%84%DB%8C%D9%87',
  tools: '/store?search=%D8%A7%D8%A8%D8%B2%D8%A7%D8%B1%20%D9%82%D9%86%D8%A7%D8%AF%DB%8C',
  molds: '/store?search=%D9%82%D8%A7%D9%84%D8%A8%20%DA%A9%DB%8C%DA%A9',
  decoration: '/store?search=%D8%AA%D8%B2%D8%A6%DB%8C%D9%86%20%D9%82%D9%86%D8%A7%D8%AF%DB%8C',
} as const;

const TARGETS = {
  ingredients: ['مواد اولیه', 'مواد', 'ingredient', 'cocoa'],
  tools: ['ابزار', 'قنادی', 'tool', 'baking'],
  molds: ['قالب', 'پخت', 'mold', 'bake'],
  decoration: ['تزئین', 'بسته‌بندی', 'decoration', 'packaging'],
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

export async function loadHomeTargetLinks(): Promise<Record<keyof typeof TARGETS, TargetLink>> {
  const categories = (await loadCategoryTree().catch(() => [])) as LinkableCategory[];

  const ingredients = findCategory(categories, TARGETS.ingredients) || FALLBACK_LINKS.ingredients;
  const tools = findCategory(categories, TARGETS.tools) || FALLBACK_LINKS.tools;
  const molds = findCategory(categories, TARGETS.molds) || FALLBACK_LINKS.molds;
  const decoration = findCategory(categories, TARGETS.decoration) || FALLBACK_LINKS.decoration;

  return {
    ingredients: { href: ingredients, label: 'مواد اولیه' },
    tools: { href: tools, label: 'ابزار قنادی' },
    molds: { href: molds, label: 'قالب و پخت' },
    decoration: { href: decoration, label: 'تزئین و بسته‌بندی' },
  };
}

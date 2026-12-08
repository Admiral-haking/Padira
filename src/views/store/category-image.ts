import { PADIRA_FALLBACK_ASSETS } from '@/content/padira-demo-content';

const CATEGORY_FALLBACKS = [
  {
    keywords: ['مواد اولیه', 'مواد', 'ingredient', 'cocoa', 'آرد', 'رنگ خوراکی'],
    src: PADIRA_FALLBACK_ASSETS.materials,
  },
  {
    keywords: ['ابزار', 'قنادی', 'وردنه', 'ماسوره', 'tool', 'baking'],
    src: PADIRA_FALLBACK_ASSETS.tools,
  },
  {
    keywords: ['قالب', 'پخت', 'تزئین', 'بسته‌بندی', 'mold', 'decoration', 'packaging'],
    src: PADIRA_FALLBACK_ASSETS.tools,
  },
];

export const DEFAULT_CATEGORY_IMAGE = PADIRA_FALLBACK_ASSETS.materials;

export function getCategoryImageSrc(category: {
  imageId?: string | null;
  mediaId?: string | null;
  name?: string | null;
}): string {
  const mediaId = category.mediaId || category.imageId;
  if (mediaId) return `/api/media/${mediaId}`;
  const name = String(category.name ?? '').toLowerCase();
  return (
    CATEGORY_FALLBACKS.find((item) =>
      item.keywords.some((keyword) => name.includes(keyword.toLowerCase())),
    )?.src ?? DEFAULT_CATEGORY_IMAGE
  );
}

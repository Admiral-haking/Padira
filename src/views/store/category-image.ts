const CATEGORY_FALLBACKS = [
  {
    keywords: ['کفش', 'بوت', 'صندل', 'اسنیکر', 'shoe', 'boot', 'sandal', 'sneaker'],
    src: '/posters/home-assets/collection-shoes-v2.webp',
  },
  {
    keywords: ['کیف', 'اکسسوری', 'کمربند', 'wallet', 'bag', 'accessory', 'belt'],
    src: '/posters/home-assets/collection-bags-v2.webp',
  },
  {
    keywords: ['عطر', 'ادکلن', 'پوشاک', 'لباس', 'شال', 'fragrance', 'perfume', 'clothing'],
    src: '/posters/home-assets/collection-style-v2.webp',
  },
];

export const DEFAULT_CATEGORY_IMAGE = '/generated-store-assets/category-collage.png';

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

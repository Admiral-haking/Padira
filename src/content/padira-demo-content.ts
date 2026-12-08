export const PADIRA_FALLBACK_ASSETS = {
  hero: '/posters/padira-home-hero.svg',
  materials: '/posters/padira-category-materials.svg',
  tools: '/posters/padira-category-tools.svg',
  promo: '/posters/padira-category-tools.svg',
} as const;

export const PADIRA_DEMO_CATEGORIES = [
  {
    slug: 'ingredients',
    label: 'مواد اولیه',
    description: 'آرد، پودرها، رنگ و طعم‌دهنده‌های کاربردی برای شروع هر دستور.',
    imageSrc: PADIRA_FALLBACK_ASSETS.materials,
  },
  {
    slug: 'tools',
    label: 'ابزار قنادی',
    description: 'ابزارهای دقیق و خوش‌دست برای آماده‌سازی و تزئین.',
    imageSrc: PADIRA_FALLBACK_ASSETS.tools,
  },
  {
    slug: 'baking-molds',
    label: 'قالب و پخت',
    description: 'قالب‌های کاربردی برای کیک، دسر و شیرینی‌های خانگی.',
    imageSrc: PADIRA_FALLBACK_ASSETS.tools,
  },
  {
    slug: 'decoration-packaging',
    label: 'تزئین و بسته‌بندی',
    description: 'جزئیات آخر برای ارائهٔ تمیز و حرفه‌ای محصولات دست‌ساز.',
    imageSrc: PADIRA_FALLBACK_ASSETS.materials,
  },
] as const;

export const PADIRA_DEMO_COPY = {
  hero: {
    title: 'مواد اولیه و ابزار قنادی را یکجا ببین',
    description: 'برای هر دستور، از انتخاب مواد تا آخرین جزئیات تزئین، آماده‌ایم.',
    action: 'ورود به فروشگاه',
    alt: 'مواد اولیه و ابزار قنادی پادیرا',
  },
  store: {
    title: 'فروشگاه لوازم قنادی',
    description: 'دسته‌بندی را انتخاب کنید یا نام ماده، ابزار یا قالب موردنظر را جست‌وجو کنید.',
    searchPlaceholder: 'جست‌وجوی ابزار، مواد اولیه یا قالب...',
  },
  search: {
    popular: ['پودر کاکائو', 'قالب کیک', 'رنگ خوراکی', 'ماسوره', 'بکینگ پودر'],
  },
  sections: {
    newest: 'تازه‌رسیده‌های کارگاه',
    popular: 'ابزارهای پرکاربرد',
    discount: 'پیشنهادهای امروز قنادی',
    categories: 'دسته‌بندی‌های لوازم قنادی',
  },
  footer: {
    bio: 'فروشگاه تخصصی مواد اولیه، ابزار و ملزومات قنادی برای خانه و کارگاه.',
  },
} as const;

const LEGACY_FALLBACK_RE = /(?:\/posters\/home-assets\/|\/generated-store-assets\/)/i;

/**
 * Returns a local, baking-supplies fallback for known legacy artwork while
 * leaving operator-uploaded media untouched.
 */
export function resolvePadiraDemoAsset(src: string | null | undefined): string {
  const value = typeof src === 'string' ? src.trim() : '';
  if (!value) return PADIRA_FALLBACK_ASSETS.hero;
  return LEGACY_FALLBACK_RE.test(value) ? PADIRA_FALLBACK_ASSETS.materials : value;
}

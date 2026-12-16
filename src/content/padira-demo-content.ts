export const PADIRA_FALLBACK_ASSETS = {
  hero: '/posters/padira-home-hero.svg',
  heroMobile: '/posters/padira-home-hero-mobile.svg',
  materials: '/posters/padira-category-materials.svg',
  tools: '/posters/padira-category-tools.svg',
  promo: '/posters/padira-category-tools.svg',
  demoCocoa: '/posters/padira-demo-cocoa.svg',
  demoGelColor: '/posters/padira-demo-gel-color.svg',
  demoBakingPowder: '/posters/padira-demo-baking-powder.svg',
  demoSpringform: '/posters/padira-demo-springform.svg',
  demoNozzles: '/posters/padira-demo-nozzles.svg',
  demoSpatula: '/posters/padira-demo-spatula.svg',
} as const;

export const PADIRA_DEMO_CATEGORIES = [
  {
    slug: 'ingredients',
    label: 'مواد اولیه',
    description: 'آرد، پودرها، رنگ و طعم‌دهنده‌های کاربردی برای شروع هر دستور.',
    imageSrc: PADIRA_FALLBACK_ASSETS.demoCocoa,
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
    imageSrc: PADIRA_FALLBACK_ASSETS.demoGelColor,
  },
] as const;

/** Local-only examples for reviewing the storefront before the admin catalog is filled. */
export const PADIRA_DEMO_CATALOG_ENABLED = process.env.NODE_ENV === 'development';

export const PADIRA_DEMO_PRODUCTS = [
  {
    id: 'demo-cocoa-powder',
    title: 'پودر کاکائو قنادی',
    detail: 'بستهٔ ۲۵۰ گرمی',
    category: 'مواد اولیه',
    samplePrice: 168000,
    imageSrc: PADIRA_FALLBACK_ASSETS.demoBakingPowder,
  },
  {
    id: 'demo-gel-color',
    title: 'رنگ خوراکی ژله‌ای',
    detail: 'قوطی ۳۰ گرمی',
    category: 'مواد اولیه',
    samplePrice: 83000,
    imageSrc: PADIRA_FALLBACK_ASSETS.materials,
  },
  {
    id: 'demo-baking-powder',
    title: 'بیکینگ‌پودر',
    detail: 'بستهٔ ۱۰۰ گرمی',
    category: 'مواد اولیه',
    samplePrice: 59000,
    imageSrc: PADIRA_FALLBACK_ASSETS.materials,
  },
  {
    id: 'demo-springform-pan',
    title: 'قالب کمربندی گرد',
    detail: 'قطر ۲۳ سانتی‌متر',
    category: 'قالب و پخت',
    samplePrice: 265000,
    imageSrc: PADIRA_FALLBACK_ASSETS.demoSpringform,
  },
  {
    id: 'demo-piping-nozzles',
    title: 'ست ماسورهٔ استیل',
    detail: '۱۲ عددی',
    category: 'ابزار قنادی',
    samplePrice: 198000,
    imageSrc: PADIRA_FALLBACK_ASSETS.demoNozzles,
  },
  {
    id: 'demo-silicone-spatula',
    title: 'لیسک سیلیکونی',
    detail: 'یک عدد',
    category: 'ابزار قنادی',
    samplePrice: 125000,
    imageSrc: PADIRA_FALLBACK_ASSETS.demoSpatula,
  },
] as const;

export const PADIRA_DEMO_COPY = {
  hero: {
    title: 'لوازم قنادی، برای هر دستور',
    description: 'مواد اولیه، قالب و ابزارهای قنادی را برای خرید روزمره یکجا پیدا کن.',
    action: 'دیدن محصولات',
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
    demoProducts: 'نمونه کالاهای قنادی',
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

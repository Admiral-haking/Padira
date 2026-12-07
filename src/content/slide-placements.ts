/**
 * Where a slide can render, and the artwork each slot expects.
 *
 * Deliberately dependency-free and kept out of the Mongoose model: the admin
 * form is a client component, and importing the model to read these would drag
 * Mongoose into the browser bundle. The model imports from here instead.
 *
 * Sizes are the ones an operator should export at — roughly 2x the CSS box, so
 * the artwork stays sharp on high-density screens. Public banner slots render
 * the full image (`contain`) inside these exact ratios; wrong-ratio artwork will
 * letterbox instead of being cropped.
 */
export const SLIDE_PLACEMENTS = {
  'home-hero': {
    label: 'اسلایدر اصلی صفحه خانه',
    desktop: '۲۸۸۰ × ۷۸۰ پیکسل',
    mobile: '۱۰۸۰ × ۶۰۸ پیکسل',
    desktopSize: [2880, 780],
    mobileSize: [1080, 608],
    desktopRatioLabel: '48:13',
    mobileRatioLabel: 'approximately 16:9',
    desktopRatio: 2880 / 780,
    mobileRatio: 1080 / 608,
    minDesktopSize: [1440, 390],
    minMobileSize: [540, 304],
    objectFit: 'contain',
    breakpoint: 900,
    formats: 'JPG، PNG، WebP و AVIF',
    maxUploadMB: 50,
    hint: 'نسبت دسکتاپ ۴۸:۱۳ و موبایل حدود ۱۶:۹ است. پرامپت پیشنهادی: بنر فروشگاهی افقی تمیز، محصول و متن کوتاه در مرکز امن، فضای خالی کافی در دو طرف، بدون نوشته ریز.',
  },
  'top-promo': {
    label: 'نوار تبلیغاتی بالای سایت',
    desktop: '۲۸۸۰ × ۱۲۰ پیکسل',
    mobile: '۱۰۸۰ × ۱۰۰ پیکسل',
    desktopSize: [2880, 120],
    mobileSize: [1080, 100],
    desktopRatioLabel: '24:1',
    mobileRatioLabel: '10.8:1',
    desktopRatio: 2880 / 120,
    mobileRatio: 1080 / 100,
    minDesktopSize: [1440, 60],
    minMobileSize: [540, 50],
    objectFit: 'contain',
    breakpoint: 1200,
    formats: 'JPG، PNG، WebP و AVIF',
    maxUploadMB: 50,
    hint: 'نوار تمام‌عرض است: ۶۰ پیکسل در دسکتاپ و ۴۰ پیکسل در موبایل. پیام را یک‌خطی، درشت و در مرکز امن نگه دارید.',
  },
  'home-banner': {
    label: 'بنر میانی صفحه خانه',
    desktop: '۲۴۰۰ × ۶۰۰ پیکسل',
    mobile: '۱۰۸۰ × ۵۴۰ پیکسل',
    desktopSize: [2400, 600],
    mobileSize: [1080, 540],
    desktopRatioLabel: '4:1',
    mobileRatioLabel: '2:1',
    desktopRatio: 2400 / 600,
    mobileRatio: 1080 / 540,
    minDesktopSize: [1200, 300],
    minMobileSize: [540, 270],
    objectFit: 'contain',
    breakpoint: 900,
    formats: 'JPG، PNG، WebP و AVIF',
    maxUploadMB: 50,
    hint: 'نسبت دسکتاپ ۴:۱ و موبایل ۲:۱ است. پرامپت پیشنهادی: بنر کمپین فروشگاهی با محصول واضح، تیتر کوتاه، ترکیب‌بندی مرکزی و حاشیه امن.',
  },
} as const;

/**
 * Which viewport a slide renders on.
 *
 * `both` is how slides have always worked: one desktop file, one mobile file,
 * one link, shown everywhere. The other two let a slot run an independent
 * rotation per viewport — a phone hero can carry five slides while the desktop
 * hero carries two, with different artwork and different destinations. A
 * `mobile` slide therefore needs no desktop artwork at all, which is the whole
 * point of it.
 */
export const SLIDE_DEVICES = {
  both: {
    label: 'دسکتاپ و موبایل',
    hint: 'هر دو تصویر لازم است و هر تصویر فقط در دستگاه مربوط به خودش نمایش داده می‌شود.',
  },
  desktop: {
    label: 'فقط دسکتاپ',
    hint: 'فقط روی نمایشگرهای بزرگ دیده می‌شود و فقط تصویر دسکتاپ نیاز دارد.',
  },
  mobile: {
    label: 'فقط موبایل',
    hint: 'فقط روی موبایل دیده می‌شود و به تصویر دسکتاپ نیازی ندارد.',
  },
} as const;

export type SlideDevice = keyof typeof SLIDE_DEVICES;

export const SLIDE_DEVICE_KEYS = Object.keys(SLIDE_DEVICES) as SlideDevice[];

/** Fallback for documents written before slides could target a viewport. */
export const DEFAULT_SLIDE_DEVICE: SlideDevice = 'both';

export function isSlideDevice(value: unknown): value is SlideDevice {
  return typeof value === 'string' && (SLIDE_DEVICE_KEYS as string[]).includes(value);
}

/** Slides that render on wide screens (the main hero and its side column). */
export function showsOnDesktop(device: SlideDevice): boolean {
  return device !== 'mobile';
}

/** Slides that render on phones. */
export function showsOnMobile(device: SlideDevice): boolean {
  return device !== 'desktop';
}

export type SlidePlacement = keyof typeof SLIDE_PLACEMENTS;

export const SLIDE_PLACEMENT_KEYS = Object.keys(SLIDE_PLACEMENTS) as SlidePlacement[];

/** Fallback for documents written before slides had a placement. */
export const DEFAULT_SLIDE_PLACEMENT: SlidePlacement = 'home-hero';

export function isSlidePlacement(value: unknown): value is SlidePlacement {
  return typeof value === 'string' && (SLIDE_PLACEMENT_KEYS as string[]).includes(value);
}

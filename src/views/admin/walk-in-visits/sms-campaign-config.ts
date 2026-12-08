/** Shared constants for the walk-in SMS campaign panel. */

export const LOAD_FAILED = 'بارگیری اطلاعات کمپین ناموفق بود.';
export const SEND_FAILED = 'ارسال کمپین ناموفق بود.';
export const MAX_CAMPAIGN_MESSAGE_LENGTH = 500;

/** Audience size for the currently selected segment. */
export type CampaignPreview = { recipientCount: number; exceedsLimit: boolean; limit: number };

export type CampaignFeedback = { tone: 'success' | 'error'; text: string };

// Plain-text templates for promotional/informational sends. `{brand}` is
// resolved server-side from the active store, avoiding cross-store branding.
export const CAMPAIGN_PRESETS = [
  {
    id: 'announcement',
    title: 'اطلاع‌رسانی عمومی',
    subject: 'اطلاع‌رسانی فروشگاه',
    message: '{brand} | سلام، برای اطلاع از خبرها و محصولات جدید همراه ما باشید.',
  },
  {
    id: 'welcome-back',
    title: 'دعوت بازگشت مشتری',
    subject: 'دعوت بازگشت مشتریان',
    message: '{brand} | دلمان برایتان تنگ شده است. برای دیدن محصولات جدید به فروشگاه سر بزنید.',
  },
  {
    id: 'new-products',
    title: 'اطلاع محصولات جدید',
    subject: 'معرفی محصولات جدید',
    message: '{brand} | محصولات جدید فروشگاه آماده مشاهده هستند. خوشحال می‌شویم میزبان شما باشیم.',
  },
  {
    id: 'offer',
    title: 'پیشنهاد ویژه',
    subject: 'پیشنهاد ویژه مشتریان',
    message:
      '{brand} | یک پیشنهاد ویژه برای مشتریان ما آماده شده است. جزئیات را در فروشگاه ببینید.',
  },
  {
    id: 'ingredient-offer',
    title: 'مواد اولیه + کد تخفیف + لینک',
    subject: 'پیشنهاد مواد اولیه',
    message: '{brand} | مواد اولیهٔ کاربردی قنادی رسید. کد تخفیف: {offerCode} خرید: {link}',
  },
  {
    id: 'tool-restock',
    title: 'موجود شدن ابزار قنادی',
    subject: 'موجود شدن ابزار قنادی',
    message: '{brand} | ابزارهای کاربردی قنادی دوباره موجود شدند. مشاهده و خرید: {link}',
  },
] as const;

import { z } from 'zod';
import type { PadiraDisabledSystem } from '@/config/padira';

function optionalString() {
  return z
    .string()
    .trim()
    .optional()
    .transform((value) => value ?? '');
}

function optionalUrl(message: string) {
  return z
    .string()
    .trim()
    .optional()
    .refine((value) => !value || /^https?:\/\/.+/i.test(value), { message })
    .transform((value) => value ?? '');
}

function numericString(message: string, fallback = '5') {
  return z
    .string()
    .trim()
    .optional()
    .refine((value) => !value || /^\d+$/.test(value), { message })
    .transform((value) => (value && value.length > 0 ? value : fallback));
}

export const configFieldsSchema = z.object({
  smsSignature: optionalString(),
  marketingWhatsAppLink: optionalUrl('لینک واتساپ معتبر نیست'),
  lowStockThreshold: numericString('فقط عدد وارد کنید'),
  marketplaceStockBuffer: numericString('فقط عدد وارد کنید', '0').refine(
    (value) => Number(value) >= 0,
    { message: 'ذخیره ایمنی نمی‌تواند منفی باشد' },
  ),
  maintenanceMode: z.boolean(),
  showDigikalaOfferOnProductCards: z.boolean(),
  inventoryAutoReconcileEnabled: z.boolean(),
  torobOrderTrackingEnabled: z.boolean(),
  balePurchaseNotificationsEnabled: z.boolean(),
  baleBotToken: optionalString(),
  baleAdminChatIds: optionalString(),
  baleAutoRegisterAdmins: z.boolean(),
  baleSendPhotosEnabled: z.boolean(),
  baleNotifyStatusChanges: z.boolean(),
  baleNotifyCancellations: z.boolean(),
  baleNotifyLowStock: z.boolean(),
  baleDailySummaryEnabled: z.boolean(),
  baleMessageTemplate: optionalString(),
  aiProvider: z
    .string()
    .trim()
    .optional()
    .transform((value) =>
      value === 'deepseek' || value === 'codex' || value === 'auto' ? value : 'openai',
    ),
  gscServiceAccount: optionalString(),
  gscSiteUrl: optionalString(),
  googleApiProxyUrl: optionalString(),
  assistantAiProvider: z
    .string()
    .trim()
    .optional()
    .transform((value) =>
      value === 'ollama' ||
      value === 'deepseek' ||
      value === 'openai' ||
      value === 'codex' ||
      value === 'auto'
        ? value
        : 'off',
    ),
  seoAiEnabled: z.boolean(),
  seoCronBatchSize: numericString('فقط عدد وارد کنید', '30'),
  seoCronSuggestBatchSize: numericString('فقط عدد وارد کنید', '8'),
  seoCronInspectLimit: numericString('فقط عدد وارد کنید', '40'),
  syncWorkerTickSeconds: numericString('فقط عدد وارد کنید', '5'),
  ordersSyncPeriodMinutes: numericString('فقط عدد وارد کنید', '1'),
  stockFromServicesPeriodMinutes: numericString('فقط عدد وارد کنید', '2'),
  stockToServicesPeriodMinutes: numericString('فقط عدد وارد کنید', '1'),
  holooAutoSweepPeriodMinutes: numericString('فقط عدد وارد کنید', '2'),
  seoLightPeriodMinutes: numericString('فقط عدد وارد کنید', '10'),
  seoMidPeriodMinutes: numericString('فقط عدد وارد کنید', '60'),
  seoHeavyPeriodMinutes: numericString('فقط عدد وارد کنید', '1440'),
});

export type ConfigFieldValues = z.infer<typeof configFieldsSchema>;
export type ConfigFieldKey = keyof ConfigFieldValues;

export const CONFIG_FIELD_DEFAULTS: ConfigFieldValues = {
  smsSignature: '',
  marketingWhatsAppLink: '',
  lowStockThreshold: '5',
  marketplaceStockBuffer: '0',
  maintenanceMode: false,
  showDigikalaOfferOnProductCards: true,
  inventoryAutoReconcileEnabled: true,
  torobOrderTrackingEnabled: false,
  balePurchaseNotificationsEnabled: false,
  baleBotToken: '',
  baleAdminChatIds: '',
  baleAutoRegisterAdmins: false,
  baleSendPhotosEnabled: true,
  baleNotifyStatusChanges: true,
  baleNotifyCancellations: true,
  baleNotifyLowStock: false,
  baleDailySummaryEnabled: false,
  baleMessageTemplate: '',
  aiProvider: 'openai',
  gscServiceAccount: '',
  gscSiteUrl: '',
  googleApiProxyUrl: '',
  assistantAiProvider: 'off',
  seoAiEnabled: false,
  seoCronBatchSize: '30',
  seoCronSuggestBatchSize: '8',
  seoCronInspectLimit: '40',
  syncWorkerTickSeconds: '5',
  ordersSyncPeriodMinutes: '1',
  stockFromServicesPeriodMinutes: '2',
  stockToServicesPeriodMinutes: '1',
  holooAutoSweepPeriodMinutes: '2',
  seoLightPeriodMinutes: '10',
  seoMidPeriodMinutes: '60',
  seoHeavyPeriodMinutes: '1440',
};

export const RECOMMENDED_SCHEDULE_CONFIG: Partial<ConfigFieldValues> = {
  syncWorkerTickSeconds: '5',
  ordersSyncPeriodMinutes: '1',
  stockFromServicesPeriodMinutes: '2',
  stockToServicesPeriodMinutes: '1',
  holooAutoSweepPeriodMinutes: '2',
  seoLightPeriodMinutes: '10',
  seoMidPeriodMinutes: '60',
  seoHeavyPeriodMinutes: '1440',
};

export const REQUIRED_CONFIG_FIELD_KEYS: ConfigFieldKey[] = [];

export type ConfigFieldInputType = 'text' | 'textarea' | 'url' | 'switch' | 'tel' | 'select';

export interface ConfigFieldDefinition {
  key: ConfigFieldKey;
  label: string;
  disabledSystem?: PadiraDisabledSystem;
  helperText?: string;
  placeholder?: string;
  type?: ConfigFieldInputType;
  envKey?: string;
  required?: boolean;
  rows?: number;
  /** Options for type === 'select'. */
  options?: Array<{ value: string; label: string }>;
}

export interface ConfigSectionDefinition {
  id: string;
  title: string;
  subtitle: string;
  fields: ConfigFieldDefinition[];
}

export const CONFIG_SECTIONS: ConfigSectionDefinition[] = [
  {
    id: 'storefront',
    title: 'نمایش فروشگاه',
    subtitle: 'کنترل اجزای اختیاری که زیر کارت کالاهای سایت نشان داده می‌شوند.',
    fields: [
      {
        key: 'showDigikalaOfferOnProductCards',
        label: 'نمایش پیشنهاد دیجی‌کالا زیر کارت کالا',
        disabledSystem: 'digikala',
        helperText:
          'فقط کارت «خرید از دیجی‌کالا» را برای کالاهای دارای لینک معتبر نشان یا پنهان می‌کند؛ اتصال، قیمت، موجودی و همگام‌سازی دیجی‌کالا تغییر نمی‌کند.',
        type: 'switch',
      },
    ],
  },
  {
    id: 'notifications',
    title: 'پیامک و مارکتینگ',
    subtitle: 'اطلاعاتی که به پیامک‌ها و کانال‌های ارتباطی اضافه می‌شود.',
    fields: [
      {
        key: 'smsSignature',
        label: 'امضای انتهای پیامک',
        helperText: 'در انتهای تمام پیامک‌ها اضافه می‌شود.',
        placeholder: 'نام فروشگاه شما',
      },
      {
        key: 'marketingWhatsAppLink',
        label: 'لینک واتساپ فروش',
        helperText: 'در صفحه تماس و پیامک‌های پیگیری استفاده خواهد شد.',
        placeholder: 'https://wa.me/98xxxxxxxxxx',
        type: 'url',
      },
      {
        key: 'lowStockThreshold',
        label: 'آستانه هشدار اتمام موجودی',
        helperText: 'وقتی موجودی محصول به این عدد برسد هشدار ارسال می‌شود.',
        placeholder: '5',
      },
    ],
  },
  {
    id: 'ops',
    title: 'عملیات و نگهداشت',
    subtitle: 'حالت تعمیر و نگهداشت سراسری فروشگاه.',
    fields: [
      {
        key: 'maintenanceMode',
        label: 'حالت تعمیرات',
        helperText: 'در حال حاضر فقط برای اطلاع داخلی استفاده می‌شود.',
        type: 'switch',
      },
      {
        key: 'inventoryAutoReconcileEnabled',
        label: 'اصلاح خودکار اختلاف موجودی مارکت‌پلیس',
        disabledSystem: 'marketplaces',
        helperText:
          'اگر روشن باشد، سیستم اختلاف موجودی‌های لینک‌شده را در syncهای دوره‌ای به‌صورت خودکار پیدا و اصلاح می‌کند.',
        type: 'switch',
      },
      {
        key: 'marketplaceStockBuffer',
        label: 'ذخیره ایمنی مارکت‌پلیس',
        disabledSystem: 'marketplaces',
        helperText:
          'به‌صورت پیش‌فرض صفر است تا موجودی مارکت‌پلیس دقیقاً با موجودی سایت برابر باشد؛ در صورت نیاز عدد مثبت وارد کنید.',
        placeholder: '0',
      },
    ],
  },
  {
    id: 'integrations',
    title: 'یکپارچه‌سازی‌ها',
    subtitle: 'اتصال به سرویس‌های بیرونی و رهگیری سفارش.',
    fields: [
      {
        key: 'torobOrderTrackingEnabled',
        label: 'رهگیری سفارشات ترب (Torob)',
        disabledSystem: 'marketplaces',
        helperText: 'با فعال‌سازی این گزینه، ترب می‌تواند از طریق API از وضعیت سفارشات مطلع شود.',
        type: 'switch',
      },
      {
        key: 'balePurchaseNotificationsEnabled',
        label: 'اعلان خرید موفق در بله',
        helperText:
          'بعد از پرداخت موفق سایت یا ثبت سفارش مارکت‌پلیس، پیام کامل و تفکیک‌شده برای ادمین‌های بله ارسال می‌شود.',
        type: 'switch',
      },
      {
        key: 'baleBotToken',
        label: 'توکن ربات بله',
        helperText: 'توکن دریافت‌شده از @botfather در بله.',
        placeholder: '123456789:token',
      },
      {
        key: 'baleAdminChatIds',
        label: 'آی‌دی ادمین‌های بله',
        helperText: 'هر چت‌آی‌دی را با خط جدید، کاما یا ویرگول فارسی جدا کنید.',
        placeholder: '123456789\n987654321',
        type: 'textarea',
        rows: 4,
      },
      {
        key: 'baleAutoRegisterAdmins',
        label: 'ثبت خودکار ادمین با /start',
        helperText: 'اگر روشن باشد، فرستنده /start به لیست ادمین‌های بله اضافه می‌شود.',
        type: 'switch',
      },
      {
        key: 'baleSendPhotosEnabled',
        label: 'ارسال عکس کالا',
        helperText:
          'برای هر آیتم سفارش، عکس کالا با نسخه اصلی/کیفیت بهتر و کپشن کامل همان پلتفرم ارسال می‌شود.',
        type: 'switch',
      },
      {
        key: 'baleNotifyStatusChanges',
        label: 'اعلان تغییر وضعیت سفارش',
        helperText: 'تغییر مرحله سفارش سایت برای ادمین‌ها ارسال شود.',
        type: 'switch',
      },
      {
        key: 'baleNotifyCancellations',
        label: 'اعلان لغو و مرجوعی',
        helperText: 'لغو و مرجوعی سفارش‌ها جداگانه اطلاع‌رسانی شود.',
        type: 'switch',
      },
      {
        key: 'baleNotifyLowStock',
        label: 'اعلان کمبود موجودی',
        helperText: 'بعد از خرید، کالاهای نزدیک به آستانه موجودی گزارش شوند.',
        type: 'switch',
      },
      {
        key: 'baleDailySummaryEnabled',
        label: 'خلاصه فروش روزانه',
        helperText: 'فعال‌سازی گزارش روزانه فروش برای اتصال به زمان‌بند.',
        type: 'switch',
      },
      {
        key: 'baleMessageTemplate',
        label: 'قالب سفارشی پیام',
        helperText:
          'اختیاری؛ فعلا پیام‌های عملیاتی بله از قالب‌های استاندارد جداگانه سایت، دیجی‌کالا، اسنپ‌شاپ و باسلام ساخته می‌شوند.',
        placeholder: 'سفارش {{orderNumber}} با مبلغ {{amount}} ثبت شد.',
        type: 'textarea',
        rows: 3,
      },
    ],
  },
  {
    id: 'schedules',
    title: 'زمان‌بندی سئو',
    subtitle: 'فاصله اجرای jobهای سئو را کنترل کنید.',
    fields: [
      {
        key: 'syncWorkerTickSeconds',
        label: 'تیک worker اصلی (ثانیه)',
        disabledSystem: 'worker',
        helperText: 'هر چند ثانیه worker وضعیت صف و jobهای آماده اجرا را بررسی کند.',
        placeholder: '5',
      },
      {
        key: 'ordersSyncPeriodMinutes',
        label: 'دریافت سفارش‌ها از مارکت‌پلیس‌ها (دقیقه)',
        disabledSystem: 'worker',
        helperText: 'فاصله ساخت job برای دریافت سفارش‌های جدید دیجی‌کالا، باسلام و اسنپ.',
        placeholder: '1',
      },
      {
        key: 'stockFromServicesPeriodMinutes',
        label: 'دریافت کالا/موجودی از سرویس‌ها (دقیقه)',
        disabledSystem: 'worker',
        helperText: 'فاصله sync واریانت‌ها و اطلاعات موجودی از مارکت‌پلیس‌ها به کش داخلی.',
        placeholder: '2',
      },
      {
        key: 'stockToServicesPeriodMinutes',
        label: 'ارسال موجودی سایت به سرویس‌ها (دقیقه)',
        disabledSystem: 'worker',
        helperText: 'فاصله push موجودی سایت و اصلاح اختلاف‌ها به مارکت‌پلیس‌ها.',
        placeholder: '1',
      },
      {
        key: 'holooAutoSweepPeriodMinutes',
        label: 'sweep خودکار هلو (دقیقه)',
        disabledSystem: 'holoo',
        helperText: 'فاصله بررسی فاکتور/مرجوعی‌های ارسال‌نشده به هلو.',
        placeholder: '2',
      },
      {
        key: 'seoLightPeriodMinutes',
        label: 'SEO سبک (دقیقه)',
        helperText: 'دریافت trend و بهینه‌سازی سبک صفحات ضعیف.',
        placeholder: '10',
      },
      {
        key: 'seoMidPeriodMinutes',
        label: 'SEO میانی (دقیقه)',
        helperText: 'بازبینی ایندکس، sitemap و وضعیت Google Search Console.',
        placeholder: '60',
      },
      {
        key: 'seoHeavyPeriodMinutes',
        label: 'SEO سنگین (دقیقه)',
        helperText: 'کارهای پرهزینه‌تر مثل پیشنهاد محتوا، FAQ، noindex و landing.',
        placeholder: '1440',
      },
    ],
  },
  {
    id: 'ai',
    title: 'هوش مصنوعی',
    subtitle: 'انتخاب موتور هوش مصنوعی برای کمک به ویرایش محصولات و محتوا.',
    fields: [
      {
        key: 'aiProvider',
        label: 'موتور هوش مصنوعی',
        helperText:
          'حالت خودکار فقط DeepSeek را امتحان می‌کند؛ fallback خودکار به Codex پیش‌فرض خاموش است و فقط با فعال‌سازی اضطراری سرور انجام می‌شود.',
        type: 'select',
        options: [
          { value: 'openai', label: 'OpenAI (پیشنهادی)' },
          { value: 'deepseek', label: 'DeepSeek' },
          { value: 'codex', label: 'Codex (از gateway داخلی)' },
          { value: 'auto', label: 'خودکار: فقط DeepSeek' },
        ],
      },
    ],
  },
  {
    id: 'seo',
    title: 'سئو و گوگل',
    subtitle: 'اتصال Search Console، تحلیل خودکار سئو و مسیر امن خروجی به APIهای گوگل.',
    fields: [
      {
        key: 'gscServiceAccount',
        label: 'JSON سرویس‌اکانت Google',
        helperText:
          'کل محتوای فایل JSON سرویس‌اکانت را وارد کنید. همان ایمیل باید در Google Search Console دسترسی داشته باشد.',
        placeholder: '{"type":"service_account","client_email":"...","private_key":"..."}',
        type: 'textarea',
        rows: 5,
        envKey: 'GSC_SERVICE_ACCOUNT_JSON',
      },
      {
        key: 'gscSiteUrl',
        label: 'Property سرچ کنسول',
        helperText: 'مثلاً http://62.3.41.87/ یا دامنهٔ اختصاصی پادیرا',
        placeholder: 'http://62.3.41.87/',
        envKey: 'GSC_SITE_URL',
      },
      {
        key: 'googleApiProxyUrl',
        label: 'Proxy خروجی Google / Xray',
        helperText:
          'برای عبور از محدودیت‌ها آدرس proxy محلی Xray را وارد کنید؛ مثل socks5://127.0.0.1:10808 یا http://127.0.0.1:8080. لینک‌های vless/vmess باید اول توسط Xray به proxy محلی تبدیل شوند.',
        placeholder: 'socks5://127.0.0.1:10808',
        type: 'textarea',
        rows: 3,
        envKey: 'GOOGLE_API_PROXY_URL',
      },
      {
        key: 'assistantAiProvider',
        label: 'موتور دستیارهای هوش مصنوعی',
        helperText:
          'برای دستیار WMS، دستیار سئو، تولید مقاله بلاگ، متن پاپ‌آپ و جست‌وجوی وب سئو. «خاموش» یعنی هیچ‌کدام فراخوانی نمی‌کنند. «Ollama» رایگان و محلی است ولی روی CPU کند است و نیاز به نصب ollama و pull یک مدل متنی دارد. جست‌وجوی وب فقط با OpenAI کار می‌کند چون مرورگر لازم دارد.',
        type: 'select',
        envKey: 'ASSISTANT_AI_PROVIDER',
        options: [
          { value: 'off', label: 'خاموش' },
          { value: 'ollama', label: 'Ollama (محلی، رایگان)' },
          { value: 'deepseek', label: 'DeepSeek' },
          { value: 'openai', label: 'OpenAI' },
          { value: 'codex', label: 'Codex (از gateway داخلی)' },
          { value: 'auto', label: 'خودکار: فقط DeepSeek' },
        ],
      },
      {
        key: 'seoAiEnabled',
        label: 'تولید محتوای سئو با هوش مصنوعی',
        helperText:
          'خاموش باشد، موتور سئو فقط تحلیل و امتیازدهی می‌کند و هیچ هزینه‌ای بابت هوش مصنوعی ندارد. روشن کردن آن، بازنویسی متا، FAQ، متن صفحات و ساخت صفحات فرود را فعال می‌کند — پرمصرف‌ترین بخش سیستم است چون کل کاتالوگ را دوره‌ای پردازش می‌کند.',
        type: 'switch',
        envKey: 'SEO_AI_ENABLED',
      },
      {
        key: 'seoCronBatchSize',
        label: 'Batch موتور سئو',
        helperText: 'تعداد صفحات قابل ترمیم در هر اجرای کرون سبک.',
        placeholder: '30',
      },
      {
        key: 'seoCronSuggestBatchSize',
        label: 'Batch پیشنهاد محتوا',
        helperText: 'تعداد پیشنهادهای بازنویسی/FAQ در اجرای سنگین.',
        placeholder: '8',
      },
      {
        key: 'seoCronInspectLimit',
        label: 'سقف URL Inspection',
        helperText: 'تعداد URL برای بررسی وضعیت ایندکس در اجرای سنگین. سهمیه گوگل محدود است.',
        placeholder: '40',
      },
    ],
  },
];

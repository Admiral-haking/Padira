import type { SmsTemplateKind } from '@/hooks/admin/site-settings/hooks';

export interface SmsTemplateFieldDefinition {
  key: string;
  label: string;
  description?: string;
  sample?: string;
  optional?: boolean;
}

export interface SmsTemplatePreset {
  kind: SmsTemplateKind;
  title: string;
  summary: string;
  recommendedTemplate?: string;
  recommendedMessage?: string;
  helperText?: string;
  docAnchor?: string;
  comingSoon?: boolean;
  fields: SmsTemplateFieldDefinition[];
  recommendedOrder?: string[];
}

export const SMS_TEMPLATE_PRESETS: SmsTemplatePreset[] = [
  {
    kind: 'loginCode',
    title: 'ورود با کد یکبار مصرف',
    summary: 'در فرآیند ورود/ثبت‌نام مشتری ارسال می‌شود.',
    recommendedTemplate: 'Otp',
    helperText:
      'فقط code را به عنوان param1 بگذارید. برای ورود خودکار، خط آخر قالب را به‌صورت ثابت با @padira #%param1% بنویسید؛ پارامتر دوم لازم نیست چون قاصدک فاصله در پارامتر را رد می‌کند.',
    docAnchor: '#VerificationOldBox',
    fields: [
      {
        key: 'code',
        label: 'code',
        description: 'کد تایید ۴ یا ۵ رقمی تولید شده توسط سیستم',
        sample: '742195',
      },
    ],
    recommendedOrder: ['code'],
  },
  {
    kind: 'orderConfirmation',
    title: 'تایید ثبت سفارش',
    summary: 'بعد از ایجاد فاکتور پرداخت‌شده برای کاربر ارسال می‌شود.',
    recommendedTemplate: 'OrderConfirmation',
    recommendedMessage:
      '{brand} | سلام {name}، سفارش {order} با مبلغ {total} تومان ثبت شد. {transport}',
    helperText: 'مقادیر از تابع buildInvoiceSmsData استخراج می‌شوند.',
    docAnchor: '#SendOtpWithParams',
    fields: [
      {
        key: 'name',
        label: 'name',
        description: 'نام کامل خریدار (fname + lname)',
        sample: 'علی رضایی',
      },
      {
        key: 'fname',
        label: 'fname',
        description: 'نام کوچک خریدار',
        sample: 'علی',
        optional: true,
      },
      {
        key: 'lname',
        label: 'lname',
        description: 'نام خانوادگی خریدار',
        sample: 'رضایی',
        optional: true,
      },
      {
        key: 'order',
        label: 'order',
        description: 'شماره سفارش/فاکتور',
        sample: 'INV-1458',
      },
      {
        key: 'invoice',
        label: 'invoice',
        description: 'همان شماره فاکتور (alias فیلد order)',
        sample: 'INV-1458',
        optional: true,
      },
      {
        key: 'total',
        label: 'total',
        description: 'مبلغ کل پرداختی (به ریال)',
        sample: '1850000',
      },
      {
        key: 'subtotal',
        label: 'subtotal',
        description: 'جمع جزء قبل از کسر مبلغ',
        sample: '1900000',
        optional: true,
      },
      {
        key: 'discount',
        label: 'discount',
        description: 'مبلغ کسرشده از فاکتور',
        sample: '50000',
        optional: true,
      },
      {
        key: 'shipping',
        label: 'shipping',
        description: 'هزینه ارسال',
        sample: '25000',
        optional: true,
      },
      {
        key: 'transport',
        label: 'transport',
        description: 'روش ارسال/پیک انتخابی',
        sample: 'پست پیشتاز',
        optional: true,
      },
    ],
    recommendedOrder: ['name', 'order', 'total', 'transport'],
  },
  {
    kind: 'paymentReceipt',
    title: 'رسید پرداخت',
    summary: 'پس از تایید تراکنش بانکی برای مشتری ارسال خواهد شد.',
    recommendedTemplate: 'PaymentReceipt',
    recommendedMessage:
      '{brand} | پرداخت سفارش {orderNumber} به مبلغ {amount} تومان با موفقیت انجام شد.',
    helperText:
      'پس از ثبت موفق پرداخت ارسال می‌شود؛ برای جلوگیری از پیام تکراری، فقط در صورت نیاز فعالش کنید.',
    docAnchor: '#SendOtpWithParams',
    fields: [
      {
        key: 'amount',
        label: 'amount',
        description: 'مبلغ پرداخت',
        sample: '250000',
      },
      {
        key: 'orderNumber',
        label: 'orderNumber',
        description: 'شماره سفارش مرتبط',
        sample: 'INV-2734',
      },
      {
        key: 'referenceId',
        label: 'referenceId',
        description: 'کد پیگیری درگاه',
        sample: '1234567890',
      },
      {
        key: 'gateway',
        label: 'gateway',
        description: 'نام درگاه یا بانک',
        sample: 'زرین‌پال',
        optional: true,
      },
      {
        key: 'paidAt',
        label: 'paidAt',
        description: 'تاریخ/زمان پرداخت',
        sample: '1403/02/12 18:24',
        optional: true,
      },
    ],
    recommendedOrder: ['amount', 'referenceId', 'orderNumber'],
  },
  {
    kind: 'orderProcessing',
    title: 'شروع آماده‌سازی سفارش',
    summary: 'با ورود سفارش به مرحله آماده‌سازی ارسال می‌شود.',
    recommendedTemplate: 'OrderProcessing',
    recommendedMessage:
      '{brand} | سلام {name}، سفارش {order} در حال آماده‌سازی است و به‌زودی ارسال می‌شود.',
    helperText: 'برای ارسال این پیام، مرحله سفارش را در پنل مدیریت به «در حال انجام» تغییر دهید.',
    docAnchor: '#SendOtpWithParams',
    fields: [
      { key: 'name', label: 'name', description: 'نام خریدار', sample: 'علی رضایی' },
      { key: 'order', label: 'order', description: 'شماره سفارش', sample: 'INV-1458' },
      {
        key: 'transport',
        label: 'transport',
        description: 'روش ارسال',
        sample: 'پست پیشتاز',
        optional: true,
      },
    ],
    recommendedOrder: ['name', 'order'],
  },
  {
    kind: 'shipmentTracking',
    title: 'رهگیری ارسال',
    summary: 'وقتی سفارش به وضعیت «ارسال شد» می‌رسد به کاربر پیامک می‌شود.',
    recommendedTemplate: 'ShipmentTracking',
    recommendedMessage:
      '{brand} | سفارش {orderNumber} ارسال شد. کد رهگیری {transportName}: {trackingCode}',
    helperText: 'در آپدیت مرحله بسته‌بندی/پست مقداردهی می‌گردد.',
    docAnchor: '#SendOtpWithParams',
    fields: [
      {
        key: 'trackingCode',
        label: 'trackingCode',
        description: 'کد رهگیری شرکت حمل‌ونقل',
        sample: 'PX458795621IR',
      },
      {
        key: 'orderNumber',
        label: 'orderNumber',
        description: 'شماره سفارش',
        sample: 'INV-1520',
      },
      {
        key: 'transportName',
        label: 'transportName',
        description: 'نام سرویس ارسال',
        sample: 'تیپاکس',
        optional: true,
      },
    ],
    recommendedOrder: ['trackingCode', 'orderNumber', 'transportName'],
  },
  {
    kind: 'reviewRequest',
    title: 'دعوت به ثبت نظر',
    summary: 'پس از اتمام سفارش لینک فرم ثبت نظر برای خریدار ارسال می‌شود.',
    recommendedTemplate: 'ReviewRequest',
    recommendedMessage:
      '{brand} | سلام {name}، نظر شما درباره سفارش {order} برای ما ارزشمند است: http://62.3.41.87/review/{token}',
    helperText:
      'کد تایید و token فرم به ترتیب ارسال می‌شود. لینک کامل را ثابت داخل متن قالب بگذارید، مثل http://62.3.41.87/review/%Token%',
    docAnchor: '#SendOtpWithParams',
    fields: [
      {
        key: 'code',
        label: 'code',
        description: 'کد یکبار مصرف تایید فرم',
        sample: '482915',
      },
      {
        key: 'order',
        label: 'order',
        description: 'شماره سفارش/فاکتور',
        sample: 'INV-2048',
        optional: true,
      },
      {
        key: 'token',
        label: 'token',
        description: 'توکن فرم ثبت نظر؛ لینک کامل باید ثابت داخل متن قالب باشد',
        sample: 'abc123xyz',
      },
      {
        key: 'name',
        label: 'name',
        description: 'نام خریدار در صورت ثبت در فاکتور',
        sample: 'مریم اکبری',
        optional: true,
      },
    ],
    recommendedOrder: ['code', 'token', 'order'],
  },
  {
    kind: 'orderCompleted',
    title: 'تکمیل سفارش',
    summary: 'پس از تحویل/اتمام سفارش برای مشتری ارسال می‌شود.',
    recommendedTemplate: 'OrderCompleted',
    recommendedMessage: '{brand} | سلام {name}، سفارش {order} تکمیل شد. از خرید شما سپاسگزاریم.',
    helperText: 'این پیام مستقل از دعوت ثبت نظر است و فقط در صورت نیاز فعالش کنید.',
    docAnchor: '#SendOtpWithParams',
    fields: [
      { key: 'name', label: 'name', description: 'نام خریدار', sample: 'علی رضایی' },
      { key: 'order', label: 'order', description: 'شماره سفارش', sample: 'INV-1458' },
      {
        key: 'trackingCode',
        label: 'trackingCode',
        description: 'کد رهگیری مرسوله',
        sample: '123456789',
        optional: true,
      },
    ],
    recommendedOrder: ['name', 'order'],
  },
  {
    kind: 'stockNotification',
    title: 'اطلاع موجود شدن کالا',
    summary: 'وقتی کالای ناموجودی که مشتری درخواست داده دوباره موجود شود، برایش ارسال می‌شود.',
    recommendedTemplate: 'StockNotification',
    recommendedMessage:
      '{brand} | کالای «{title}» دوباره موجود شد. خرید: http://62.3.41.87/p/{productId}',
    helperText:
      'برای لینک کالا، متن قالب قاصدک را با لینک ثابت بسازید: http://62.3.41.87/p/%param2% . پارامتر دوم productId است و جداکننده ندارد.',
    docAnchor: '#SendOtpWithParams',
    fields: [
      {
        key: 'title',
        label: 'title',
        description: 'عنوان کالایی که موجود شده است',
        sample: 'عسل طبیعی کوهی',
      },
      {
        key: 'productId',
        label: 'productId',
        description: 'شناسه کالا برای ساخت لینک کوتاه /p/{id}',
        sample: '6a338060d6e176a36f7859ba',
        optional: true,
      },
    ],
    recommendedOrder: ['title', 'productId'],
  },
  {
    kind: 'courierSnapp',
    title: 'تحویل به پیک اسنپ',
    summary: 'هنگام تحویل سفارش به پیک اسنپ برای مشتری ارسال می‌شود.',
    recommendedMessage: '{brand} | سفارش {orderNumber} تحویل پیک اسنپ شد. {trackingCode}',
    fields: [
      { key: 'orderNumber', label: 'orderNumber', description: 'شماره سفارش', sample: 'INV-1458' },
      {
        key: 'trackingCode',
        label: 'trackingCode',
        description: 'کد رهگیری',
        sample: '123456',
        optional: true,
      },
    ],
    recommendedOrder: ['orderNumber', 'trackingCode'],
  },
  {
    kind: 'courierMotor',
    title: 'تحویل به پیک موتوری',
    summary: 'هنگام تحویل سفارش به پیک موتوری برای مشتری ارسال می‌شود.',
    recommendedMessage: '{brand} | سفارش {orderNumber} با پیک موتوری ارسال شد. {trackingCode}',
    fields: [
      { key: 'orderNumber', label: 'orderNumber', description: 'شماره سفارش', sample: 'INV-1458' },
      {
        key: 'trackingCode',
        label: 'trackingCode',
        description: 'کد رهگیری',
        sample: '123456',
        optional: true,
      },
    ],
    recommendedOrder: ['orderNumber', 'trackingCode'],
  },
  {
    kind: 'walkInWelcome',
    title: 'خوشامد شماره‌گیر حضوری',
    summary: 'بعد از ثبت شماره مشتری در اپ/کیوسک پیشخوان ارسال می‌شود.',
    recommendedTemplate: 'WalkInWelcome',
    helperText:
      'این قالب برای شماره‌گیر حضوری است. طبق قوانین قاصدک، نام پادیرا و لینک روبیکا را ثابت داخل متن قالب بگذارید؛ چون پارامترها نباید فاصله، زیرخط یا جداکننده داشته باشند. فقط شماره موبایل را به عنوان param1 وصل کنید.',
    docAnchor: '#SendOtpWithParams',
    fields: [
      {
        key: 'phone',
        label: 'phone',
        description: 'شماره موبایل ثبت‌شده در کیوسک',
        sample: '09123456789',
      },
      {
        key: 'brand',
        label: 'brand',
        description: 'نام فروشگاه از اطلاعات سایت',
        sample: 'پادیرا',
        optional: true,
      },
      {
        key: 'date',
        label: 'date',
        description: 'تاریخ ثبت شماره به تقویم فارسی',
        sample: '۱۴۰۵/۰۵/۱۱',
        optional: true,
      },
      {
        key: 'time',
        label: 'time',
        description: 'ساعت ثبت شماره',
        sample: '۱۴:۳۰',
        optional: true,
      },
      {
        key: 'visitCount',
        label: 'visitCount',
        description: 'تعداد دفعات ثبت/مراجعه این شماره',
        sample: '1',
        optional: true,
      },
    ],
    recommendedOrder: ['phone'],
  },
];

export const SMS_TEMPLATE_KINDS = SMS_TEMPLATE_PRESETS.map(
  (preset) => preset.kind,
) as SmsTemplateKind[];

export const SMS_TEMPLATE_PRESET_MAP = SMS_TEMPLATE_PRESETS.reduce(
  (acc, preset) => {
    acc[preset.kind] = preset;
    return acc;
  },
  {} as Record<SmsTemplateKind, SmsTemplatePreset>,
);

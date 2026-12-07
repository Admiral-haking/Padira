# طراحی دستیار محتوای تخصصی ساخت محصول

## وضعیت

- انتخاب کاربر: رویکرد ساختاریافته با پیشنهاد قابل‌بررسی و اعمال دستی.
- دامنه: پادیرا، مسیر `/admin/marketplace-product-creation` و API فعلی
  `/api/ai/product-creation`.
- وضعیت این سند: برای تأیید قبل از پیاده‌سازی.

## نیت و نتیجهٔ قابل مشاهده

هنگام ساخت محصول، ادمین بتواند از روی دادهٔ واقعی منبع، محتوای کامل و تخصصی
تولید کند: عنوان، مدل، توضیحات، مزایا، معایب، کاربرد، نگهداری، محتویات بسته،
هشدارها، مشخصات قابل‌نمایش، عنوان SEO، توضیح SEO و alt تصویر. هر بخش باید
منبع و موارد نیازمند بررسی را نشان دهد و هیچ چیزی بدون تأیید ادمین در draft یا
مقصد ذخیره نشود.

## وضعیت فعلی و مرز تغییر

- فرم ساخت محصول فیلدهای `name`, `model`, `description`, `advantages` و
  `disadvantages` دارد، اما SEO و محتوای تخصصی را به‌صورت typed نگه نمی‌دارد.
- پنل AI فعلی پیشنهاد عمومی را در همان فرم اعمال می‌کند و فقط عنوان، تعداد
  واریانت و هشدار را به‌صورت خلاصه نمایش می‌دهد.
- اعتبارسنجی مقصد و read-back موجود است و نباید با تولید محتوا مخلوط شود.
- `ProductCreationDraft.payload` از نوع Mixed است؛ بنابراین برای این فاز
  migration لازم نیست، اما payload نسخه‌دار می‌شود.

## هدف‌ها

- تولید محتوای قابل استفاده برای مشتری با لحن طبیعی فارسی و دادهٔ واقعی.
- پروفایل تخصصی برای گروه‌های اصلی کالا و fallback عمومی قابل اتکا.
- قراردادن همهٔ خروجی AI پشت schema، sanitizer و quality gate سمت سرور.
- نمایش diff، منبع داده، اطمینان و `needsReview` پیش از اعمال.
- حفظ مقادیر عملیاتی مستقل از AI: قیمت، تخفیف، موجودی، SKU، بارکد، شناسه‌ها،
  رنگ/سایز مقصد و وضعیت فعال‌بودن هرگز توسط متن‌ساز تعیین نمی‌شوند.
- سازگاری با import دیجی‌کالا، محصول محلی، ورود دستی و JSON/API.

## خارج از هدف و ضدهدف

- انتشار خودکار محصول یا ارسال mutation بدون تأیید ادمین.
- ساخت شناسهٔ برند، دسته، product type، ویژگی enum، SKU، قیمت یا موجودی.
- استخراج واقعیت فنی قطعی فقط از عکس.
- ادعای درمان، تضمین، اصالت، ضدآب بودن، چرم بودن، بهترین قیمت، ارسال فوری یا
  هر ادعای مشابه بدون منبع صریح.
- تغییر adapterهای مارکت‌پلیس، قرارداد قیمت، موجودی، سفارش یا migration تولیدی.

## رویکردهای بررسی‌شده

### رویکرد A: فقط اصلاح prompt

سریع و کم‌ریسک است، اما خروجی ساختاریافته، evidence و کنترل سمت سرور را کامل
نمی‌کند؛ کیفیت به رفتار مدل وابسته می‌ماند.

### رویکرد B: دستیار محتوای ساختاریافته — انتخاب‌شده

یک قرارداد مشترک برای content proposal، پروفایل‌های دسته‌ای، validator قطعی و
UI بررسی/اعمال اضافه می‌شود. API فعلی حفظ می‌شود و payload خارجی تغییری نمی‌کند.
این رویکرد تعادل مناسبی بین کیفیت، کنترل ادمین و ریسک انتشار دارد.

### رویکرد C: تولید خودکار هنگام submit

مسیر کاربر کوتاه‌تر می‌شود، اما محتوای نادرست می‌تواند همراه عملیات ساخت ثبت
شود و اصلاح آن بعد از mutation سخت است؛ با نیاز به factual بودن ناسازگار است.

## قرارداد دامنهٔ محتوا

ماژول جدید `src/domain/product-content` مستقل از React و provider خواهد بود.
قرارداد پیشنهادی:

```ts
type ProductContentSource =
  | 'structured_input'
  | 'official_source_text'
  | 'marketplace_context'
  | 'admin_instruction';

type ProductContentFact = {
  id: string;
  path: string;
  value: unknown;
  source: {
    kind: ProductContentSource;
    ref?: string;
    version?: string;
    retrievedAt?: string;
  };
  verified: boolean;
  allowedInContent: boolean;
};

type ProductContentProposal = {
  schemaVersion: 1;
  title: string;
  model: string;
  description: string;
  advantages: string[];
  disadvantages: string[];
  usage: string[];
  careInstructions: string[];
  packageContents: string[];
  warnings: string[];
  specifications: Array<{ key: string; label: string; value: string }>;
  seoTitle: string;
  seoDescription: string;
  imageAlt: string[];
  attributeSuggestions: Array<{
    id: string;
    label: string;
    value: string;
    sourceFactPath?: string;
  }>;
  // These two arrays are derived by the server, never trusted from the model.
  evidence: Array<{ path: string; factIds: string[]; confidence: 'high' | 'medium' | 'low' }>;
  needsReview: Array<{ path: string; reason: string; severity: 'warning' | 'blocking' }>;
};
```

`ProductContentProposal` فقط پیشنهاد است. قبل از اعمال، `normalize` و
`validate` آن را به خروجی قابل ورود به فرم تبدیل می‌کنند. فیلدهای ناشناخته حذف
می‌شوند و فیلدهای نامعلوم اختیاری خالی می‌مانند. مدل فقط متن پیشنهادی و
ارجاع‌های احتمالی به `fact.id` را برمی‌گرداند؛ `evidence`, `confidence` و
`needsReview` پس از تطبیق قطعی با fact ledger توسط سرور ساخته می‌شوند.

## پروفایل‌های تخصصی

پروفایل‌ها deterministic هستند و فقط قالب و checklist را تعیین می‌کنند؛ مدل
حق اضافه‌کردن fact ندارد.

- **کفش و پوشاک:** جنس فقط با منبع، فرم/سایز، رنگ، بسته‌شدن، کاربرد، نگهداری،
  جدول سایز و محدودیت تناسب؛ بدون ادعای طبی، چرم، ضدآب یا راحتی قطعی.
- **دیجیتال و برقی:** مدل، سازگاری، توان/ولتاژ، ظرفیت، درگاه، اقلام همراه و
  گارانتی فقط در صورت منبع جداگانه؛ بدون حدس سازگاری.
- **آرایشی، بهداشتی و خوراکی:** ترکیبات، روش مصرف، نگهداری، هشدار، تاریخ و
  مجوز فقط از دادهٔ رسمی؛ بدون ادعای درمان یا پیشگیری.
- **خانه و آشپزخانه:** ظرفیت، ابعاد، جنس، کاربرد، شست‌وشو و انرژی در صورت
  وجود؛ وزن محصول از وزن بسته‌بندی جدا می‌ماند.
- **عمومی:** معرفی، کاربرد، مشخصات موجود، محدودیت، محتویات بسته و SEO بدون
  ساختن ادعای دسته‌ای.

## حل blockerهای builder-check

- **تفکیک قرارداد:** مسیر legacy فعلی بدون تغییر response می‌ماند. فقط وقتی
  `mode === "content"` است، `ContentRequestSchema` و
  `ContentProposalSchema` اجرا می‌شوند. `marketplace` فقط یکی از
  `digikala | basalaam | snapp` است؛ اسنپ دیگر به‌صورت ضمنی دیجی‌کالا فرض
  نمی‌شود و فقط context/profile خودش را می‌گیرد.
- **فیلدهای عملیاتی:** proposal محتوایی اصلاً `brandId`, `categoryId`,
  `productTypeId`, `supplierCode`, `price`, `stock`, `active`, `colorId` یا
  `sizeId` ندارد. apply proposal فقط متن، SEO، بخش‌های محتوایی و alt را تغییر
  می‌دهد؛ انتخاب مقصد و واریانت از فرم/context معتبر باقی می‌ماند.
- **provenance:** factها شناسه، نوع منبع، نسخه و زمان دریافت دارند. evidence و
  needsReview سروری هستند و مقدار `confidence` مدل پذیرفته نمی‌شود. alt به
  `imageRef`/URL همان تصویر متصل است.
- **approval و persistence:** با کلیک «اعمال»، proposal digest، actor، زمان،
  نسخهٔ draft، فیلدهای اعمال‌شده و مقدارهای قبلی در `contentApproval` ذخیره
  می‌شود. بدون این رکورد proposal فقط موقت است و در draft اعمال نمی‌شود.
- **مالکیت draft:** همهٔ read/validate/submit/apply با `draftId + createdBy +
  siteKey` محدود می‌شوند. draftهای قدیمی بدون مالک قابل mutation نیستند و با
  پیام قابل‌فهم نیاز به ساخت پیش‌نویس جدید دارند؛ این تصمیم از IDOR مهم‌تر از
  سازگاری با رکوردهای orphan است.
- **هزینه و ورودی:** body حداکثر 256KB، instruction حداکثر 6000 نویسه و
  projection دادهٔ draft/context قبل از provider اعمال می‌شود. rate limit بر
  اساس actor و IP، سقف token و cache fingerprint اجباری است.
- **فرمت محتوا:** proposal این workflow plain text است؛ هیچ HTML/Markdown
  وارد آن نمی‌شود. تبدیل به HTML محدود فقط در مسیر ذخیرهٔ Product داخلی و با
  sanitizer مستقل انجام می‌شود.
- **مقصد SEO:** `seoTitle` و `seoDescription` در draft و فرم typed می‌مانند و
  به adapter مارکت‌پلیس ارسال نمی‌شوند مگر adapter صراحتاً capability آن را
  داشته باشد. ذخیره در `Product` داخلی اقدام جداگانهٔ کاربر است، نه اثر جانبی
  ساخت محصول در مقصد.
- **هم‌زمانی و rollback:** apply با `expectedVersion` و update شرطی انجام
  می‌شود؛ conflict پاسخ `409 draft_version_conflict` می‌دهد. `contentApproval`
  مقدار قبلی را نگه می‌دارد تا revert همان proposal بدون mutation خارجی ممکن
  باشد.

## خط لولهٔ بک‌اند

1. `buildProductContentFacts` از draft، context مقصد و دستور ادمین یک fact ledger
   محدود و قابل ردیابی می‌سازد.
2. API فعلی `/api/ai/product-creation` با `mode: "content"` و
   `schemaVersion: 1` همان احراز هویت، rate limit و provider فعلی را استفاده
   می‌کند.
3. prompt شامل profile، fact ledger و قوانین ممنوعیت است؛ داده‌های عملیاتی
   حساس به متن‌ساز داده نمی‌شوند مگر برای نمایش fact کنترل‌شده.
4. پاسخ مدل با schema parse می‌شود؛ JSON ناقص، markdown، HTML و فیلد اضافی
   رد یا repair می‌شوند.
5. `validateProductContentProposal` قواعد قطعی را اجرا می‌کند:
   - عنوان/SEO/توضیحات در محدودهٔ قابل‌قبول و بدون متن تکراری؛
   - ممنوعیت قیمت، تخفیف، موجودی، ارسال و ادعاهای پزشکی/تضمینی؛
   - عدد، مدل، برند و مشخصات فقط در صورت وجود fact متناظر؛
   - attribute فقط با id و گزینهٔ موجود در context؛
   - plain text بدون HTML، markdown و کاراکتر نامرئی؛
   - موارد نامطمئن در `needsReview` و نه در success.
6. response شامل proposal، quality report، provider واقعی، request id و
   context version است؛ secret یا raw credential ذخیره نمی‌شود. `provider`
   از provider واقعاً اجراشده می‌آید، نه فقط provider درخواستی؛ fallback در
   audit و response قابل تشخیص است.

## تغییر API سازگار

درخواست موجود حفظ می‌شود و فیلدهای اختیاری اضافه می‌شوند:

```json
{
  "mode": "content",
  "schemaVersion": 1,
  "marketplace": "digikala",
  "categoryId": "9415",
  "productTypeId": "12478",
  "instruction": "...",
  "draft": { "...": "..." }
}
```

پاسخ:

```json
{
  "proposal": { "schemaVersion": 1, "title": "...", "needsReview": [] },
  "quality": { "valid": true, "score": 0.92, "issues": [] },
  "context": { "profile": "footwear", "sources": ["structured_input"] },
  "provider": "deepseek",
  "requestId": "..."
}
```

`quality.score` فقط از ruleهای server محاسبه می‌شود: پشتیبانی factها ۴۰٪،
کامل‌بودن فیلدهای ضروری ۲۵٪، رعایت profile تخصصی ۲۰٪ و کیفیت SEO/متن ۱۵٪.
هر issue با severity `blocking` مقدار `valid` را false می‌کند، حتی اگر score
بالا باشد. fingerprint شامل digest fact ledger، instruction، profile،
category/product-type context version، site و model/provider است.

درخواست‌های قدیمی همچنان response قبلی را می‌گیرند تا importهای موجود regression
نکنند. مسیر content با permission `products:write` و همان محدودیت فعلی اجرا
می‌شود.

## UI و تجربهٔ اعمال

پنل «تحلیل هوشمند» به سه بخش تبدیل می‌شود:

1. **محتوای فروش:** عنوان، معرفی، کاربرد، مزایا، معایب، نگهداری، محتویات بسته
   و هشدارها.
2. **SEO و تصویر:** `seoTitle`، `seoDescription` و alt پیشنهادی هر تصویر.
3. **مشخصات:** جدول specification و attribute suggestions با نشان منبع و
   وضعیت بررسی.

هر فیلد دکمهٔ «اعمال این بخش» و یک دکمهٔ «اعمال پیشنهادهای معتبر» دارد؛
`needsReview` با لینک به فیلد نمایش داده می‌شود. قبل از اعمال، diff مقدار فعلی
و پیشنهادی قابل مشاهده است. بعد از اعمال، validation مرحله و مقصد دوباره اجرا
می‌شود.

برای پشتیبانی از این UI، form state و payload دارای `seoTitle`, `seoDescription`
و `contentSections` typed می‌شوند. این فیلدها در draft ذخیره می‌شوند و فقط
در adapter مقصدی که آن‌ها را می‌شناسد ارسال می‌شوند؛ در غیر این صورت برای
نمایش و صفحهٔ داخلی باقی می‌مانند.

دو مسیر ذخیره وجود دارد:

- `POST /api/marketplace/product-creation/drafts` پیش‌نویس اولیه را با actor و
  site scope می‌سازد.
- `POST /api/marketplace/product-creation/drafts/:id/content-approval` با
  `proposalDigest`, `expectedVersion` و فیلدهای انتخاب‌شده، apply اتمیک انجام
  می‌دهد و `contentApproval` را ثبت می‌کند.

`GET`, `validate` و `submit` draft نیز actor scope را اجباری می‌کنند. refresh
بعد از apply، محتوای تأییدشده را از draft برمی‌گرداند؛ proposal ردشده یا بدون
approval هرگز restore نمی‌شود.

## ذخیره، لاگ و امنیت

- هیچ mutation خارجی از مسیر تولید محتوا انجام نمی‌شود.
- audit فقط شامل `requestId`, `provider`, `profile`, کیفیت، تعداد fact و وضعیت
  اعمال است؛ prompt کامل و اطلاعات شخصی/credential ذخیره نمی‌شود.
- متن‌های مدل قبل از toast، log و response با redaction موجود عبور می‌کنند.
- cache فقط بر اساس draft fingerprint، schemaVersion و context version است؛
  پیشنهاد قدیمی با تغییر fact قابل استفاده نیست.
- AI نمی‌تواند `price`, `stock`, `supplierCode`, `barcode`, `targetId` یا
  وضعیت فعال‌سازی را تغییر دهد.

## تست و معیار پذیرش

- unit: profile selection، fact ledger، schema parse، plain-text sanitizer،
  banned claims، unsupported numbers، duplicate content و attribute mapping.
- route: auth، malformed JSON، پاسخ ناقص مدل، repair، provider fallback و
  redaction؛ همچنین عدم تبدیل `snapp` به دیجی‌کالا، body بزرگ، rate limit،
  prompt injection و provider واقعی.
- component: نمایش سه بخش، diff، اعمال تکی/جمعی، needsReview، loading/error و
  keyboard/focus در RTL.
- regression: import دیجی‌کالا، ساخت باسلام، preview، operation submit و
  read-back بدون تغییر؛ عدم ورود قیمت/موجودی/SKU/active از AI، مالکیت draft،
  approval پایدار، conflict دو تب و اتصال alt به تصویر.
- build gate: lint، format، component check، full test و production build.

معیار پذیرش نهایی: هیچ محتوای AI بدون تأیید ادمین در draft اعمال نشود؛ هیچ
ادعای unsupported در proposal معتبر عبور نکند؛ فیلدهای تخصصی و SEO بعد از
refresh در draft باقی بمانند؛ و عملیات marketplace فقط با همان قرارداد قبلی
و read-back اجرا شود.

## rollout و rollback

1. افزودن domain contract و تست‌های failing/green.
2. افزودن route mode و validator با حفظ backward compatibility.
3. افزودن فیلدهای typed در فرم و پنل diff.
4. تست کامل و build بدون mutation خارجی.
5. commit و deploy کنترل‌شده.

هیچ migration یا تغییر `.env` لازم نیست. rollback با revert همین commit‌ها انجام
می‌شود و draftهای قدیمی به‌دلیل optional بودن فیلدهای جدید قابل خواندن می‌مانند.

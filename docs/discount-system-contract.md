# قرارداد یکپارچه تخفیف

این سند مرجع رفتار تخفیف در `padira-site`، `saraye-hamid-site` و مسیرهای مشترک `sync-worker` است.

## واحد و ورودی

- تمام قیمت‌های پنل و storage سایت بر حسب تومان و عدد صحیح هستند.
- مقصدهای مستقل عبارت‌اند از `site`, `dgk`, `snp`, `bsl`؛ انتخاب هر مقصد فقط همان مقصد را تغییر می‌دهد.
- تخفیف با `percent` یا `finalPrice` ثبت می‌شود و یک درخواست نباید هر دو را هم‌زمان بفرستد.
- درصد باید بین ۱ تا ۹۹ باشد و قیمت نهایی باید بزرگ‌تر از صفر و کمتر از قیمت پایه باشد.
- در فرم گروهی، حالت درصد و قیمت نهایی قابل تبدیل است؛ preview برای هر واریانت جداگانه محاسبه می‌شود.

## محاسبه قیمت

```text
offerAmount = ceil((base * percent / 100) / roundTo) * roundTo
finalPrice = base - offerAmount
```

مقدار پیش‌فرض `roundTo` برابر ۱٬۰۰۰ تومان است. در حالت درصد، قیمت هر mapping با پایه همان مقصد جداگانه محاسبه می‌شود.

## جریان مشترک

اعتبارسنجی، preview بدون write، اعمال مستقل برای هر واریانت/حساب، retry با backoff، read-back، وضعیت per-account/per-variant و audit کامل الزامی است. HTTP 200 بدون تطبیق مقدار مقصد موفقیت محسوب نمی‌شود.

## قرارداد مقصدها

### سایت

تخفیف در `Product.variants.offer` یا `sitePrices[].offer` ذخیره می‌شود و پس از write از سند کامل محصول read-back می‌شود.

### دیجی‌کالا

تخفیف زمان‌دار با `POST /open-api/v1/pricing/smart-discount/variants` و فیلدهای `variantId`, `promotionPrice`, `startedAt`, `endAt` ارسال می‌شود. adapter ورودی تومان می‌گیرد و مرز API را به ریال تبدیل می‌کند. اگر دیجی‌کالا قیمت را به حداقل مجاز بالاتر تنظیم کند، `requestedPrice` و `observedPrice` هر دو ثبت می‌شوند.

### اسنپ‌شاپ

قیمت تخفیف به‌عنوان `special_price` با زمان شروع و پایان ارسال می‌شود و read-back هر شعبه مستقل است.

### باسلام

تخفیف با API رسمی `POST /v1/vendors/{vendor_id}/discounts` اعمال می‌شود، نه مسیر قدیمی `/products/discounts`. بدنه شامل `product_filter.product_ids`, `discount_percent` و در صورت وجود `active_days` است. adapter قیمت نهایی تومان را نسبت به `primary_price` به درصد تبدیل می‌کند.

## وضعیت و مسیرهای کد

نتیجهٔ `applied`, `failed`, `skipped` و تعداد تلاش برای هر حساب/واریانت نگهداری می‌شود؛ mapping، قیمت پایه، تاریخ نامعتبر، رد مقصد و mismatch نباید پنهان شوند.

- گروهی: `src/app/api/admin/catalog/variants/bulk/route.ts`
- کنترل تکی: `src/app/api/marketplace/variant-control/route.ts`
- دیجی‌کالا: `src/services/digikala/price-update.ts`
- باسلام: `src/services/basalaam/updateVarinat.ts`, `src/services/basalaam/discount.ts`
- اسنپ‌شاپ: `src/services/snapp/sync-stock.ts`
- retry: `src/services/catalog/discount-propagation.ts`

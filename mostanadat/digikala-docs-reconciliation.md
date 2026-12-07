# گزارش تطبیق مستندات دیجی‌کالا با مرجع رسمی

مرجع اصلی و زنده:

- Service Hub: https://servicehub.digikala.services/fa/home
- Swagger/OpenAPI: https://seller.digikala.com/open-api/v1/doc/
- فایل specification: https://seller.digikala.com/open-api/v1/doc/specification.yml

## نتیجهٔ تطبیق

- فایل رسمی specification در زمان بررسی `API count: 289` اعلام می‌کند.
- مستندات `dg1.txt` تا `dg8.txt` یادداشت‌های داخلی هستند و تعداد endpointهای آن‌ها نباید به‌عنوان شمارش رسمی استفاده شود.
- هر endpoint، متد، فیلد، enum، scope و پاسخ باید از Swagger/Service Hub در زمان استفاده بررسی شود؛ مستندات داخلی snapshot هستند.
- مواردی که در مستندات داخلی با «احتمالاً»، «نامشخص»، «مستندات عجیب» یا «ساختار مشخص نیست» آمده‌اند، قرارداد قابل اتکا نیستند و باید `NOT VERIFIED` تلقی شوند تا از مرجع رسمی یا sandbox تأیید شوند.

## مواردی که نیاز به بازبینی رسمی دارند

1. پاسخ‌های upload و product save در `dg1.txt` که ساختار پاسخ آن‌ها حدسی ثبت شده است.
2. `search[price_terms]` در `dg2.txt` که مقدارهای مجاز آن در snapshot دقیق نیست.
3. پاسخ و متد برخی shipment/packageها در `dg3.txt` که در snapshot نامشخص مانده‌اند.
4. پاسخ‌های insight، lightening، commission و promotion در `dg4.txt` و `dg5.txt` که در چند بخش نمونهٔ کامل ندارند.
5. endpointهای SBS، پرداخت و shipping در `dg6.txt` و `dg7.txt` که بعضی متدها/بدنه‌ها در snapshot نیازمند بررسی مجدد هستند.
6. تعدادها و enumهای ثابت در همهٔ فایل‌ها؛ این مقادیر با تغییر Service Hub منقضی می‌شوند.

## سیاست نگه‌داری

- مستندات داخلی فقط برای توضیح فارسی، mapping داخلی و تجربهٔ پیاده‌سازی نگه‌داری می‌شوند.
- قرارداد اجرایی باید از Swagger پویا (`src/services/digikala/open-api-spec.ts`) خوانده شود.
- هیچ حدس یا نمونهٔ قدیمی نباید در adapter به‌عنوان قرارداد hard-code شود.
- در اختلاف بین فایل داخلی، Service Hub و Swagger، اولویت با Swagger/Service Hub رسمی است.
- قبل از mutation تولیدی، ابتدا read-only contract probe و سپس read-back انجام شود.
- credential، token، نمونهٔ واقعی فروشنده و پاسخ حاوی اطلاعات حساس در این فایل‌ها ذخیره نمی‌شود.

## وضعیت این بررسی

- فهرست ناوبری Service Hub و بخش‌های مرتبط با محصول، واریانت، سفارش، مرسوله، پروفایل، Batch، webhook، برگشتی، تیکتینگ و مالی ثبت شد.
- بدنهٔ همهٔ endpointها به‌صورت credentialدار اجرا نشد؛ بنابراین برای عملیات بیرونی، وضعیت صحت runtime همچنان باید با sandbox یا credential معتبر جداگانه گزارش شود.

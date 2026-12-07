# راهنمای پیاده‌سازی اسنپ‌پی برای تیم فنی

این سند، جمع‌بندی اجرایی برای پیاده‌سازی درگاه اسنپ‌پی در سمت پذیرنده است. محتوا بر اساس:

- مستند رسمی API اسنپ‌پی
- نکات اعلام‌شده در مکاتبات تست
- رفتار واقعی پیاده‌سازی فعلی پروژه

## 1. پیش‌نیازها

مواردی که باید از اسنپ‌پی دریافت شوند:

- `client_id`
- `client_secret`
- `username`
- `password`
- `baseUrl` محیط تست یا تولید
- تایید Whitelist شدن IP
- در صورت نیاز `venture` یا Header اختصاصی

Base URL فعلی مستند تست:

- `https://fms-gateway-staging.apps.public.teh-1.snappcloud.io`

نکته:

- در برخی مکاتبات، آدرس `okd4` نیز دیده شده است. تیم فنی باید فقط از Base URL نهایی اعلام‌شده توسط اسنپ‌پی استفاده کند.

## 2. احراز هویت

Endpoint:

- `POST /api/online/v1/oauth/token`

Headers:

- `Authorization: Basic base64(client_id:client_secret)`
- `Content-Type: application/x-www-form-urlencoded`

Body:

```txt
grant_type=password
scope=online-merchant
username=...
password=...
```

خروجی:

- `access_token`

توکن باید در همه درخواست‌های بعدی به شکل زیر ارسال شود:

```txt
Authorization: Bearer <access_token>
```

## 3. Eligibility

Endpoint:

- `GET /api/online/offer/v1/eligible?amount=...`

ورودی:

- `amount` به ریال
- `paymentMethodTypes` فقط در صورتی که اسنپ‌پی صراحتاً خواسته باشد

قواعد:

- اگر `eligible=false` بود، روش پرداخت اسنپ‌پی نباید نمایش داده شود.
- متن `title_message` و `description` باید بدون تغییر به کاربر نمایش داده شوند.
- این سرویس باید با هر تغییر مبلغ سفارش دوباره فراخوانی شود.

## 4. ساخت درخواست Payment Token

Endpoint:

- `POST /api/online/payment/v1/token`

### 4.1 قواعد مهمی که باید حتماً رعایت شوند

- `transactionId` باید یکتا باشد.
- `transactionId` باید بین `5` تا `10` کاراکتر باشد.
- ترجیح اسنپ‌پی: `transactionId` عددی باشد.
- اگر طول شناسه بیشتر از `10` شد، باید حداقل یک کاراکتر لاتین داخل آن باشد.
- در `cartItems`، فیلد `id` باید عددی باشد.
- در `cartItems`، فیلد `amount` باید مبلغ هر واحد کالا باشد، نه جمع ردیف.
- `amount` کل سفارش باید از فرمول زیر به دست آید:

```txt
sum(cart.totalAmount) - discountAmount - externalSourceAmount
```

### 4.2 ساختار صحیح payload

```json
{
  "amount": 1700000,
  "cartList": [
    {
      "cartId": 1,
      "totalAmount": 3200000,
      "taxAmount": 0,
      "shippingAmount": 200000,
      "isTaxIncluded": true,
      "isShipmentIncluded": true,
      "cartItems": [
        {
          "id": 1,
          "name": "محصول اول",
          "count": 2,
          "amount": 1000000,
          "category": "عمومی",
          "commissionType": 100
        },
        {
          "id": 2,
          "name": "محصول دوم",
          "count": 1,
          "amount": 1000000,
          "category": "عمومی",
          "commissionType": 100
        }
      ]
    }
  ],
  "discountAmount": 1500000,
  "externalSourceAmount": 0,
  "mobile": "+989123456789",
  "returnURL": "https://example.com/api/payments/snapppay/callback?invoiceId=...&tx=...",
  "transactionId": "12345"
}
```

### 4.3 قواعد محاسبه مبلغ در این پروژه

در این پروژه منطق صحیح به این صورت است:

- `cartItems.amount` = قیمت واقعی هر واحد کالا به ریال
- `cartItems.count` = تعداد
- `shippingAmount` = هزینه ارسال به ریال
- `taxAmount` = مالیات به ریال
- `discountAmount` = تخفیف کل سفارش به ریال
- تخفیف نباید داخل `cartItems.amount` خوابانده شود

فرمول صحیح:

```txt
cart.totalAmount = sum(item.amount * item.count) + shippingAmount + taxAmount
amount = sum(cart.totalAmount) - discountAmount - externalSourceAmount
```

## 5. Callback

اسنپ‌پی بعد از پرداخت کاربر را به `returnURL` برمی‌گرداند.

پارامترهای مهم:

- `transactionId`
- `state`
- `amount`

قواعد:

- اگر `state=OK` بود باید `verify` انجام شود.
- اگر `state=FAILED` بود تراکنش ناموفق تلقی می‌شود.
- Callback باید idempotent پیاده‌سازی شود.

## 6. Verify و Settle

Endpoints:

- `POST /api/online/payment/v1/verify`
- `POST /api/online/payment/v1/settle`

ورودی:

```json
{
  "paymentToken": "..."
}
```

قواعد:

- بعد از Callback موفق، ابتدا `verify` انجام شود.
- بعد از Verify موفق، `settle` انجام شود.
- اگر خطای وضعیتی دریافت شد، قبل از fail کردن، `status` بررسی شود.

## 7. Update سفارش

Endpoint:

- `POST /api/online/payment/v1/update`

قواعد کلیدی:

- Update فقط زمانی مجاز است که تراکنش در وضعیت قابل‌قبول اسنپ‌پی باشد.
- مبلغ نهایی Update باید کمتر یا مساوی مبلغ قبلی باشد.
- در `cartItems` مبلغ واحد کالا نباید در آپدیت تغییر مصنوعی کند.
- اگر کاهش مبلغ لازم است، باید از `discountAmount` یا کاهش تعداد آیتم استفاده شود.
- `cartItems.amount` باید همان قیمت واقعی اولیه هر واحد باقی بماند.

فرمول عملی:

- کاهش تعداد کالا: مجاز
- حذف یک کالا: مجاز
- کاهش مبلغ نهایی از طریق کم‌کردن `cartItems.amount`: نادرست

## 8. Cancel سفارش

Endpoint:

- `POST /api/online/payment/v1/cancel`

قواعد:

- فقط برای بازگشت کامل سفارش استفاده شود.
- قبل از ارسال، تایید ادمین گرفته شود.
- این عملیات باید غیرقابل بازگشت در نظر گرفته شود.

## 9. نکات مهمی که از تست عملی به دست آمده

### 9.1 علت خطای 1005

اگر این خطا دریافت شد:

```json
{
  "errorCode": 1005,
  "message": "Invalid request, couldn't deserialize the request body because of wrong JSON structure"
}
```

اول این موارد بررسی شوند:

- `transactionId` طول و فرمت درست داشته باشد
- `cartItems[].id` عددی باشد
- `cartId` ترجیحاً عددی باشد
- `isTaxIncluded` و `isShipmentIncluded` با ساختار واقعی payload سازگار باشند
- `amount`, `shippingAmount`, `taxAmount`, `totalAmount`, `discountAmount` همگی عددی و به ریال باشند
- `mobile` در فرمت `+989...` باشد
- Headerهای `Authorization`, `Accept`, `Content-Type` درست باشند

### 9.2 قواعد واقعی موردنیاز برای این پروژه

در این پروژه بهتر است این قواعد همیشه enforce شوند:

- `transactionId`: عددی 5 رقمی یا حداکثر 10 رقمی
- `cartItems[].id`: عدد صحیح مثبت
- `cartList[].cartId`: عدد صحیح مثبت
- `category`: مقدار غیرخالی. در نبود دسته‌بندی، `عمومی`
- `commissionType`: مقدار `100`

## 10. فلوی آنلاین اعتباری پنل فروش شبکه‌های اجتماعی

طبق متن دریافتی، پنل:

- `https://portal.snapppay.ir/`

و فلوی «آنلاین اعتباری» آن، با فلوی فروشگاه عادی یکسان نیست و نیاز به پیاده‌سازی مستقل دارد.

یعنی:

- نباید فرض شود همین API فروشگاه عمومی، تمام نیازهای پنل شبکه اجتماعی را پوشش می‌دهد.
- برای این بخش باید مستند جداگانه، سناریوهای جداگانه و احتمالاً Endpoint یا Business Flow جداگانه از اسنپ‌پی دریافت شود.

پیشنهاد برای تیم فنی:

- فلوی فعلی فروشگاه و فلوی آنلاین اعتباری شبکه اجتماعی را دو Integration مستقل در نظر بگیرید.
- Model و Service مشترک می‌تواند reused شود، ولی Contract و Validation باید جدا باشد.

## 11. چک‌لیست نهایی تحویل به اسنپ‌پی

- احراز هویت کامل
- Eligibility داینامیک
- نمایش لوگو و متن رسمی اسنپ‌پی در Checkout
- دریافت Payment Token
- انتقال کاربر به `paymentPageUrl`
- Callback
- Verify
- Settle
- ثبت `paymentToken`
- ثبت `transactionId`
- ثبت `providerTransactionId`
- جستجو در پنل ادمین بر اساس شناسه پرداخت
- Update
- Cancel
- مدیریت خطاهای `1011`, `1042`, `1078`, `1005`

## 12. نکات پیاده‌سازی فعلی در این کدبیس

فایل‌های اصلی:

- [src/services/payments/paymentService.ts](/media/C/padira-site-origin/ecommerce/src/services/payments/paymentService.ts)
- [src/services/payments/snapppayAdapter.ts](/media/C/padira-site-origin/ecommerce/src/services/payments/snapppayAdapter.ts)
- [src/services/payments/snappPayCalc.ts](/media/C/padira-site-origin/ecommerce/src/services/payments/snappPayCalc.ts)
- [src/services/payments/snapppay-update-payload.ts](/media/C/padira-site-origin/ecommerce/src/services/payments/snapppay-update-payload.ts)
- [src/services/payments/payment-resolvers.ts](/media/C/padira-site-origin/ecommerce/src/services/payments/payment-resolvers.ts)

نکات:

- `transactionId` ارسالی به اسنپ‌پی باید از شناسه داخلی Mongo جدا باشد.
- شناسه داخلی سیستم می‌تواند ObjectId بماند.
- شناسه ارسالی به اسنپ‌پی باید کوتاه، یکتا و منطبق با قواعد اعلام‌شده باشد.
- در این پروژه، `providerTransactionId` همان شناسه‌ای است که برای اسنپ‌پی ساخته می‌شود.

## 13. متن پیشنهادی برای ارسال به تیم اسنپ‌پی

```txt
پیاده‌سازی در سمت پذیرنده بر اساس مستند رسمی و نکات اعلام‌شده انجام شده است.
در درخواست Payment Token موارد زیر رعایت شده‌اند:

- transactionId یکتا و در بازه 5 تا 10 کاراکتر
- cartItems.id به‌صورت عددی
- amount های cartItems به‌صورت مبلغ هر واحد
- amount کل سفارش بر اساس فرمول totalAmount - discountAmount - externalSourceAmount
- mobile در فرمت +98

در صورت وجود Contract اختصاصی برای فلوی آنلاین اعتباری پنل فروش شبکه‌های اجتماعی، لطفاً مستند جداگانه آن را ارسال فرمایید.
```

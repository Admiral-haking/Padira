# تحلیل فنی افزونهٔ SnappShop Sellers for WooCommerce

> وضعیت: تحلیل ایستای سورس، بدون اجرای افزونه و بدون اتصال به فروشگاه واقعی<br>
> نسخهٔ بررسی‌شده: `1.0.4`<br>
> تاریخ بررسی: `2026-11-07`<br>
> منبع دریافت: [صفحهٔ رسمی افزونه در WordPress.org](https://wordpress.org/plugins/snappshop-sellers/) و ZIP رسمی `https://downloads.wordpress.org/plugin/snappshop-sellers.zip`

## خلاصهٔ مهم

این افزونه یک **پل REST محلی روی WordPress/WooCommerce** است؛ یک کلاینت HTTP برای تماس با سرورهای SnappShop نیست. پس از نصب، SnappShop Seller Center می‌تواند به آدرس WordPress فروشنده درخواست `GET` بفرستد و کاتالوگ منتشرشده را بخواند.

جریان داده به‌صورت زیر است:

```text
Seller Center
    │  GET + Authorization: Bearer <TOKEN>
    ▼
https://store.example/wp-json/{base_uri}/...
    │
    ├─ احراز هویت و بررسی فعال‌بودن API
    ├─ WP_Query / SQL / WooCommerce CRUD
    └─ پاسخ JSON با {"status": true, "data": ...}
```

در سورس بررسی‌شده هیچ استفاده‌ای از `wp_remote_get`، `wp_remote_post`، Guzzle، cURL یا URL مربوط به `apix.snappshop.ir` برای تماس خروجی دیده نمی‌شود. افزونه فقط دادهٔ کاتالوگ را ارائه می‌کند و در این نسخه سفارش‌ها را نمی‌خواند، محصول ایجاد/ویرایش نمی‌کند و موجودی یا قیمت را به SnappShop ارسال نمی‌کند.

## منشأ و فایل‌های بررسی‌شده

فایل ZIP رسمی نسخهٔ `1.0.4` در تاریخ بالا دریافت و بازگشایی شد. فایل‌های مؤثر در رفتار API عبارت‌اند از:

| فایل در ZIP | نقش |
|---|---|
| `snappshop-seller.php` | metadata افزونه، ثابت‌های نسخه، بارگذاری کلاس‌ها، activation hook و جلوگیری از bootstrap بدون WooCommerce |
| `includes/class-snappshop-seller.php` | ساخت singleton، مقداردهی تنظیمات/پنل/serializer و اتصال controller به `rest_api_init` |
| `includes/class-snappshop-seller-settings.php` | optionها، منوی مدیریت، تولید توکن، فعال/غیرفعال‌سازی API و Base URI |
| `includes/class-snappshop-seller-controller.php` | ثبت routeها، احراز هویت، query محصولات، resolve URL، دسته‌بندی‌ها و ویژگی‌ها |
| `includes/class-snappshop-seller-product-serializer.php` | تبدیل `WC_Product` به payload فهرست و جزئیات |
| `includes/class-snappshop-seller-product-admin.php` | نمایش کد محصول/variation و دکمهٔ کپی در ویرایشگر محصول؛ بدون endpoint جدید |
| `README.md` و `readme.txt` | راهنمای نصب، اتصال فروشنده، حریم خصوصی و changelog منتشرشده |

این سند قرارداد قابل استنباط از سورس را توضیح می‌دهد. شکل دقیق خطاهایی که WordPress REST از `WP_Error` تولید می‌کند ممکن است به نسخهٔ WordPress وابسته باشد؛ نمونه‌های خطا در ادامه نمایشی و بر اساس مقدارهای سورس هستند.

## 1. معماری bootstrap و پیش‌شرط‌ها

1. فایل اصلی ثابت‌های `SNAPPSHOP_SELLER_VERSION=1.0.4`، مسیر فایل و مسیر plugin را تعریف می‌کند.
2. در activation hook، `SnappShop_Seller_Settings::ensure_defaults()` اجرا می‌شود.
3. اگر کلاس `WooCommerce` موجود نباشد، bootstrap متوقف می‌شود و singleton افزونه ساخته نمی‌شود.
4. در صورت فعال‌بودن WooCommerce، تنظیمات، ابزار کد محصول و controller ساخته می‌شوند.
5. controller روی `rest_api_init` routeها را ثبت می‌کند.
6. route وضعیت همیشه ثبت می‌شود؛ routeهای کاتالوگ فقط وقتی ثبت می‌شوند که گزینهٔ API فعال باشد.

در نتیجه، غیرفعال‌کردن API باعث می‌شود endpoint وضعیت همچنان برای مشاهدهٔ state در دسترس باشد، اما endpointهای محصولات، resolve، دسته‌بندی‌ها و ویژگی‌ها دیگر register نمی‌شوند.

## 2. تنظیمات ذخیره‌شده و ساخت آدرس

| option | مقدار پیش‌فرض | کاربرد |
|---|---:|---|
| `snappshop_seller_enabled` | `yes` | فعال‌بودن routeهای کاتالوگ |
| `snappshop_seller_bearer_token` | توکن تصادفی ۶۴ نویسه‌ای | راز احراز هویت درخواست‌ها |
| `snappshop_seller_token_required` | `yes` | اجباری‌بودن هدر Bearer |
| `snappshop_seller_base_uri` | `snappshop-seller` | بخش namespace بعد از `wp-json/` |

### 2.1. Base URI

مقدار Base URI فقط وقتی معتبر است که حداکثر ۶۴ نویسه داشته باشد و با این الگو منطبق باشد:

```text
^[a-z0-9]+(?:-[a-z0-9]+)*$
```

بنابراین مقدار پیش‌فرض این آدرس را می‌سازد:

```text
https://store.example/wp-json/snappshop-seller/
```

مقدار Base URI فقط یک slug است؛ واردکردن `https://...`، slash، حروف بزرگ یا چند segment مجاز نیست. تغییر آن مسیر قبلی را تغییر می‌دهد و باید آدرس جدید در Seller Center جایگزین شود.

### 2.2. تولید و تعویض توکن

در activation یا bootstrap، اگر option توکن وجود نداشته باشد یا طول آن کمتر از ۳۲ باشد، افزونه با `wp_generate_password(64, false, false)` توکن می‌سازد. پنل مدیریت نیز با عملیات محافظت‌شدهٔ nonce می‌تواند توکن جدید بسازد؛ مقدار قبلی با `update_option` جایگزین می‌شود و تا زمانی که token protection روشن باشد، دیگر معتبر نیست.

توکن در UI به‌صورت password field نمایش داده می‌شود و دکمهٔ کپی دارد، اما در پاسخ endpoint وضعیت برگردانده نمی‌شود.

### 2.3. دسترسی پنل مدیریت

منو، صفحهٔ تنظیمات، ذخیرهٔ تنظیمات و ساخت توکن جدید به capability `manage_woocommerce` نیاز دارند. فرم‌های POST از WordPress nonce استفاده می‌کنند. این کنترل پنل با احراز هویت عمومی REST جداست؛ داشتن Bearer token به‌تنهایی دسترسی به صفحهٔ مدیریت WordPress نمی‌دهد.

## 3. احراز هویت درخواست‌های REST

به‌جز `/status`، همهٔ routeهای کاتالوگ از `authorize_request()` عبور می‌کنند.

### الگوریتم

1. اگر `snappshop_seller_token_required` برابر `no` باشد، درخواست بدون بررسی token پذیرفته می‌شود.
2. در حالت پیش‌فرض، هدر `Authorization` خوانده و trim می‌شود.
3. مقدار باید با الگوی بدون حساسیت به حروف زیر منطبق باشد:

   ```text
   ^Bearer\s+(.+)$
   ```

4. مقدار بعد از `Bearer` دوباره trim می‌شود.
5. مقدار ارائه‌شده با token ذخیره‌شده با `hash_equals()` مقایسه می‌شود.
6. در نبود هدر یا قالب نامعتبر، `WP_Error` با کد `snappshop_seller_token_required` و HTTP `401` برگردانده می‌شود.
7. در token اشتباه یا token ذخیره‌نشده، `WP_Error` با کد `snappshop_seller_invalid_token` و HTTP `403` برگردانده می‌شود.

نمونهٔ هدر:

```http
Authorization: Bearer YOUR_TOKEN
```

مقایسهٔ `hash_equals` از مقایسهٔ سادهٔ رشته‌ای برای راز token مناسب‌تر است. با این حال، امنیت نهایی به HTTPS، نگهداری محرمانهٔ token و در دسترس‌نبودن logهای حاوی هدر وابسته است.

## 4. قرارداد مشترک پاسخ

پاسخ موفق همهٔ handlerهایی که از `success_response()` استفاده می‌کنند، HTTP `200` و این envelope را دارد:

```json
{
  "status": true,
  "data": {}
}
```

`data` بسته به route می‌تواند object، array یا مقدارهای scalar داخل object باشد. این پاسخ‌ها headerهای زیر را نیز تنظیم می‌کنند:

```http
Cache-Control: private, no-store
Vary: Authorization
```

`no-store` یعنی پاسخ کاتالوگ نباید در cache عمومی ذخیره شود و `Vary: Authorization` جلوی مخلوط‌شدن پاسخ‌های tokenهای مختلف در cacheهای سازگار با HTTP را می‌گیرد.

برای خطای اختصاصی resolve، افزونه از envelope زیر استفاده می‌کند:

```json
{
  "status": false,
  "data": null,
  "message": "پیام خطا"
}
```

خطاهای `WP_Error` معمولاً توسط WordPress REST با ساختاری مانند زیر serialize می‌شوند:

```json
{
  "code": "snappshop_seller_token_required",
  "message": "توکن دسترسی Bearer الزامی است.",
  "data": {"status": 401}
}
```

## 5. فهرست routeها

در مسیرهای زیر `{base_uri}` مقدار option معتبر Base URI است و slash انتهایی در registration اختیاری است.

| متد | مسیر | احراز هویت | هدف |
|---|---|---|---|
| `GET` | `/wp-json/{base_uri}/status` | عمومی | state افزونه و نسخه‌ها، بدون token |
| `GET` | `/wp-json/{base_uri}/products` | Bearer در حالت پیش‌فرض | فهرست خلاصهٔ محصولات منتشرشده |
| `GET` | `/wp-json/{base_uri}/products/{product_code}` | Bearer در حالت پیش‌فرض | جزئیات یک محصول بر اساس کد عمومی |
| `GET` | `/wp-json/{base_uri}/resolve` | Bearer در حالت پیش‌فرض | تبدیل URL صفحهٔ فروشگاه به API URL متناظر |
| `GET` | `/wp-json/{base_uri}/categories` | Bearer در حالت پیش‌فرض | دسته‌های دارای محصول منتشرشده و موجود |
| `GET` | `/wp-json/{base_uri}/attributes` | Bearer در حالت پیش‌فرض | ویژگی‌های global و variation/local |

اگر API در تنظیمات غیرفعال باشد، فقط route وضعیت ثبت می‌شود. بنابراین خطای routeهای دیگر در این حالت می‌تواند 404 معمول WordPress باشد، نه خطای token.

### 5.1. وضعیت اتصال

```http
GET /wp-json/{base_uri}/status
```

این route `permission_callback=__return_true` دارد و token نمی‌خواهد. `data` شامل فیلدهای زیر است:

```json
{
  "plugin_version": "1.0.4",
  "plugin_enabled": true,
  "bearer_token_required": true,
  "woocommerce_active": true,
  "woocommerce_version": "10.0.0",
  "wordpress_version": "7.0",
  "php_version": "8.2.0"
}
```

مقدارهای نسخه‌ای مثال هستند و وضعیت واقعی همان نصب را نشان می‌دهند؛ token هیچ‌وقت در این پاسخ قرار نمی‌گیرد. عمومی‌بودن این endpoint یعنی هر کسی که URL آن را بداند می‌تواند state و نسخه‌های نرم‌افزاری را ببیند.

### 5.2. فهرست محصولات

```http
GET /wp-json/{base_uri}/products
Authorization: Bearer YOUR_TOKEN
```

افزونه با `WP_Query` روی `post_type=product` و `post_status=publish` query می‌زند و فقط IDها را می‌گیرد؛ سپس هر ID با `wc_get_product()` به object WooCommerce تبدیل و با `list_item()` serialize می‌شود.

#### پارامترهای pagination

| پارامتر | رفتار |
|---|---|
| `page` | شماره صفحه؛ اگر ارسال نشود از `current_page` خوانده می‌شود؛ حداقل `1` |
| `current_page` | fallback برای شماره صفحه، در صورتی که `page` وجود نداشته باشد |
| `per_page` | پیش‌فرض `24` و سقف `100` |
| `search` | به `WP_Query` به‌عنوان `s` داده می‌شود |

#### فیلترها

- `visibility`: مقدارهای معتبر `visible`, `catalog`, `search`, `hidden`. اگر مقدار معتبر داده نشود، برای query عادی محصول‌هایی که `exclude-from-catalog` هستند حذف می‌شوند؛ اگر `search` هم ارسال شده باشد، `exclude-from-search` مبنا قرار می‌گیرد.
- `category`: یک یا چند slug دسته با جداکنندهٔ comma؛ با taxonomy `product_cat`.
- `tag`: یک یا چند slug با جداکنندهٔ comma؛ با taxonomy `product_tag`.
- `brand`: slug یا نام یک یا چند term از taxonomy `product_brand`. اگر taxonomy نصب نشده باشد، فیلتر نتیجه‌ای مطابق term موجود نخواهد داشت.
- `type`: چند نوع محصول با comma؛ فقط typeهایی که WooCommerce می‌شناسد وارد query می‌شوند.
- `featured`: اگر پارامتر وجود داشته باشد، مقدار boolean آن محصولات featured یا غیرfeatured را فیلتر می‌کند.
- `stock_status`: فقط `instock`, `outofstock`, `onbackorder`؛ چند مقدار با comma قابل ارسال است.
- `min_price` و `max_price`: روی meta key `_price` با نوع `DECIMAL` و مقایسهٔ `>=`, `<=` یا `BETWEEN`.
- `on_sale=true`: فهرست IDهای `wc_get_product_ids_on_sale()` را در `post__in` قرار می‌دهد.

همهٔ tax queryها با relation `AND` ساخته می‌شوند و meta queryها نیز relation `AND` دارند.

#### مرتب‌سازی

`order` فقط `ASC` یا `DESC` را می‌پذیرد و پیش‌فرض `DESC` است. `orderby` به این شکل map می‌شود:

| `orderby` | query داخلی |
|---|---|
| `price` | meta `_price` و `meta_value_num` |
| `popularity` | meta `total_sales` و `meta_value_num` |
| `id` | `ID` |
| `title` | `title` |
| `date` یا مقدار نامعتبر | `date` |
| `modified` | `modified` |
| `rand` | `rand` |

#### پاسخ

```json
{
  "status": true,
  "data": {
    "products": [
      {
        "id": 123,
        "code": 10000123,
        "active": true,
        "stock": 4,
        "url": "https://store.example/wp-json/snappshop-seller/products/10000123"
      }
    ],
    "current_page": 1,
    "per_page": 24,
    "total_items": 1,
    "total_pages": 1
  }
}
```

علاوه بر envelope، headerهای `X-WP-Total` و `X-WP-TotalPages` نیز تنظیم می‌شوند.

### 5.3. جزئیات محصول

```http
GET /wp-json/{base_uri}/products/{product_code}
Authorization: Bearer YOUR_TOKEN
```

`product_code` فقط عدد مثبت است. افزونه محصول را با الگوریتم بخش ۶ پیدا می‌کند و اگر object وجود نداشته باشد یا status آن `publish` نباشد، `404` با کد `snappshop_seller_product_not_found` می‌دهد.

نمونهٔ شکل پاسخ:

```json
{
  "status": true,
  "data": {
    "id": 123,
    "code": 10000123,
    "title": "نام محصول",
    "description": "متن سادهٔ توضیح",
    "specs": [],
    "category": {"code": "shoes", "name": "کفش"},
    "categories": ["کفش", "پوشاک"],
    "brand": "برند نمونه",
    "stock": 4,
    "active": true,
    "is_fake": false,
    "variations": [],
    "medias": [
      {"code": "image-456", "type": "image", "url": "https://store.example/wp-content/uploads/product.jpg"}
    ],
    "cover_image": "image-456",
    "url": "https://store.example/product/example/"
  }
}
```

این endpoint اطلاعات قیمت، تخفیف یا موجودی انبار SnappShop را برنمی‌گرداند؛ `stock` از WooCommerce محاسبه می‌شود و بخشی از قرارداد کاتالوگ همین افزونه است.

### 5.4. تبدیل URL فروشگاه به API URL

```http
GET /wp-json/{base_uri}/resolve?url=https%3A%2F%2Fstore.example%2Fproduct%2Fexample%2F
Authorization: Bearer YOUR_TOKEN
```

پاسخ موفق:

```json
{
  "status": true,
  "data": {
    "type": "product",
    "api_url": "https://store.example/wp-json/snappshop-seller/products/10000123"
  }
}
```

نوع‌های قابل تشخیص شامل `product`, `shop`, `category`, `tag`, `brand` و `search` است. برای archiveها، queryهای مجاز مثل pagination، `orderby`, `order`, `min_price`, `max_price`, `stock_status`, `featured` و `on_sale` به query API تبدیل می‌شوند.

اگر `url` معتبر نباشد، از origin همان سایت نباشد، userinfo داشته باشد یا پارامتر ناشناخته‌ای داشته باشد، پاسخ شکست می‌تواند HTTP `400` برای URL نامعتبر یا HTTP `404` برای نبودن API متناظر باشد.

### 5.5. دسته‌بندی‌ها

```http
GET /wp-json/{base_uri}/categories?page=1
Authorization: Bearer YOUR_TOKEN
```

handler مستقیماً با `$wpdb` termهای taxonomy `product_cat` را query می‌کند. یک term فقط وقتی برگردانده می‌شود که حداقل یک محصول با این شرایط داشته باشد:

- `post_type = product`
- `post_status = publish`
- meta key `_stock_status` با مقدار `instock`

در هر page حداکثر `1000` term و offset برابر `(page - 1) * 1000` است. پاسخ `data` آرایه‌ای از این objectهاست:

```json
[
  {"id": 12, "code": "shoes", "name": "کفش"}
]
```

در این endpoint total یا `has_more` برگردانده نمی‌شود؛ کلاینت برای صفحهٔ بعد باید بر اساس تعداد آیتم‌های برگشتی تصمیم بگیرد. خطای database query با کد `snappshop_seller_categories_failed` و HTTP `500` گزارش می‌شود.

### 5.6. ویژگی‌ها

```http
GET /wp-json/{base_uri}/attributes?page=1
Authorization: Bearer YOUR_TOKEN
```

این endpoint دو منبع را ترکیب می‌کند:

1. تعریف‌های global WooCommerce از `wc_get_attribute_taxonomies()` که بر اساس `attribute_id` مرتب می‌شوند.
2. ویژگی‌های variation از `postmeta` با کلیدهایی مانند `attribute_pa_color` یا ویژگی local، حتی وقتی تعریف global ندارند.

هر attribute در پاسخ این شکل را دارد:

```json
{
  "id": 7,
  "code": "color",
  "name": "رنگ",
  "options": [
    {"id": 21, "code": "red", "name": "قرمز"}
  ],
  "categories": ["کفش"]
}
```

جزئیات الگوریتم در بخش ۷ آمده است. pagination این endpoint **بعد از deduplicate کردن نام‌ها** انجام می‌شود و هر page حداکثر `1000` attribute دارد. برای هر attribute حداکثر پنج option در خروجی نهایی نگه داشته می‌شود.

## 6. الگوریتم شناسه و کد محصول

کد عمومی محصول در `product_code()` ساخته می‌شود:

1. SKU محصول خوانده می‌شود.
2. اگر SKU فقط از رقم تشکیل شده باشد، همان مقدار به integer تبدیل می‌شود.
3. در غیر این صورت، کد برابر است با:

   ```text
   10,000,000 + WooCommerce product_id
   ```

4. در پایان filter عمومی `snappshop_seller_product_code` می‌تواند مقدار را تغییر دهد و مقدار نهایی به integer cast می‌شود.

پیامدهای مهم:

- SKU عددی با صفرهای ابتدایی پس از cast، صفرهای ابتدایی خود را از دست می‌دهد.
- SKU غیرعددی، UUID یا SKU خالی وارد فرمول fallback می‌شود.
- endpoint جزئیات raw WooCommerce ID را به‌عنوان قرارداد عمومی نمی‌پذیرد.
- برای کدهای حداقل `10,000,000` ابتدا `product_id = code - 10,000,000` بررسی می‌شود و بعد دوباره تطبیق کد انجام می‌گیرد.
- در مسیر دوم، `wc_get_product_id_by_sku((string) $product_code)` امتحان می‌شود و باز هم تطبیق کد نهایی لازم است.
- اگر هیچ‌کدام منطبق نباشد، محصول پیدا نمی‌شود.

در صفحهٔ ویرایش محصول، کد parent با همین الگوریتم نمایش داده می‌شود؛ variationها برای ارائه به SnappShop با ID خود variation نمایش داده می‌شوند، نه با فرمول کد parent.

## 7. الگوریتم سریال‌سازی کاتالوگ

### 7.1. active و stock

`active` فقط وقتی true است که status محصول `publish` و `is_in_stock()` آن true باشد.

`stock` به ترتیب زیر محاسبه می‌شود:

1. محصول خارج از stock: `0`.
2. اگر `get_stock_quantity()` مقدار عددی داشته باشد: حداکثر آن مقدار و صفر، به integer.
3. برای محصول variable یا grouped بدون quantity مستقیم: stock همهٔ childها با recursive `stock()` جمع می‌شود.
4. برای محصولی که stock management ندارد: مقدار `1`، چون WooCommerce quantity ذخیره نمی‌کند.

فهرست محصولات فقط `publish` بودن را در query اصلی شرط می‌کند؛ بنابراین ممکن است محصولی در فهرست با `active=false` و `stock=0` دیده شود، مگر این‌که کلاینت با visibility یا `stock_status` آن را فیلتر کند.

### 7.2. description و specs

- HTML و tagهای description با `wp_strip_all_tags` حذف و entityها decode می‌شوند.
- اگر description اصلی بعد از پاک‌سازی خالی باشد، short description استفاده می‌شود.
- attributeهای محصول به `specs` تبدیل می‌شوند؛ taxonomy attributeها با نام term و local attributeها با option اصلی ارائه می‌شوند.
- یک spec برای نوع WooCommerce محصول اضافه می‌شود.
- اگر weight وجود داشته باشد، با واحد WooCommerce و label فارسی واحد (`کیلوگرم`, `گرم`, `پوند`, `اونس`) اضافه می‌شود.
- اگر یکی از length/width/height وجود داشته باشد، مقادیر موجود با `×` به هم متصل و با واحد فارسی dimension (`متر`, `سانتی‌متر`, `میلی‌متر`, `اینچ`, `یارد`) اضافه می‌شود.

### 7.3. category و brand

`category` مفرد اولین term برگشتی از `get_the_terms()` است و اگر term وجود نداشته باشد `{code:"", name:"سایر"}` برمی‌گردد. `categories` همهٔ نام termهای مستقیم محصول است و در نبود term آرایهٔ خالی است.

تشخیص brand به این ترتیب انجام می‌شود:

1. taxonomy `product_brand`، اگر وجود داشته باشد.
2. attribute `pa_brand`.
3. هر attributeای که label آن دقیقاً `برند` باشد.
4. در غیر این صورت `متفرقه`.

مقدار brand با جداکنندهٔ فارسی یا انگلیسی comma شکسته می‌شود و فقط اولین مقدار trim‌شده بررسی می‌شود. مقدار خالی یا `متفرقه` به‌عنوان brand معتبر پذیرفته نمی‌شود.

### 7.4. media و variation

فهرست media از تصویر اصلی، gallery و تصویر variationهای محصول variable ساخته می‌شود؛ IDها filter، unique و معتبر می‌شوند. برای هر attachment:

- `code` به شکل `image-{attachment_id}` یا `video-{attachment_id}` است.
- MIMEهایی که با `video/` شروع شوند type برابر `video` دارند؛ بقیه `image` هستند.
- URL از `wp_get_attachment_url()` می‌آید.

اگر media معتبری وجود نداشته باشد، یک placeholder با code `image-placeholder` و `wc_placeholder_img_src('woocommerce_single')` برگردانده می‌شود.

برای محصول variable، هر child از `get_children()` که `WC_Product_Variation` باشد به این شکل serialize می‌شود:

```json
{
  "id": 456,
  "active": true,
  "specs": [
    {"name": "رنگ", "value": "قرمز"}
  ],
  "medias": ["image-789"]
}
```

اگر variation تصویر نداشته باشد، تصویر parent fallback می‌شود. payload variation در این افزونه قیمت یا stock جداگانه ندارد؛ جزئیات آن در `id`, `active`, `specs` و `medias` محدود است.

## 8. الگوریتم resolve کردن URL

`/resolve` ابتدا URL را normalize می‌کند:

- URL نسبی، protocol-relative، path مطلق، query-only و مسیر بدون scheme به URL سایت تبدیل می‌شود.
- scheme فقط `http` یا `https` است.
- host باید دقیقاً host `home_url()` باشد.
- user و password مجاز نیستند.
- اگر سایت روی port سفارشی باشد، همان port باید تطبیق داشته باشد.
- خروجی با origin سایت و path/query نرمال‌شده ساخته می‌شود.

سپس به‌ترتیب:

1. `url_to_postid()` و بررسی product page برای محصول منتشرشده امتحان می‌شود؛ در صورت موفقیت API URL جزئیات برگردانده می‌شود.
2. archive page از `/page/{n}` جدا می‌شود.
3. termهای `product_cat`، `product_tag` و در صورت وجود `product_brand` با URL canonical مقایسه می‌شوند.
4. shop archive یا product archive شناسایی می‌شود.
5. search archive یا queryهای `post_type=product` بررسی می‌شوند.
6. queryهای مجاز به filter API تبدیل می‌شوند.

کلیدهای query قابل قبول عبارت‌اند از taxonomyهای محصول، `post_type=product`، `s`، کلیدهای pagination، `orderby`، `order`، بازهٔ قیمت، `stock_status`، `featured` و `on_sale`. کلیدهای tracking مثل `utm_*`, `fbclid` و `gclid` نادیده گرفته می‌شوند؛ کلید ناشناخته باعث شکست resolve می‌شود.

این route فقط روی URL همان فروشگاه کار می‌کند و برای resolve کردن به سایت دیگری redirect یا request نمی‌فرستد.

## 9. الگوریتم دسته‌ها و ویژگی‌ها

### 9.1. دسته‌ها

دسته‌ها با SQL مستقیم از جدول‌های term و رابطهٔ محصول استخراج می‌شوند. محدودیت موجودی بر اساس `_stock_status=instock` است، نه محاسبهٔ recursive stock برای variable/grouped. این تفاوت مهم است: قرارداد endpoint دسته‌ها با تابع `stock()` جزئیات محصول یکسان نیست.

### 9.2. ویژگی‌های global

- تعریف‌های global با `wc_get_attribute_taxonomies()` خوانده و بر اساس `attribute_id` صعودی مرتب می‌شوند.
- برای هر taxonomy، حداکثر پنج term با `term_id ASC` خوانده می‌شود.
- ID، code و name term همان دادهٔ WooCommerce هستند.
- دسته‌های مرتبط از محصولات منتشرشده و termهای category آن‌ها استخراج می‌شوند.

### 9.3. ویژگی‌های variation و local

SQL ویژگی‌هایی را می‌خواند که:

- meta key آن‌ها با `attribute_` شروع شود؛
- post از نوع `product_variation` و status آن `publish` یا `private` باشد؛
- parent از نوع `product` و status آن `publish` باشد؛
- مقدار meta خالی نباشد.

نام attribute از بعد از `attribute_` گرفته می‌شود. برای taxonomyهای `pa_`، code بدون پیشوند `pa_` است. برای local attribute، همین نام local استفاده می‌شود.

اگر نام یا option در database ID نداشته باشد، ID مصنوعی منفی با این الگوریتم ساخته می‌شود:

```text
-1 - hexdec(first_7_hex_chars(sha256(serialize([attribute_name, option_value]))))
```

ID منفی عمداً از IDهای واقعی WooCommerce جدا نگه داشته می‌شود.

### 9.4. ادغام، محدودیت و deduplication

1. گزینه‌های global و variation کنار هم قرار می‌گیرند.
2. optionهای variation که code آن‌ها از پنج option اولیه متفاوت باشد به فهرست اضافه می‌شوند.
3. خروجی نهایی options با `array_slice(..., 0, 5)` به پنج مورد محدود می‌شود.
4. attributeها بر اساس `name` ادغام می‌شوند.
5. اگر چند attribute نام نمایشی یکسان داشته باشند، entry با بزرگ‌ترین `id` باقی می‌ماند و code/options/categories همان entry حفظ می‌شود.
6. فقط بعد از این deduplicate، `page` با slice هزار‌تایی اعمال می‌شود؛ بنابراین نام تکراری بین دو صفحه پخش نمی‌شود.

برای categoryهای attributeهای global، نتیجهٔ query در transientی با پیشوند `snappshop_seller_attr_categories_` و مدت `5 * MINUTE_IN_SECONDS` ذخیره می‌شود. query ویژگی‌های variation و فهرست دسته‌های اصلی در هر درخواست دوباره محاسبه می‌شوند، مگر این‌که WordPress/WooCommerce لایهٔ cache دیگری داشته باشد.

## 10. نمونهٔ درخواست و پاسخ بدون credential واقعی

در مثال‌ها `store.example` و `YOUR_TOKEN` جایگزین هستند.

### وضعیت عمومی

```bash
curl -sS https://store.example/wp-json/snappshop-seller/status
```

### فهرست محصولات با filter

```bash
curl -sS \
  -H 'Authorization: Bearer YOUR_TOKEN' \
  'https://store.example/wp-json/snappshop-seller/products?per_page=50&stock_status=instock&orderby=modified&order=desc'
```

### جزئیات محصول

```bash
curl -sS \
  -H 'Authorization: Bearer YOUR_TOKEN' \
  'https://store.example/wp-json/snappshop-seller/products/10000123'
```

### دسته‌ها و ویژگی‌ها

```bash
curl -sS -H 'Authorization: Bearer YOUR_TOKEN' \
  'https://store.example/wp-json/snappshop-seller/categories?page=1'

curl -sS -H 'Authorization: Bearer YOUR_TOKEN' \
  'https://store.example/wp-json/snappshop-seller/attributes?page=1'
```

### وضعیت‌های خطا

| وضعیت | علت سورس‌محور |
|---:|---|
| `401` | هدر Bearer وجود ندارد یا قالب آن معتبر نیست |
| `403` | Bearer ارائه‌شده با token ذخیره‌شده برابر نیست |
| `404` | محصول با `product_code` پیدا نشد، URL قابل resolve نیست، یا route به‌دلیل غیرفعال‌بودن API register نشده است |
| `400` | URL ورودی `/resolve` معتبر نیست یا به همین فروشگاه تعلق ندارد |
| `500` | خطای query دسته‌ها/ویژگی‌ها یا خطای داده‌ای WordPress/WooCommerce |

کدهای خطا و پیام‌های فارسی را باید برای trace در لاگ نگه داشت، اما خود token نباید log شود. افزونه در کد بررسی‌شده rate limit، retry، queue یا idempotency برای این endpointها پیاده نکرده است.

## 11. نکات امنیتی و عملیاتی

- برای store و endpointهای catalog از HTTPS استفاده شود.
- token را مانند password نگهداری و در log، screenshot یا issue عمومی درج نکنید.
- ساخت token جدید اتصال token قبلی را قطع می‌کند؛ token جدید باید در Seller Center جایگزین شود.
- خاموش‌کردن `Require Bearer token` باعث می‌شود هر کسی که آدرس را بداند بتواند تا زمان فعال‌بودن API کاتالوگ را بخواند؛ token ذخیره‌شده حذف نمی‌شود و با روشن‌کردن مجدد دوباره لازم است.
- خاموش‌کردن `API enabled` routeهای کاتالوگ را از registration خارج می‌کند.
- `/status` عمومی است و نسخهٔ PHP، WordPress، WooCommerce و نسخهٔ افزونه را برمی‌گرداند؛ این موضوع برای پایش مفید است اما باید در threat model سایت لحاظ شود.
- headerهای `Cache-Control: private, no-store` و `Vary: Authorization` نباید توسط reverse proxy به cache عمومی تبدیل شوند.
- endpointها read-only هستند؛ افزونه در این نسخه customer data، order data، قیمت یا موجودی SnappShop را به بیرون ارسال نمی‌کند.

## 12. تفاوت با API عملیاتی SnappShop

| موضوع | افزونهٔ WordPress | API عملیاتی `/automation/v1` |
|---|---|---|
| جهت درخواست | Seller Center به store فروشنده | کلاینت/سرویس فروشنده به SnappShop |
| base URL | `https://store.example/wp-json/{base_uri}/` | `https://apix.snappshop.ir/automation/v1` |
| احراز هویت | `Authorization: Bearer` با token ساخته‌شده در WordPress؛ قابل خاموش‌کردن از تنظیمات | قرارداد جداگانهٔ پنل SnappShop، طبق سند عملیاتی موجود |
| دادهٔ اصلی | catalog منتشرشدهٔ WooCommerce، media، category و attribute | vendor، محصول/موجودی/قیمت و order طبق قرارداد عملیاتی |
| عملیات نوشتن | ندارد | ممکن است در قرارداد عملیاتی endpointهای mutation داشته باشد |
| سفارش‌ها | ندارد | در سند عملیاتی routeهای order/events مستند شده‌اند |
| تماس خروجی از plugin | در سورس بررسی‌شده وجود ندارد | موضوع اصلی API عملیاتی است |

سند `mostanadat/snappshop_api_doc.txt` قرارداد `/automation/v1` را پوشش می‌دهد. این فایل فقط رفتار افزونهٔ WordPress را توضیح می‌دهد و نباید برای ساخت کلاینت `/automation/v1` به‌عنوان مستند آن API استفاده شود.

## 13. مواردی که بدون اجرای واقعی قطعی نیستند

- این بررسی با ZIP و خواندن ایستای سورس انجام شده و endpoint روی نصب واقعی WordPress اجرا نشده است.
- ساختار نهایی JSON خطا ممکن است با نسخهٔ WordPress، REST server یا filterهای سایت تغییر جزئی داشته باشد؛ کد خطا و HTTP status از سورس مشخص است.
- رفتار Seller Center در مورد ترتیب فراخوانی، retry، timeout و rate limit در افزونه وجود ندارد و از این کد قابل استنتاج نیست.
- سقف‌های pagination، نوع دادهٔ قیمت و semantics قرارداد بیرونی `/automation/v1` به این افزونه مربوط نیستند.
- محاسبهٔ stock در category query با محاسبهٔ stock جزئیات محصول متفاوت است؛ کلاینت نباید این دو را بدون توجه به route یکی فرض کند.

## نتیجه

این افزونه یک read-only catalog adapter برای WordPress/WooCommerce است. قرارداد قابل اتکای آن بر namespace قابل تنظیم `wp-json/{base_uri}`، token اختیاری/اجباری، کد عمومی عددی محصول و payloadهای کاتالوگ متمرکز است. برای سفارش، به‌روزرسانی قیمت/موجودی یا اتصال خروجی به SnappShop باید سند و کد API عملیاتی `/automation/v1` جداگانه بررسی شود؛ این قابلیت‌ها در نسخهٔ `1.0.4` افزونه وجود ندارند.

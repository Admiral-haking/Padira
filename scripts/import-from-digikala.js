/**
 * ============================================================
 * import-from-digikala.js
 *
 * اسکریپت جامع واردات محصولات از دیجیکالا به سایت second-heart-store
 *
 * کارهایی که انجام میده:
 * 1. دریافت همه واریانت‌های فروشنده از API دیجیکالا
 * 2. دریافت جزئیات کامل محصولات از API عمومی دیجیکالا
 * 3. ایجاد/مپ دسته‌بندی‌ها
 * 4. دانلود تصاویر و ذخیره در GridFS
 * 5. ایجاد محصولات با تمام واریانت‌ها
 * 6. ثبت dgkvariants برای سینک آینده
 * ============================================================
 */

const mongoose = require('mongoose');
const { nanoid } = require('nanoid');
const axios = require('axios');
const { request: digikalaSellerRequest } = require('./lib/digikala-request.cjs');
const { Readable } = require('node:stream');

// ========== CONFIG ==========
const MONGO_URI = process.env.MONGO_URI || process.env.MONGODB_URI;
const DGK_TOKEN = process.env.DGK_TOKEN;
const COLORS_ONLY = process.argv.includes('--colors-only');
const VENDOR_NAME = process.env.DGK_VENDOR_ID || process.env.DGK_SELLER_CODE;
const DGK_SELLER_CODE = process.env.DGK_SELLER_CODE;
const DGK_BASE = process.env.DGK_BASE_URL;
const DGK_PUBLIC_API = process.env.DGK_PUBLIC_API_URL || 'https://api.digikala.com/v2';

if (!DGK_TOKEN)
  throw new Error('DGK_TOKEN is required; credentials must come from the environment');
if (!VENDOR_NAME || !DGK_SELLER_CODE)
  throw new Error(
    'DGK_VENDOR_ID and DGK_SELLER_CODE are required; seller identity must come from the environment',
  );
if (!DGK_BASE)
  throw new Error('DGK_BASE_URL is required; marketplace endpoint must come from the environment');

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function dgkFetch(url) {
  const parsed = new URL(url);
  return digikalaSellerRequest(parsed.pathname.replace(/^.*open-api\/v1\/?/, ''), {
    params: Object.fromEntries(parsed.searchParams.entries()),
  });
}

async function dgkPublicFetch(productId) {
  const url = `${DGK_PUBLIC_API}/product/${productId}/`;
  const res = await axios.get(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; SecondHeartStore/1.0)' },
    validateStatus: () => true,
  });
  if (res.status < 200 || res.status >= 300) {
    if (res.status === 429) {
      console.log('   ⏳ Public API rate limited, waiting 5s...');
      await sleep(5000);
      return dgkPublicFetch(productId);
    }
    return null;
  }
  const data = res.data;
  return data.data?.product || null;
}

const importedMediaByUrl = new Map();

const DIGIKALA_CDN_HOST = /(^|\.)dkstatics(?:-public)?\.digikala\.com$/i;
const TRANSFORMATION_QUERY_KEY = /^(?:x-oss-process|resize|width|height|size|quality|format)$/i;
const MAX_IMPORTED_IMAGE_BYTES = 50 * 1024 * 1024;

function normalizeImageUrl(value) {
  if (typeof value !== 'string' || !/^https?:\/\//i.test(value.trim())) return '';
  const raw = value.trim();
  try {
    const url = new URL(raw);
    url.hash = '';
    if (DIGIKALA_CDN_HOST.test(url.hostname)) {
      for (const key of Array.from(url.searchParams.keys())) {
        if (TRANSFORMATION_QUERY_KEY.test(key)) url.searchParams.delete(key);
      }
    }
    return url.toString();
  } catch {
    return raw.split('#')[0];
  }
}

function extractImageUrls(value, seen = new Set(), depth = 0) {
  if (!value || depth > 12 || seen.has(value)) return [];
  if (typeof value === 'string') {
    const normalized = normalizeImageUrl(value);
    return normalized ? [normalized] : [];
  }
  if (typeof value !== 'object') return [];
  seen.add(value);
  if (Array.isArray(value))
    return [...new Set(value.flatMap((item) => extractImageUrls(item, seen, depth + 1)))];
  const urls = Object.values(value).flatMap((item) => extractImageUrls(item, seen, depth + 1));
  return [...new Set(urls.filter((url) => /^https?:\/\//i.test(url)))];
}

function variantImageUrls(product, sourceVariant, fallbackUrls) {
  const id = String(sourceVariant.product_variant_id ?? '');
  const candidates = [];
  for (const container of [product?.variants_images, product?.variant_images, product?.variants]) {
    if (!container) continue;
    if (!Array.isArray(container) && typeof container === 'object' && id && container[id]) {
      candidates.push(container[id]);
    }
    if (Array.isArray(container)) {
      candidates.push(
        ...container.filter((item) => {
          const itemId = item?.product_variant_id ?? item?.variant_id ?? item?.id;
          return id && String(itemId ?? '') === id;
        }),
      );
    }
  }
  candidates.push(sourceVariant.image, sourceVariant.images, sourceVariant.photos);
  const specific = [...new Set(candidates.flatMap((item) => extractImageUrls(item)))];
  return specific.length ? specific : fallbackUrls;
}

async function storeImportedImage(url) {
  const cleanUrl = normalizeImageUrl(url);
  if (!cleanUrl) return null;
  if (importedMediaByUrl.has(cleanUrl)) return importedMediaByUrl.get(cleanUrl);
  const pending = (async () => {
    const response = await axios.get(cleanUrl, {
      responseType: 'arraybuffer',
      timeout: 30_000,
      maxContentLength: MAX_IMPORTED_IMAGE_BYTES,
      maxBodyLength: MAX_IMPORTED_IMAGE_BYTES,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; SecondHeartStore/1.0)',
        Accept: 'image/*',
      },
      validateStatus: () => true,
    });
    if (response.status < 200 || response.status >= 300 || !response.data?.byteLength) return null;
    const buffer = Buffer.from(response.data);
    if (buffer.byteLength > MAX_IMPORTED_IMAGE_BYTES) return null;
    const contentType = String(response.headers['content-type'] || 'image/jpeg').split(';')[0];
    if (!contentType.toLowerCase().startsWith('image/')) return null;
    const filename = (new URL(cleanUrl).pathname.split('/').pop() || 'digikala-image.jpg').replace(
      /[^a-zA-Z0-9._-]/g,
      '_',
    );
    // The application media route reads from the `fs` bucket. Writing to a
    // separate legacy `media` bucket makes the import look successful while
    // every storefront request falls back to the placeholder image.
    const bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'fs' });
    const originalId = new mongoose.Types.ObjectId();
    await new Promise((resolve, reject) => {
      const upload = bucket.openUploadStreamWithId(originalId, filename, { contentType });
      upload.on('finish', resolve);
      upload.on('error', reject);
      Readable.from(buffer).pipe(upload);
    });
    const mediaId = new mongoose.Types.ObjectId();
    const now = new Date();
    await mongoose.connection.db.collection('media').insertOne({
      _id: mediaId,
      groupId: mediaId,
      kind: 'image',
      scope: 'gallery',
      originalId,
      filename,
      contentType,
      createdAt: now,
      updatedAt: now,
    });
    return mediaId;
  })().catch((error) => {
    console.warn(`   ⚠️ تصویر دیجی‌کالا وارد نشد: ${cleanUrl} (${error.message})`);
    return null;
  });
  importedMediaByUrl.set(cleanUrl, pending);
  return pending;
}

async function importVariantMedia(product, sourceVariant, fallbackUrls) {
  // Do not truncate the source gallery: Digikala may expose more than twelve
  // product/variant photos and each one is useful for the storefront.
  const urls = variantImageUrls(product, sourceVariant, fallbackUrls);
  const mediaIds = [];
  for (const url of urls) {
    const mediaId = await storeImportedImage(url);
    if (mediaId) mediaIds.push(mediaId);
  }
  return mediaIds;
}

// ========== HELPERS ==========

function generateSlug(text) {
  // Try to make readable slug for Persian text
  const latinMap = {
    آ: 'a',
    ا: 'a',
    ب: 'b',
    پ: 'p',
    ت: 't',
    ث: 's',
    ج: 'j',
    چ: 'ch',
    ح: 'h',
    خ: 'kh',
    د: 'd',
    ذ: 'z',
    ر: 'r',
    ز: 'z',
    ژ: 'zh',
    س: 's',
    ش: 'sh',
    ص: 's',
    ض: 'z',
    ط: 't',
    ظ: 'z',
    ع: 'a',
    غ: 'gh',
    ف: 'f',
    ق: 'gh',
    ک: 'k',
    گ: 'g',
    ل: 'l',
    م: 'm',
    ن: 'n',
    و: 'v',
    ه: 'h',
    ی: 'y',
    ئ: 'y',
    ' ': '-',
    _: '-',
    '.': '-',
    '/': '-',
    '\\': '-',
  };

  let slug = '';
  for (const ch of text) {
    slug += latinMap[ch] || ch;
  }

  slug = slug
    .toLowerCase()
    .replace(/[^a-z0-9\-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .substring(0, 80);

  if (!slug || slug.length < 3) {
    slug = nanoid(8);
  }

  return slug;
}

// ========== SCHEMAS ==========

const categorySchema = new mongoose.Schema(
  {
    name: String,
    slug: String,
    parentId: { type: mongoose.Schema.Types.ObjectId, default: null },
    path: { type: String, unique: true },
    ancestors: [{ type: mongoose.Schema.Types.ObjectId }],
    depth: Number,
    position: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    productTypeId: { type: mongoose.Schema.Types.ObjectId, default: null },
  },
  { timestamps: true },
);

const productSchema = new mongoose.Schema(
  {
    productTypeId: { type: mongoose.Schema.Types.ObjectId, required: true },
    typeVersion: { type: Number, default: 1 },
    title: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    description: String,
    brand: String,
    attributeValues: [{ key: String, value: mongoose.Schema.Types.Mixed }],
    attrs: { type: Map, of: mongoose.Schema.Types.Mixed, default: () => new Map() },
    variants: [
      {
        sku: String,
        attributeValues: [{ key: String, value: mongoose.Schema.Types.Mixed }],
        price: {
          model: { type: String, enum: ['fixed', 'per_unit'], default: 'fixed' },
          amount: { type: Number, required: true, min: 0 },
        },
        offer: {
          amount: Number,
          startsAt: Date,
          endsAt: Date,
          label: String,
        },
        inventory: {
          trackingUnit: {
            type: String,
            enum: ['unit', 'pair', 'kg', 'g', 'lb', 'oz', 'l', 'ml'],
            default: 'unit',
          },
          quantity: { type: Number, required: true, min: 0 },
        },
        minimumOrderQuantity: Number,
        maximumOrderQuantity: Number,
        mediaIds: [{ type: mongoose.Schema.Types.ObjectId }],
        barcode: String,
        active: { type: Boolean, default: true },
        colorKey: String,
        colorName: String,
      },
    ],
    categories: [{ type: mongoose.Schema.Types.ObjectId }],
    searchableText: String,
    status: { type: String, enum: ['draft', 'active', 'archived'], default: 'active' },
    seoTitle: String,
    seoDescription: String,
    showInCart: { type: Boolean, default: true },
  },
  { timestamps: true },
);

const dgkVariantSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId },
    variantId: { type: mongoose.Schema.Types.ObjectId },
    barcode: String,
    dgkVariantId: { type: Number, required: true },
    dgkProductId: { type: Number, required: true },
    quantity: { type: Number, required: true },
    displayName: String,
    vendorId: { type: String, required: true },
    price: { type: Number, required: true },
  },
  { timestamps: true },
);

const productTypeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true },
    version: { type: Number, default: 1 },
    attributes: [
      {
        key: String,
        label: String,
        kind: {
          type: String,
          enum: ['text', 'number', 'boolean', 'enum', 'multi-enum', 'json', 'color'],
        },
        required: { type: Boolean, default: false },
        variant: { type: Boolean, default: false },
        filterable: { type: Boolean, default: false },
        searchable: { type: Boolean, default: false },
        enumValues: [String],
        unit: String,
      },
    ],
  },
  { timestamps: true },
);

function normalizeColorName(value) {
  return String(value ?? '')
    .trim()
    .toLocaleLowerCase('fa-IR')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u200c\u200f]/g, '')
    .replace(/\s+/g, ' ');
}

function colorSwatch(name) {
  let hash = 0;
  for (const char of String(name)) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return `#${(hash >>> 0).toString(16).padStart(6, '0').slice(-6).toUpperCase()}`;
}

function digikalaColorName(item) {
  const theme = (Array.isArray(item?.theme_values) ? item.theme_values : []).find((entry) => {
    const label = String(
      entry?.themeLabel ?? entry?.theme_label ?? entry?.themeType ?? entry?.theme_type ?? '',
    ).toLowerCase();
    return label.includes('رنگ') || label.includes('color') || label.includes('colour');
  });
  const themed = theme?.themeValue ?? theme?.theme_value ?? theme?.value ?? theme;
  const themedName =
    themed?.titleFa ?? themed?.title_fa ?? themed?.rtlName ?? themed?.name ?? themed?.title;
  if (String(themedName ?? '').trim()) return String(themedName).trim();
  const raw = item?.sku_config?.color ?? item?.color ?? item?.color_name ?? item?.colorName;
  return typeof raw === 'object'
    ? String(raw?.titleFa ?? raw?.title_fa ?? raw?.name ?? raw?.title ?? '').trim()
    : String(raw ?? '').trim();
}

function digikalaPriceRial(item) {
  const candidates = [item?.price_sale, item?.price, item?.seller_price, item?.selling_price];
  for (const candidate of candidates) {
    const value = Number(candidate);
    if (Number.isFinite(value) && value > 0) return value;
  }
  return null;
}

function digikalaActive(item) {
  const value = item?.active ?? item?.is_active ?? item?.variant_active;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'string')
    return !['0', 'false', 'inactive', 'disabled', 'off'].includes(value.trim().toLowerCase());
  return true;
}

async function persistDigikalaColors(colorNames) {
  const names = new Map();
  for (const name of colorNames) {
    const trimmed = String(name ?? '').trim();
    if (trimmed) names.set(normalizeColorName(trimmed), trimmed);
  }
  if (!names.size) return { productTypes: 0, added: 0 };
  const collection = mongoose.connection.db.collection('producttypes');
  const types = await collection.find({}, { projection: { attributes: 1 } }).toArray();
  let added = 0;
  for (const type of types) {
    const attributes = Array.isArray(type.attributes)
      ? type.attributes.map((item) => ({ ...item }))
      : [];
    const index = attributes.findIndex((item) => item?.kind === 'color' || item?.key === 'color');
    const color =
      index >= 0
        ? {
            ...attributes[index],
            values: Array.isArray(attributes[index].values) ? [...attributes[index].values] : [],
          }
        : {
            key: 'color',
            label: 'رنگ',
            kind: 'color',
            variant: true,
            filterable: true,
            searchable: true,
            values: [],
          };
    const seen = new Set(
      color.values.map((value) => normalizeColorName(value?.name ?? value?.rtlName ?? value?.key)),
    );
    for (const [identity, name] of names) {
      if (seen.has(identity)) continue;
      color.values.push({
        key: `color-${
          identity
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '')
            .slice(0, 40) || Buffer.from(name).toString('hex').slice(0, 12)
        }`,
        name,
        rtlName: name,
        swatches: [colorSwatch(name)],
        active: true,
      });
      seen.add(identity);
      added += 1;
    }
    if (index >= 0) attributes[index] = color;
    else attributes.push(color);
    await collection.updateOne(
      { _id: type._id },
      { $set: { attributes, updatedAt: new Date() }, $inc: { version: 1 } },
    );
  }
  return { productTypes: types.length, added };
}

// ========== MAIN ==========

async function main() {
  console.log('\n🚀 شروع فرآیند import از دیجیکالا');
  console.log('='.repeat(60));

  // Connect to MongoDB
  await mongoose.connect(MONGO_URI);
  console.log('✅ Connected to MongoDB');

  const Category = mongoose.models.Category || mongoose.model('Category', categorySchema);
  const Product = mongoose.models.Product || mongoose.model('Product', productSchema);
  const DgkVariant = mongoose.models.dgkVariant || mongoose.model('dgkVariant', dgkVariantSchema);
  const ProductType =
    mongoose.models.ProductType || mongoose.model('ProductType', productTypeSchema);

  // ========== PHASE 1: Fetch all variants ==========
  console.log('\n📦 فاز ۱: دریافت همه واریانت‌ها از API دیجیکالا...');

  // Get total pages
  const firstPage = await dgkFetch(`${DGK_BASE}/variants?page=1`);
  const totalPages = firstPage.data?.pager?.total_pages || 1;
  const totalItems = firstPage.data?.pager?.total_rows || 0;
  console.log(`   📊 کل واریانت‌ها: ${totalItems} در ${totalPages} صفحه`);

  // Fetch all pages (in batches of 10 for speed)
  const allVariants = [];
  const productMap = {};

  // Process page 1 first
  for (const item of firstPage.data?.items || []) {
    allVariants.push(item);
    if (!productMap[item.product_id]) {
      productMap[item.product_id] = {
        product_id: item.product_id,
        product_title: item.product_title,
        category_id: item.category_id,
        category_title: item.main_category_title,
        variants: [],
      };
    }
    productMap[item.product_id].variants.push(item);
  }
  console.log(`   ✅ صفحه ۱/${totalPages}: ${firstPage.data?.items?.length || 0} واریانت`);

  // Fetch pages serially; parallel page reads amplify Digikala 429 responses.
  const BATCH_SIZE = 1;
  const failedPages = [];
  for (let start = 2; start <= totalPages; start += BATCH_SIZE) {
    const end = Math.min(start + BATCH_SIZE - 1, totalPages);
    const promises = [];

    for (let p = start; p <= end; p++) {
      promises.push(
        dgkFetch(`${DGK_BASE}/variants?page=${p}`)
          .then((data) => ({ page: p, data }))
          .catch((err) => ({ page: p, error: err.message })),
      );
    }

    const results = await Promise.all(promises);
    let count = 0;

    for (const result of results) {
      if (result.error) {
        console.log(`   ❌ صفحه ${result.page}: ${result.error}`);
        failedPages.push(result.page);
        continue;
      }
      const items = result.data.data?.items || [];
      count += items.length;
      for (const item of items) {
        allVariants.push(item);
        if (!productMap[item.product_id]) {
          productMap[item.product_id] = {
            product_id: item.product_id,
            product_title: item.product_title,
            category_id: item.category_id,
            category_title: item.main_category_title,
            variants: [],
          };
        }
        productMap[item.product_id].variants.push(item);
      }
    }

    console.log(
      `   ✅ صفحات ${start}-${end}/${totalPages}: ${count} واریانت (مجموع: ${allVariants.length})`,
    );
  }

  if (failedPages.length) {
    throw new Error(
      `واردات متوقف شد؛ داده‌ی دیجی‌کالا ناقص است. صفحات دریافت‌نشده: ${failedPages.join(', ')}`,
    );
  }

  const uniqueProducts = Object.values(productMap);
  console.log(`\n   📦 ${uniqueProducts.length} محصول منحصربفرد شناسایی شد`);
  console.log(`   📊 در ${allVariants.length} واریانت مختلف`);

  const importedColorNames = allVariants.map(digikalaColorName).filter(Boolean);
  const colorSync = await persistDigikalaColors(importedColorNames);
  console.log(
    `   🎨 ${colorSync.added} رنگ تازه در ${colorSync.productTypes} نوع محصول ثبت/همگام شد`,
  );
  if (COLORS_ONLY) {
    console.log(
      JSON.stringify(
        {
          mode: 'colors-only',
          variants: allVariants.length,
          colors: new Set(importedColorNames.map(normalizeColorName)).size,
          ...colorSync,
        },
        null,
        2,
      ),
    );
    await mongoose.disconnect();
    return;
  }

  // ========== PHASE 2: Get existing products from DB ==========
  console.log('\n🔍 فاز ۲: بررسی محصولات موجود در دیتابیس...');

  const existingProducts = await Product.find({}).lean();
  console.log(`   📊 ${existingProducts.length} محصول موجود در دیتابیس`);

  // Build barcode to product mapping
  const barcodeToProduct = {};
  for (const product of existingProducts) {
    for (const variant of product.variants || []) {
      if (variant.barcode) {
        barcodeToProduct[variant.barcode] = product;
      }
    }
  }
  console.log(`   🔗 ${Object.keys(barcodeToProduct).length} بارکد در محصولات موجود`);

  // ========== PHASE 3: Create/Match Categories ==========
  console.log('\n📁 فاز ۳: ایجاد دسته‌بندی‌های جدید...');

  const existingCategories = await Category.find({}).lean();
  const catByName = {};
  for (const cat of existingCategories) {
    catByName[cat.name] = cat;
  }

  // Map Digikala categories to site categories or create new ones
  const dgkToLocalCategory = {};
  const categoryNamesSeen = new Set(existingCategories.map((c) => c.name));

  // Get unique categories from Digikala products
  const uniqueCatIds = [...new Set(uniqueProducts.map((p) => p.category_id))];
  const categoryDetails = {};

  for (const catId of uniqueCatIds) {
    try {
      const catRes = await axios.get(`${DGK_PUBLIC_API}/category/${catId}/`, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        validateStatus: () => true,
      });
      if (catRes.status >= 200 && catRes.status < 300) {
        const catData = catRes.data;
        categoryDetails[catId] = catData.data?.category;
        const catInfo = categoryDetails[catId];
        console.log(
          `   📁 ${catId}: ${catInfo?.title_fa || 'N/A'} (breadcrumb: ${catInfo?.breadcrumb?.map((b) => b.title_fa).join(' > ') || 'N/A'})`,
        );
      }
    } catch (e) {
      console.log(`   ⚠️ Could not fetch category ${catId}: ${e.message}`);
    }
    await sleep(300); // Be gentle with API
  }

  // Create/Find categories
  for (const catId of uniqueCatIds) {
    const info = categoryDetails[catId];
    const title =
      info?.title_fa ||
      productMap[Object.values(productMap).find((p) => p.category_id === catId)?.product_id]
        ?.category_title ||
      `Category_${catId}`;

    // Check if category with this name already exists
    if (catByName[title]) {
      dgkToLocalCategory[catId] = catByName[title];
      console.log(`   ✅ "${title}" از قبل وجود دارد (${catByName[title]._id})`);
      continue;
    }

    // Map to existing similar category
    const similar = Object.keys(catByName).find((k) => k.includes(title) || title.includes(k));
    if (similar) {
      dgkToLocalCategory[catId] = catByName[similar];
      console.log(`   🔗 "${title}" → "${similar}" (mapped)`);
      continue;
    }

    // Create new category
    const slug = generateSlug(title + '-' + catId);
    const path = `dgk-${slug}`;

    try {
      const newCat = await Category.create({
        name: title,
        slug: slug,
        path: path,
        depth: 0,
        position: 0,
        isActive: true,
      });
      dgkToLocalCategory[catId] = newCat;
      catByName[title] = newCat;
      console.log(`   ✅ "${title}" ایجاد شد (${newCat._id})`);
    } catch (err) {
      console.log(`   ❌ خطا در ایجاد دسته "${title}": ${err.message}`);
    }
  }

  console.log(`\n   📁 ${Object.keys(dgkToLocalCategory).length} دسته‌بندی مپ شد`);

  // ========== PHASE 4: Get or Create Product Types ==========
  console.log('\n🏷️  فاز ۴: آماده‌سازی نوع محصولات...');

  const existingTypes = await ProductType.find({}).lean();
  const typeByName = {};
  for (const t of existingTypes) {
    typeByName[t.name] = t;
  }

  // Create a general product type for Digikala products
  let dgkProductType = typeByName['متفرقه'];
  if (!dgkProductType) {
    dgkProductType = await ProductType.create({
      name: 'متفرقه',
      version: 1,
      attributes: [
        { key: 'color', label: 'رنگ', kind: 'color', variant: true, filterable: true },
        { key: 'size', label: 'سایز', kind: 'text', variant: true, filterable: true },
        { key: 'material', label: 'جنس', kind: 'text', variant: false },
        { key: 'brand', label: 'برند', kind: 'text', variant: false, filterable: true },
      ],
    });
    console.log('   ✅ نوع محصول "متفرقه" ایجاد شد');
  } else {
    console.log('   ✅ نوع محصول "متفرقه" از قبل وجود دارد');
  }

  // ========== PHASE 5: Process Products ==========
  console.log('\n🛒 فاز ۵: ایجاد/به‌روزرسانی محصولات...');

  let created = 0;
  let updated = 0;
  let skipped = 0;
  let errors = 0;

  // Process in batches to avoid rate limiting
  // Product creation mutates the barcode map; serialize it to avoid duplicate
  // products when two source rows share a barcode.
  const PRODUCT_BATCH = 1;

  for (let i = 0; i < uniqueProducts.length; i += PRODUCT_BATCH) {
    const batch = uniqueProducts.slice(i, i + PRODUCT_BATCH);

    console.log(
      `\n   📦 پردازش محصولات ${i + 1}-${Math.min(i + PRODUCT_BATCH, uniqueProducts.length)}/${uniqueProducts.length}...`,
    );

    const productPromises = batch.map(async (dgkProduct, batchIdx) => {
      const pid = dgkProduct.product_id;
      const title = dgkProduct.product_title || `Product ${pid}`;

      // A product can be partially imported. Never skip the whole product just
      // because one of its source variants already exists locally.
      const existingProducts = new Map();
      for (const variant of dgkProduct.variants) {
        const existing = variant.supplier_code ? barcodeToProduct[variant.supplier_code] : null;
        if (existing?._id) existingProducts.set(String(existing._id), existing);
      }

      if (existingProducts.size > 1) {
        skipped++;
        console.log(
          `   ⚠️ [${pid}] "${title.substring(0, 30)}..." - بارکدهای این کالا به چند محصول محلی نگاشت شده‌اند؛ قرنطینه شد`,
        );
        return;
      }

      const existingProduct = existingProducts.values().next().value || null;
      const existingBarcodes = new Set(
        (existingProduct?.variants || [])
          .map((variant) => String(variant.barcode || ''))
          .filter(Boolean),
      );
      const sourceVariants = dgkProduct.variants.filter(
        (variant) => variant.supplier_code && !existingBarcodes.has(String(variant.supplier_code)),
      );

      if (existingProduct && sourceVariants.length === 0) {
        skipped++;
        console.log(`   ⏩ [${pid}] "${title.substring(0, 30)}..." - از قبل وجود دارد (اسکیپ)`);
        return;
      }

      // Fetch full product details from Digikala public API
      await sleep(500 + Math.random() * 500);
      let productDetail = null;
      try {
        productDetail = await dgkPublicFetch(pid);
      } catch (e) {
        console.log(`   ⚠️ [${pid}] خطا در دریافت جزئیات: ${e.message}`);
      }

      const brand = productDetail?.brand?.title_fa || '';
      const description = productDetail?.description || productDetail?.meta?.description || '';
      const specs = productDetail?.specifications || [];
      const images = productDetail?.images || {};
      const galleryImageUrls = [
        ...new Set([
          ...extractImageUrls(images),
          ...extractImageUrls(productDetail?.variants_images),
        ]),
      ];

      // Build attribute values from specifications
      const attributeValues = [];
      if (brand) attributeValues.push({ key: 'brand', value: brand });

      // Generate searchable text
      const searchTerms = [title, brand, dgkProduct.category_title].filter(Boolean);
      const searchableText = searchTerms.join(' | ');

      // Build variants
      const localVariants = [];
      const dgkVariantsToSave = [];

      for (const v of sourceVariants.length > 0 ? sourceVariants : dgkProduct.variants) {
        const barcode = v.supplier_code;
        const priceRial = digikalaPriceRial(v);
        if (priceRial == null) {
          console.log(
            `   ⚠️ [${pid}] واریانت ${barcode || v.product_variant_id} بدون قیمت معتبر؛ وارد نشد`,
          );
          continue;
        }
        const dgkPrice = priceRial / 10; // Digikala prices are Rial; site prices are Toman.
        const stock = v.marketplace_seller_stock || 0;

        // Extract color/size from sku_config
        let colorName = '';
        let sizeName = '';
        if (v.sku_config) {
          colorName = digikalaColorName(v);
          sizeName = v.sku_config.size || '';
        }

        const attrVals = [];
        if (colorName) attrVals.push({ key: 'color', value: colorName });
        if (sizeName) attrVals.push({ key: 'size', value: sizeName });

        const mediaIds = await importVariantMedia(productDetail, v, galleryImageUrls);

        const localVariant = {
          sku: barcode || nanoid(12),
          attributeValues: attrVals,
          price: {
            model: 'fixed',
            amount: dgkPrice,
          },
          inventory: {
            trackingUnit: 'unit',
            quantity: stock,
          },
          barcode: barcode,
          mediaIds,
          active: digikalaActive(v),
          colorKey: colorName,
          colorName: colorName,
        };

        localVariants.push(localVariant);

        dgkVariantsToSave.push({
          barcode: barcode,
          dgkVariantId: v.product_variant_id,
          dgkProductId: pid,
          quantity: stock,
          displayName: v.title,
          vendorId: VENDOR_NAME,
          price: dgkPrice,
        });
      }

      if (localVariants.length === 0) {
        console.log(`   ⚠️ [${pid}] "${title.substring(0, 30)}..." - بدون واریانت`);
        skipped++;
        return;
      }

      // Create slug
      let slug = generateSlug(title);

      // Ensure unique slug
      let slugSuffix = '';
      while (true) {
        const exists = await Product.findOne({ slug: slug + slugSuffix }).lean();
        if (!exists) break;
        slugSuffix = '-' + nanoid(4);
      }
      slug += slugSuffix;

      // Get local category
      const localCategory = dgkToLocalCategory[dgkProduct.category_id];
      const categories = localCategory ? [localCategory._id] : [];

      try {
        if (existingProduct) {
          // Append only missing variants. The barcode guard keeps a repeated
          // import idempotent if another process populated one in the meantime.
          await Product.updateOne(
            {
              _id: existingProduct._id,
              variants: {
                $not: { $elemMatch: { barcode: { $in: localVariants.map((v) => v.barcode) } } },
              },
            },
            { $push: { variants: { $each: localVariants } }, $set: { updatedAt: new Date() } },
          );

          const mergedProduct = await Product.findById(existingProduct._id).lean();
          for (const dv of dgkVariantsToSave) {
            const matchingVariant = mergedProduct?.variants?.find((v) => v.barcode === dv.barcode);
            if (!matchingVariant) continue;
            const alreadyLinked = await DgkVariant.exists({
              vendorId: dv.vendorId,
              barcode: dv.barcode,
              dgkVariantId: dv.dgkVariantId,
            });
            if (!alreadyLinked) {
              await DgkVariant.create({
                productId: mergedProduct._id,
                variantId: matchingVariant._id,
                barcode: dv.barcode,
                dgkVariantId: dv.dgkVariantId,
                dgkProductId: dv.dgkProductId,
                quantity: dv.quantity,
                displayName: dv.displayName,
                vendorId: dv.vendorId,
                price: dv.price,
              });
            }
          }

          for (const v of localVariants) {
            if (v.barcode) barcodeToProduct[v.barcode] = existingProduct;
          }
          updated++;
          console.log(
            `   🔄 [${pid}] "${title.substring(0, 40)}..." - ${localVariants.length} واریانت جدید به محصول موجود اضافه شد`,
          );
          return;
        }

        // Create the product
        const newProduct = await Product.create({
          productTypeId: dgkProductType._id,
          typeVersion: dgkProductType.version,
          title: title,
          slug: slug,
          description: description,
          brand: brand,
          attributeValues: attributeValues,
          variants: localVariants,
          categories: categories,
          searchableText: searchableText,
          status: 'active',
          showInCart: true,
          seoTitle: title,
          seoDescription: description
            ? description.substring(0, 160)
            : `خرید ${title} با بهترین قیمت`,
        });

        // Now create dgk variant records
        for (const dv of dgkVariantsToSave) {
          const matchingVariant = newProduct.variants.find((v) => v.barcode === dv.barcode);
          await DgkVariant.create({
            productId: newProduct._id,
            variantId: matchingVariant?._id,
            barcode: dv.barcode,
            dgkVariantId: dv.dgkVariantId,
            dgkProductId: dv.dgkProductId,
            quantity: dv.quantity,
            displayName: dv.displayName,
            vendorId: dv.vendorId,
            price: dv.price,
          });
        }

        created++;
        console.log(
          `   ✅ [${pid}] "${title.substring(0, 40)}..." - ایجاد شد (${localVariants.length} واریانت)`,
        );

        // Update barcode map
        for (const v of localVariants) {
          if (v.barcode) {
            barcodeToProduct[v.barcode] = newProduct;
          }
        }
      } catch (err) {
        errors++;
        console.log(`   ❌ [${pid}] "${title.substring(0, 30)}..." - خطا: ${err.message}`);
      }
    });

    await Promise.allSettled(productPromises);
  }

  // ========== SUMMARY ==========
  console.log('\n' + '='.repeat(60));
  console.log('📊 گزارش نهایی:');
  console.log('   📦 کل محصولات دیجیکالا:', uniqueProducts.length);
  console.log('   ✅ ایجاد شده:', created);
  console.log('   🔄 به‌روزرسانی:', updated);
  console.log('   ⏩ از قبل موجود (اسکیپ):', skipped);
  console.log('   ❌ خطا:', errors);
  console.log('   📁 کل دسته‌بندی‌های مپ شده:', Object.keys(dgkToLocalCategory).length);

  await mongoose.disconnect();
  console.log('\n✅ فرآیند با موفقیت به پایان رسید! 🎉');
}

main().catch((err) => {
  console.error('❌ خطای کلی:', err);
  process.exit(1);
});

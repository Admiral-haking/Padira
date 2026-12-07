/**
 * sync-dgk-daily.js
 *
 * اسکریپت سینک روزانه - محصولات جدید از دیجیکالا رو اضافه می‌کنه
 * قراره توسط کرون جاب هر روز اجرا بشه
 */

const mongoose = require('mongoose');
const { nanoid } = require('nanoid');
const fs = require('fs');
const { request } = require('./lib/digikala-request.cjs');

const MONGO_URI = process.env.MONGO_URI || process.env.MONGODB_URI;
const DGK_SELLER_CODE = process.env.DGK_SELLER_CODE;
const DGK_VENDOR_ID = process.env.DGK_VENDOR_ID || DGK_SELLER_CODE;
const BASE = process.env.DGK_BASE_URL;

if (!MONGO_URI) throw new Error('MONGO_URI or MONGODB_URI is required');
if (!DGK_SELLER_CODE || !DGK_VENDOR_ID)
  throw new Error('DGK_SELLER_CODE and DGK_VENDOR_ID are required');
if (!BASE) throw new Error('DGK_BASE_URL is required');

function generateSlug(text) {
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
  };
  let slug = '';
  for (const ch of text) slug += latinMap[ch] || ch;
  slug = slug
    .toLowerCase()
    .replace(/[^a-z0-9\-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .substring(0, 80);
  return slug || nanoid(8);
}

async function main() {
  if (!MONGO_URI) throw new Error('MONGO_URI or MONGODB_URI is required');
  console.log(`\n🔄 [${new Date().toISOString()}] شروع سینک روزانه دیجیکالا...`);

  await mongoose.connect(MONGO_URI);
  console.log('✅ Connected to MongoDB');

  const db = mongoose.connection.db;

  // Load existing barcodes for quick lookup
  const existingProducts = await db
    .collection('products')
    .find({})
    .project({ variants: 1 })
    .toArray();
  const barcodeMap = {};
  for (const p of existingProducts) {
    for (const v of p.variants || []) {
      if (v.barcode) barcodeMap[v.barcode] = true;
    }
  }
  console.log(`🔍 ${Object.keys(barcodeMap).length} بارکد موجود`);

  // Fetch current variants from Digikala
  const firstData = await request('/variants', { params: { page: 1 } });
  const totalPages = firstData.data?.pager?.total_pages || 1;
  console.log(`📦 ${firstData.data?.pager?.total_rows} واریانت در ${totalPages} صفحه`);

  const allNewVariants = [];

  // Check page 1
  for (const item of firstData.data?.items || []) {
    if (item.supplier_code && !barcodeMap[item.supplier_code]) {
      allNewVariants.push(item);
    }
  }

  // Check remaining pages (quick scan - only check barcodes)
  for (let page = 2; page <= totalPages; page++) {
    try {
      const data = await request('/variants', { params: { page } });
      for (const item of data.data?.items || []) {
        if (item.supplier_code && !barcodeMap[item.supplier_code]) {
          allNewVariants.push(item);
        }
      }
    } catch (e) {
      console.log(`   ⚠️ صفحه ${page}: ${e.message}`);
    }
  }

  if (allNewVariants.length === 0) {
    console.log('✨ محصول جدیدی یافت نشد!');
    await mongoose.disconnect();
    return;
  }

  console.log(`🆕 ${allNewVariants.length} واریانت جدید پیدا شد!`);

  // Group by product_id
  const newProductsMap = {};
  for (const item of allNewVariants) {
    if (!newProductsMap[item.product_id]) {
      newProductsMap[item.product_id] = {
        product_id: item.product_id,
        product_title: item.product_title,
        category_id: item.category_id,
        category_title: item.main_category_title,
        variants: [],
      };
    }
    newProductsMap[item.product_id].variants.push({
      product_variant_id: item.product_variant_id,
      supplier_code: item.supplier_code,
      title: item.title,
      price_sale: item.price_sale,
      stock: item.marketplace_seller_stock,
      sku_config: item.sku_config,
    });
  }

  const newProducts = Object.values(newProductsMap);
  console.log(`🆕 ${newProducts.length} محصول جدید برای ایجاد`);

  // Get/create categories
  const categories = await db.collection('categories').find({}).toArray();
  const catByName = {};
  for (const c of categories) catByName[c.name] = c;

  const productType = await db.collection('producttypes').findOne({ name: 'متفرقه' });
  if (!productType) {
    console.log('❌ ProductType "متفرقه" یافت نشد!');
    await mongoose.disconnect();
    return;
  }

  let created = 0;
  let errors = 0;

  for (const dgkProduct of newProducts) {
    const title = dgkProduct.product_title || `Product ${dgkProduct.product_id}`;
    const variants = dgkProduct.variants || [];

    const localVariants = [];
    const dgkVariantsToSave = [];

    for (const v of variants) {
      const barcode = v.supplier_code;
      const price = Math.round(v.price_sale / 10);
      const stock = v.stock || 0;

      let colorName = '',
        sizeName = '';
      if (v.sku_config) {
        colorName = v.sku_config.color || '';
        sizeName = v.sku_config.size || '';
      }

      const attrVals = [];
      if (colorName)
        attrVals.push({
          key: 'color',
          value: { name: colorName, key: colorName.toLowerCase().replace(/\s+/g, '-') },
        });
      if (sizeName) attrVals.push({ key: 'size', value: sizeName });

      localVariants.push({
        sku: barcode || nanoid(12),
        attributeValues: attrVals,
        price: { model: 'fixed', amount: price || 0 },
        inventory: { trackingUnit: 'unit', quantity: stock },
        barcode: barcode,
        active: true,
        colorKey: colorName,
        colorName: colorName,
      });

      dgkVariantsToSave.push({
        barcode,
        dgkVariantId: v.product_variant_id,
        dgkProductId: dgkProduct.product_id,
        quantity: stock,
        displayName: v.title || title,
        vendorId: DGK_VENDOR_ID,
        price: price || 0,
      });
    }

    if (localVariants.length === 0) continue;

    // Create slug
    let slug = generateSlug(title);
    let finalSlug = slug;
    let suffix = '';
    while (await db.collection('products').findOne({ slug: finalSlug })) {
      suffix = '-' + nanoid(4);
      finalSlug = slug + suffix;
    }

    // Get category
    const catName = dgkProduct.category_title;
    let catIds = [];
    if (catByName[catName]) {
      catIds = [catByName[catName]._id];
    }

    try {
      const result = await db.collection('products').insertOne({
        productTypeId: productType._id,
        typeVersion: productType.version || 1,
        title: title,
        slug: finalSlug,
        description: '',
        brand: '',
        attributeValues: [],
        variants: localVariants,
        categories: catIds,
        searchableText: [title, catName].filter(Boolean).join(' | '),
        status: 'active',
        showInCart: true,
        seoTitle: title,
        seoDescription: `خرید ${title} با بهترین قیمت و ارسال سریع`,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      // Save dgk variants
      for (const dv of dgkVariantsToSave) {
        const matchVariant = localVariants.find((v) => v.barcode === dv.barcode);
        await db.collection('dgkvariants').insertOne({
          productId: result.insertedId,
          variantId: matchVariant?._id ?? null,
          barcode: dv.barcode,
          dgkVariantId: dv.dgkVariantId,
          dgkProductId: dv.dgkProductId,
          quantity: dv.quantity,
          displayName: dv.displayName,
          vendorId: DGK_VENDOR_ID,
          price: dv.price,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        // Update map
        barcodeMap[dv.barcode] = true;
      }

      created++;
    } catch (err) {
      errors++;
    }
  }

  console.log(`\n📊 نتیجه سینک:`);
  console.log(`   ✅ ${created} محصول جدید ایجاد شد`);
  console.log(`   ❌ ${errors} خطا`);

  await mongoose.disconnect();
  console.log(`✅ [${new Date().toISOString()}] سینک روزانه به پایان رسید!\n`);
}

main().catch((err) => {
  console.error('❌ Error:', err.message);
  process.exit(1);
});

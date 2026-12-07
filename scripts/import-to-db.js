/**
 * import-to-db.js
 *
 * خواندن محصولات از فایل JSON دیجیکالا و ایجاد در دیتابیس MongoDB
 * با دسته‌بندی، واریانت‌ها، بارکد و اطلاعات کامل
 */

const mongoose = require('mongoose');
const { nanoid } = require('nanoid');
const fs = require('fs');

const MONGO_URI = process.env.MONGO_URI;
const INPUT_FILE = process.env.DGK_IMPORT_FILE || '/tmp/dgk_all_products.json';
const IMPORT_VENDOR_ID = process.env.DGK_IMPORT_VENDOR_ID || '';

// ========== HELPERS ==========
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

async function ensureUniqueSlug(Product, slug) {
  let finalSlug = slug;
  let suffix = '';
  while (await Product.findOne({ slug: finalSlug }).lean()) {
    suffix = '-' + nanoid(4);
    finalSlug = slug + suffix;
  }
  return finalSlug;
}

// ========== MAIN ==========
async function main() {
  if (!MONGO_URI) throw new Error('MONGO_URI is required');
  console.log('\n🚀 شروع import محصولات دیجیکالا به دیتابیس...\n');

  // Connect to MongoDB
  await mongoose.connect(MONGO_URI);
  console.log('✅ Connected to MongoDB\n');

  // Get collections
  const db = mongoose.connection.db;
  const Product =
    mongoose.models.Product ||
    mongoose.model('Product', new mongoose.Schema({}, { strict: false, timestamps: true }));
  const Category =
    mongoose.models.Category ||
    mongoose.model('Category', new mongoose.Schema({}, { strict: false, timestamps: true }));
  const ProductType =
    mongoose.models.ProductType ||
    mongoose.model('ProductType', new mongoose.Schema({}, { strict: false, timestamps: true }));
  const DgkVariant =
    mongoose.models.dgkVariant ||
    mongoose.model('dgkVariant', new mongoose.Schema({}, { strict: false, timestamps: true }));

  // Load JSON data
  const products = JSON.parse(fs.readFileSync(INPUT_FILE, 'utf8'));
  console.log(`📦 ${products.length} محصول از فایل JSON بارگذاری شد\n`);

  // ========== PHASE 1: Load existing data ==========
  console.log('🔍 فاز ۱: بارگذاری اطلاعات موجود...');

  const existingProducts = await Product.find({}).lean();
  const existingCategories = await Category.find({}).lean();
  const existingTypes = await ProductType.find({}).lean();
  const existingDgkVariants = await DgkVariant.find({}).lean();

  console.log(`   📊 محصولات موجود: ${existingProducts.length}`);
  console.log(`   📊 دسته‌بندی‌های موجود: ${existingCategories.length}`);
  console.log(`   📊 نوع محصولات موجود: ${existingTypes.length}`);
  console.log(`   📊 dgk واریانت‌های موجود: ${existingDgkVariants.length}`);

  // Build lookup maps
  const catByName = {};
  for (const c of existingCategories) catByName[c.name] = c;

  const barcodeToProduct = {};
  for (const p of existingProducts) {
    for (const v of p.variants || []) {
      if (v.barcode) barcodeToProduct[v.barcode] = p;
    }
  }
  console.log(`   🔗 ${Object.keys(barcodeToProduct).length} بارکد در محصولات موجود`);

  // Find or create product type
  let dgkType = existingTypes.find((t) => t.name === 'متفرقه');
  if (!dgkType) {
    dgkType = await ProductType.create({
      name: 'متفرقه',
      version: 1,
      attributes: [
        { key: 'color', label: 'رنگ', kind: 'color', variant: true, filterable: true },
        { key: 'size', label: 'سایز', kind: 'text', variant: true, filterable: true },
        { key: 'brand', label: 'برند', kind: 'text', variant: false, filterable: true },
      ],
    });
    console.log('   ✅ نوع محصول "متفرقه" ایجاد شد');
  } else {
    console.log('   ✅ نوع محصول "متفرقه" موجود است');
  }

  // ========== PHASE 2: Create Categories ==========
  console.log('\n📁 فاز ۲: ایجاد دسته‌بندی‌های جدید...');

  const catMap = {}; // dgk category_title -> local category _id
  const createdCats = [];

  // Get unique categories from Digikala products
  const dgkCategories = [...new Set(products.map((p) => p.category_title))].filter(Boolean);
  console.log(`   📁 ${dgkCategories.length} دسته‌بندی منحصربفرد در دیجیکالا`);

  for (const catName of dgkCategories) {
    const trimmed = catName.trim();

    // Check if exists
    if (catByName[trimmed]) {
      catMap[trimmed] = catByName[trimmed]._id;
      continue;
    }

    // Check for similar
    const similar = Object.keys(catByName).find((k) => k.includes(trimmed) || trimmed.includes(k));
    if (similar) {
      catMap[trimmed] = catByName[similar]._id;
      console.log(`   🔗 "${trimmed}" → "${similar}" (مپ شد)`);
      continue;
    }

    // Create new category
    const slug = generateSlug(trimmed);
    const path = `dgk-${slug}-${nanoid(4)}`;

    try {
      const newCat = await Category.create({
        name: trimmed,
        slug: slug,
        path: path,
        depth: 0,
        position: 0,
        isActive: true,
      });
      catMap[trimmed] = newCat._id;
      catByName[trimmed] = { _id: newCat._id, name: trimmed };
      createdCats.push(trimmed);
    } catch (err) {
      console.log(`   ❌ خطا در ایجاد "${trimmed}": ${err.message}`);
    }
  }

  console.log(`   ✅ ${createdCats.length} دسته‌بندی جدید ایجاد شد`);
  console.log(`   ✅ مجموع: ${Object.keys(catMap).length} دسته‌بندی مپ شد`);

  // ========== PHASE 3: Import Products ==========
  console.log('\n🛒 فاز ۳: ایجاد محصولات...');

  let created = 0;
  let skipped = 0;
  let errors = 0;
  let dgkCreated = 0;

  const BATCH_SIZE = 10;

  for (let i = 0; i < products.length; i += BATCH_SIZE) {
    const batch = products.slice(i, i + BATCH_SIZE);
    const start = i + 1;
    const end = Math.min(i + BATCH_SIZE, products.length);
    console.log(`   📦 پردازش ${start}-${end}/${products.length}...`);

    for (const dgkProduct of batch) {
      const pid = dgkProduct.product_id;
      const title = dgkProduct.product_title || `Product ${pid}`;
      const variants = dgkProduct.variants || [];

      // Check if any variant's barcode already exists
      let alreadyExists = false;
      let existingProduct = null;
      for (const v of variants) {
        if (v.supplier_code && barcodeToProduct[v.supplier_code]) {
          alreadyExists = true;
          existingProduct = barcodeToProduct[v.supplier_code];
          break;
        }
      }

      if (alreadyExists) {
        skipped++;
        continue;
      }

      // Build local variants
      const localVariants = [];
      const dgkVariantsToSave = [];

      for (const v of variants) {
        const barcode = v.supplier_code;
        const dgkPrice = Math.round(v.price_sale / 10); // Rial to Toman
        const stock = v.stock || 0;

        // Extract color/size from sku_config
        let colorName = '';
        let sizeName = '';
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
          price: { model: 'fixed', amount: dgkPrice || 0 },
          inventory: { trackingUnit: 'unit', quantity: stock },
          barcode: barcode,
          active: true,
          colorKey: colorName,
          colorName: colorName,
        });

        dgkVariantsToSave.push({
          barcode,
          dgkVariantId: v.product_variant_id,
          dgkProductId: pid,
          quantity: stock,
          displayName: v.title || title,
          vendorId: IMPORT_VENDOR_ID,
          price: dgkPrice || 0,
        });
      }

      if (localVariants.length === 0) {
        skipped++;
        continue;
      }

      // Create slug
      let slug = await ensureUniqueSlug(Product, generateSlug(title));

      // Get categories
      const catName = dgkProduct.category_title;
      const catIds = catMap[catName] ? [catMap[catName]] : [];

      // Searchable text
      const searchableText = [title, dgkProduct.category_title].filter(Boolean).join(' | ');

      try {
        const newProduct = await Product.create({
          productTypeId: dgkType._id,
          typeVersion: dgkType.version || 1,
          title: title,
          slug: slug,
          description: '',
          brand: '',
          attributeValues: [],
          variants: localVariants,
          categories: catIds,
          searchableText: searchableText,
          status: 'active',
          showInCart: true,
          seoTitle: title,
          seoDescription: `خرید ${title} با بهترین قیمت و ارسال سریع`,
        });

        // Save dgk variant mappings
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
          dgkCreated++;
        }

        // Update barcode lookup
        for (const v of localVariants) {
          if (v.barcode) barcodeToProduct[v.barcode] = newProduct;
        }

        created++;

        if (created % 50 === 0) {
          console.log(`      ... ${created} محصول ایجاد شد`);
        }
      } catch (err) {
        errors++;
        if (errors <= 5) {
          console.log(`      ❌ [${pid}] "${title.substring(0, 40)}": ${err.message}`);
        }
      }
    }
  }

  // ========== SUMMARY ==========
  console.log('\n' + '='.repeat(60));
  console.log('📊 گزارش نهایی:');
  console.log('   📦 کل محصولات دیجیکالا:', products.length);
  console.log('   ✅ ایجاد شده:', created);
  console.log('   ⏩ از قبل موجود:', skipped);
  console.log('   ❌ خطا:', errors);
  console.log('   📋 dgk واریانت ثبت شده:', dgkCreated);
  console.log('   📁 دسته‌بندی‌های جدید:', createdCats.length);

  // Verify
  const finalCount = await Product.countDocuments({});
  const dgkCount = await DgkVariant.countDocuments({});
  console.log('\n📊 وضعیت نهایی دیتابیس:');
  console.log('   📦 کل محصولات:', finalCount);
  console.log('   📋 dgk واریانت‌ها:', dgkCount);

  await mongoose.disconnect();
  console.log('\n✅ فرآیند با موفقیت به پایان رسید! 🎉');
}

main().catch((err) => {
  console.error('❌ خطای کلی:', err);
  process.exit(1);
});

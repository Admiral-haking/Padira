import { readFile } from 'node:fs/promises';
import path from 'node:path';
import mongoose, { Types } from 'mongoose';
import sharp from 'sharp';

import { createImageRecord } from '../src/services/media/mediaService';
import { getBucket, saveImageVariants } from '../src/lib/gridfs';
import CategoryModel from '../src/models/catalog/Category';
import ProductModel from '../src/models/catalog/Product';
import ProductTypeModel from '../src/models/catalog/ProductType';
import MediaModel from '../src/models/media/Media';
import { connectMongoose } from '../src/lib/mongoose';
import { defaultSitesForNewItem, SITE_KEYS } from '../src/services/settings/siteScope';

const SITE_KEY = SITE_KEYS.ghalbDovom;
const PRODUCT_TYPE_NAME = 'لوازم قنادی پادیرا';

const CATEGORIES = [
  { slug: 'padira-ingredients', name: 'مواد اولیه', position: 0 },
  { slug: 'padira-tools', name: 'ابزار قنادی', position: 1 },
  { slug: 'padira-baking-molds', name: 'قالب و پخت', position: 2 },
  { slug: 'padira-decoration-packaging', name: 'تزئین و بسته‌بندی', position: 3 },
] as const;

const PRODUCTS = [
  {
    slug: 'padira-cocoa-powder',
    sku: 'PADIRA-DEMO-COCOA',
    title: 'پودر کاکائو قنادی',
    detail: 'بستهٔ ۲۵۰ گرمی',
    description: 'پودر کاکائو مناسب تهیهٔ کیک، شیرینی و دسرهای شکلاتی.',
    price: 168000,
    quantity: 18,
    category: 'padira-ingredients',
    image: 'padira-demo-cocoa.svg',
  },
  {
    slug: 'padira-gel-food-color',
    sku: 'PADIRA-DEMO-GEL-COLOR',
    title: 'رنگ خوراکی ژله‌ای',
    detail: 'قوطی ۳۰ گرمی',
    description: 'رنگ خوراکی ژله‌ای برای رنگ‌آمیزی خامه، فوندانت و خمیر شیرینی.',
    price: 83000,
    quantity: 24,
    category: 'padira-ingredients',
    image: 'padira-demo-gel-color.svg',
  },
  {
    slug: 'padira-baking-powder',
    sku: 'PADIRA-DEMO-BAKING-POWDER',
    title: 'بیکینگ‌پودر',
    detail: 'بستهٔ ۱۰۰ گرمی',
    description: 'بیکینگ‌پودر برای پف بهتر کیک و شیرینی‌های خانگی.',
    price: 59000,
    quantity: 30,
    category: 'padira-ingredients',
    image: 'padira-demo-baking-powder.svg',
  },
  {
    slug: 'padira-springform-pan',
    sku: 'PADIRA-DEMO-SPRINGFORM',
    title: 'قالب کمربندی گرد',
    detail: 'قطر ۲۳ سانتی‌متر',
    description: 'قالب کمربندی برای پخت و جدا کردن آسان کیک و چیزکیک.',
    price: 265000,
    quantity: 12,
    category: 'padira-baking-molds',
    image: 'padira-demo-springform.svg',
  },
  {
    slug: 'padira-piping-nozzles',
    sku: 'PADIRA-DEMO-NOZZLES',
    title: 'ست ماسورهٔ استیل',
    detail: '۱۲ عددی',
    description: 'ست ماسوره برای فرم‌دهی خامه و تزئین کیک و شیرینی.',
    price: 198000,
    quantity: 16,
    category: 'padira-tools',
    image: 'padira-demo-nozzles.svg',
  },
  {
    slug: 'padira-silicone-spatula',
    sku: 'PADIRA-DEMO-SPATULA',
    title: 'لیسک سیلیکونی',
    detail: 'یک عدد',
    description: 'لیسک سیلیکونی برای مخلوط کردن مواد و خالی کردن ظرف‌ها.',
    price: 125000,
    quantity: 20,
    category: 'padira-tools',
    image: 'padira-demo-spatula.svg',
  },
] as const;

const createdProductIds: Types.ObjectId[] = [];
const createdCategoryIds: Types.ObjectId[] = [];
const createdMediaIds: Types.ObjectId[] = [];
const uploadedFileIds: Types.ObjectId[] = [];
let createdProductTypeId: Types.ObjectId | null = null;

function assertLocalSeedTarget() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Demo catalog seeding is blocked in production.');
  }
  if (!process.argv.includes('--apply')) {
    throw new Error('No data was written. Re-run with --apply to seed local demo data.');
  }

  const uri = process.env.MONGO_URI?.trim();
  if (!uri || !uri.startsWith('mongodb://')) {
    throw new Error('Set MONGO_URI to a local mongodb://127.0.0.1 database first.');
  }

  const parsed = new URL(uri);
  const database = decodeURIComponent(parsed.pathname.replace(/^\/+/, '').split('/')[0] ?? '');
  if (parsed.hostname !== '127.0.0.1' || database !== 'padira-store') {
    throw new Error('Demo catalog seeding only accepts 127.0.0.1/padira-store.');
  }

  const configuredSite = process.env.SITE_SETTINGS_KEY?.trim() || SITE_KEY;
  if (configuredSite !== SITE_KEY) {
    throw new Error(`Demo catalog seeding is limited to ${SITE_KEY}.`);
  }
}

async function rollbackSeed() {
  if (createdProductIds.length) await ProductModel.deleteMany({ _id: { $in: createdProductIds } });
  if (createdCategoryIds.length)
    await CategoryModel.deleteMany({ _id: { $in: createdCategoryIds } });
  if (createdMediaIds.length) await MediaModel.deleteMany({ _id: { $in: createdMediaIds } });
  for (const id of uploadedFileIds) {
    try {
      await getBucket().delete(id);
    } catch {
      // The upload may have failed before GridFS finished writing this variant.
    }
  }
  if (createdProductTypeId) {
    await ProductTypeModel.deleteOne({ _id: createdProductTypeId });
  }
}

async function main() {
  assertLocalSeedTarget();

  try {
    await connectMongoose();

    const productSlugs = PRODUCTS.map((product) => product.slug);
    const categorySlugs = CATEGORIES.map((category) => category.slug);
    const [existingProductCount, existingCategoryCount] = await Promise.all([
      ProductModel.countDocuments({}),
      CategoryModel.countDocuments({}),
    ]);

    if (existingProductCount || existingCategoryCount) {
      const [existingDemoProducts, existingDemoCategories] = await Promise.all([
        ProductModel.countDocuments({ slug: { $in: productSlugs }, 'attrs.padiraDemo': true }),
        CategoryModel.countDocuments({ slug: { $in: categorySlugs } }),
      ]);
      if (
        existingDemoProducts === PRODUCTS.length &&
        existingDemoCategories === CATEGORIES.length
      ) {
        console.log('Padira demo catalog is already present; no records were changed.');
        return;
      }
      throw new Error(
        'The local catalog is not empty. No records were changed; review it before seeding.',
      );
    }

    let type = await ProductTypeModel.findOne({ name: PRODUCT_TYPE_NAME }).exec();
    if (!type) {
      type = await ProductTypeModel.create({
        name: PRODUCT_TYPE_NAME,
        version: 1,
        attributes: [],
      });
      createdProductTypeId = type._id;
    }

    const categoryBySlug = new Map<string, Types.ObjectId>();
    for (const category of CATEGORIES) {
      const _id = new Types.ObjectId();
      const created = await CategoryModel.create({
        _id,
        ...category,
        path: category.slug,
        parentId: null,
        ancestors: [],
        depth: 0,
        isActive: true,
        sites: defaultSitesForNewItem(SITE_KEY),
        productTypeId: type._id,
      });
      createdCategoryIds.push(created._id);
      categoryBySlug.set(category.slug, created._id);
    }

    const imageBySlug = new Map<string, Types.ObjectId>();
    for (const product of PRODUCTS) {
      const imagePath = path.join(process.cwd(), 'public', 'posters', product.image);
      const svg = await readFile(imagePath);
      const png = await sharp(svg, { density: 144 }).png().toBuffer();
      const variants = await saveImageVariants(
        png,
        product.image.replace(/\.svg$/i, '.png'),
        'image/png',
        'gallery',
      );
      uploadedFileIds.push(variants.originalId, variants.mobileId, variants.thumbId);
      const media = await createImageRecord({
        filename: product.image.replace(/\.svg$/i, '.png'),
        contentType: 'image/png',
        variants,
        scope: 'gallery',
      });
      createdMediaIds.push(media._id);
      imageBySlug.set(product.slug, media._id);
    }

    const sites = defaultSitesForNewItem(SITE_KEY);
    for (const product of PRODUCTS) {
      const categoryId = categoryBySlug.get(product.category);
      const mediaId = imageBySlug.get(product.slug);
      if (!categoryId || !mediaId) throw new Error(`Missing seed relation for ${product.slug}.`);

      const created = await ProductModel.create({
        productTypeId: type._id,
        typeVersion: type.version,
        title: product.title,
        slug: product.slug,
        description: product.description,
        brand: 'پادیرا',
        attributeValues: [],
        attrs: { padiraDemo: true, package: product.detail },
        variants: [
          {
            sku: product.sku,
            attributeValues: [],
            price: { model: 'fixed', amount: product.price, unitOfMeasure: 'unit' },
            sitePrices: [{ site: SITE_KEY, amount: product.price }],
            inventory: {
              trackingUnit: 'unit',
              baseQuantity: product.quantity,
              quantity: product.quantity,
              lowStockThreshold: 3,
              reservations: { site: 0 },
            },
            minimumOrderQuantity: 1,
            mediaIds: [mediaId],
            active: true,
          },
        ],
        categories: [categoryId],
        sites,
        searchableText: `${product.title} ${product.detail} ${product.description}`,
        status: 'active',
        showInCart: true,
      });
      createdProductIds.push(created._id);
    }

    console.log(
      `Seeded ${PRODUCTS.length} orderable Padira sample products in ${SITE_KEY} and ${CATEGORIES.length} categories.`,
    );
  } catch (error) {
    await rollbackSeed();
    throw error;
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Padira demo catalog seed failed.');
  process.exitCode = 1;
});

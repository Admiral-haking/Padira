import fs from 'node:fs/promises';
import path from 'node:path';
import mongoose, { Types } from 'mongoose';
import { connectMongoose } from '@/lib/mongoose';
import { getBucket } from '@/lib/gridfs';

const root = path.resolve(process.cwd(), 'public/generated-store-assets');
const apply = process.argv.includes('--apply');
const assets = {
  hero: ['store-hero.png', 'home-hero', '/store'],
  sale: ['sale-banner.png', 'home-banner', '/store?offer=sale'],
  delivery: ['delivery-banner.png', 'home-banner', '/shipping'],
  loyalty: ['loyalty-banner.png', 'home-banner', '/loyalty'],
  ai: ['ai-banner.png', 'home-banner', '/ai-shopping'],
  gift: ['gift-banner.png', 'home-banner', '/gifts'],
  unavailable: ['unavailable-product.png', null, null],
  emptyCart: ['empty-cart.png', null, null],
  orderSuccess: ['order-success.png', null, null],
  categories: ['category-collage.png', null, null],
  colors: ['color-swatches.png', null, null],
  sync: ['marketplace-sync.png', null, null],
} as const;

type AssetKey = keyof typeof assets;
type MediaRef = { _id: Types.ObjectId };

async function uploadAsset(filename: string): Promise<MediaRef> {
  const filePath = path.join(root, filename);
  const mediaCollection = mongoose.connection.collection('media');
  const existing = await mediaCollection.findOne(
    { filename, scope: 'gallery' },
    { projection: { _id: 1 } },
  );
  if (existing) return existing as MediaRef;
  const data = await fs.readFile(filePath);
  const bucket = getBucket();
  const fileId = new Types.ObjectId();
  await new Promise<void>((resolve, reject) => {
    const stream = bucket.openUploadStreamWithId(fileId, filename, {
      contentType: 'image/png',
      metadata: { source: 'generated-store-assets' },
    });
    stream.once('finish', () => resolve());
    stream.once('error', reject);
    stream.end(data);
  });
  const groupId = new Types.ObjectId();
  const media = {
    _id: new Types.ObjectId(),
    groupId,
    kind: 'image',
    scope: 'gallery',
    originalId: fileId,
    filename,
    contentType: 'image/png',
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  await mediaCollection.insertOne(media);
  return { _id: media._id };
}

async function main() {
  if (!apply) {
    console.log(
      'Dry run only. Re-run with --apply and MONGO_URI to write Media, Slide, and Category records.',
    );
    return;
  }
  await connectMongoose();
  const media = new Map<AssetKey, MediaRef>();
  for (const [key, [filename]] of Object.entries(assets) as [
    AssetKey,
    readonly [string, string | null, string | null],
  ][]) {
    media.set(key, await uploadAsset(filename));
  }

  const siteKeys = ['ghalb-dovom', 'saraye-hamid'];
  const slideKeys = Object.entries(assets).filter(
    ([, [, placement, href]]) => placement && href,
  ) as [AssetKey, readonly [string, string, string]][];
  const slides = mongoose.connection.collection('slides');
  for (const siteKey of siteKeys) {
    for (const [key, [, placement, href]] of slideKeys) {
      const mediaId = media.get(key)!._id;
      await slides.updateOne(
        { siteKey, placement, href },
        {
          $set: {
            mediaId,
            mediaDesktopId: mediaId,
            mediaMobileId: mediaId,
            active: true,
            device: 'both',
            position: 0,
          },
          $setOnInsert: { siteKey, placement, href },
        },
        { upsert: true },
      );
    }
  }
  const categoryMedia = media.get('categories')!._id;
  const categoryResult = await mongoose.connection
    .collection('categories')
    .updateMany(
      { $or: [{ mediaId: { $exists: false } }, { mediaId: null }] },
      { $set: { mediaId: categoryMedia } },
    );
  console.log(
    JSON.stringify({
      uploadedMedia: media.size,
      slides: slideKeys.length * siteKeys.length,
      categoriesUpdated: categoryResult.modifiedCount,
    }),
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

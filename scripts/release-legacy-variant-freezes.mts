import mongoose from 'mongoose';

import { connectMongoose } from '../src/lib/mongoose';
import ProductModel from '../src/models/catalog/Product';

const apply = process.argv.includes('--apply');
const releaseId =
  process.argv
    .find((arg) => arg.startsWith('--release-id='))
    ?.split('=')
    .slice(1)
    .join('=') ?? `variant-freeze-release-${new Date().toISOString().replace(/[-:.TZ]/g, '')}`;
const BACKUP_COLLECTION = 'variant_freeze_release_backups';

type LockedVariant = {
  _id?: unknown;
  inventory?: {
    frozen?: boolean;
    frozenAt?: Date;
    frozenReason?: string;
  };
};

async function countLockedVariants(): Promise<number> {
  const rows = await ProductModel.aggregate<{ count: number }>([
    { $unwind: '$variants' },
    { $match: { 'variants.inventory.frozen': true } },
    { $count: 'count' },
  ]).exec();
  return Number(rows[0]?.count ?? 0);
}

async function run() {
  await connectMongoose();

  const products = await ProductModel.find(
    { 'variants.inventory.frozen': true },
    { _id: 1, variants: 1 },
  )
    .lean()
    .exec();
  const candidates = products.flatMap((product) =>
    ((product.variants ?? []) as LockedVariant[])
      .filter((variant) => variant.inventory?.frozen === true)
      .map((variant) => ({
        releaseId,
        productId: product._id,
        variantId: variant._id,
        frozenAt: variant.inventory?.frozenAt,
        frozenReason: variant.inventory?.frozenReason,
        capturedAt: new Date(),
      })),
  );

  console.info(
    JSON.stringify(
      {
        dryRun: !apply,
        releaseId,
        products: products.length,
        variants: candidates.length,
      },
      null,
      2,
    ),
  );

  if (!apply || candidates.length === 0) return;

  // Keep a narrowly scoped audit snapshot before changing anything. It contains
  // only the old lock metadata and identifiers, never customer or credential data.
  await mongoose.connection
    .collection(BACKUP_COLLECTION)
    .insertMany(candidates, { ordered: false });

  const result = await ProductModel.updateMany(
    { 'variants.inventory.frozen': true },
    {
      $set: { 'variants.$[variant].inventory.frozen': false },
      $unset: {
        'variants.$[variant].inventory.frozenAt': '',
        'variants.$[variant].inventory.frozenReason': '',
      },
      $inc: { 'variants.$[variant].inventory.inventoryVersion': 1 },
    },
    { arrayFilters: [{ 'variant.inventory.frozen': true }] },
  ).exec();

  const remaining = await countLockedVariants();
  console.info(
    JSON.stringify(
      {
        dryRun: false,
        releaseId,
        matchedProducts: result.matchedCount,
        modifiedProducts: result.modifiedCount,
        releasedVariants: candidates.length,
        remainingLockedVariants: remaining,
      },
      null,
      2,
    ),
  );

  if (remaining > 0) throw new Error(`legacy_variant_freezes_remaining:${remaining}`);
}

run()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : 'legacy_variant_freeze_release_failed');
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());

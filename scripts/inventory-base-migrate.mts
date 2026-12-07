import mongoose from 'mongoose';

import { connectMongoose } from '../src/lib/mongoose';
import ProductModel from '../src/models/catalog/Product';
import { getInventoryBaseQuantity } from '../src/lib/inventory-state';

const apply = process.argv.includes('--apply');
const rollback = process.argv.includes('--rollback');
const migrationId = process.argv.find((arg) => arg.startsWith('--migration-id='))?.split('=')[1];
const BACKUP_COLLECTION = 'inventory_base_quantity_migration_backups';

type LegacyVariant = {
  _id: mongoose.Types.ObjectId;
  inventory?: { baseQuantity?: number; quantity?: number; reservations?: Record<string, number> };
};

async function run() {
  await connectMongoose();
  const backups = mongoose.connection.collection(BACKUP_COLLECTION);

  if (rollback) {
    if (!migrationId) throw new Error('--migration-id is required for rollback');
    const rows = await backups.find({ migrationId }).toArray();
    for (const row of rows) {
      const result = await ProductModel.updateOne(
        {
          _id: row.productId,
          'variants._id': row.variantId,
          'variants.inventory.baseQuantity': row.afterBaseQuantity,
        },
        { $unset: { 'variants.$.inventory.baseQuantity': 1 } },
      );
      if (result.modifiedCount !== 1)
        throw new Error(`rollback_conflict:${row.productId}:${row.variantId}`);
    }
    await backups.deleteMany({ migrationId });
    console.info(
      JSON.stringify(
        { dryRun: false, rollback: true, migrationId, restored: rows.length },
        null,
        2,
      ),
    );
    return;
  }

  const id = migrationId ?? `inventory-base-${new Date().toISOString().replace(/[-:.TZ]/g, '')}`;
  const products = await ProductModel.find(
    { 'variants.inventory.baseQuantity': { $exists: false } },
    { variants: 1 },
  ).lean();
  const candidates = products.flatMap((product) =>
    ((product.variants ?? []) as LegacyVariant[])
      .filter((variant) => variant.inventory?.baseQuantity === undefined)
      .map((variant) => ({
        migrationId: id,
        productId: product._id,
        variantId: variant._id,
        beforeBaseQuantity: undefined,
        afterBaseQuantity: getInventoryBaseQuantity(variant.inventory),
        createdAt: new Date(),
      })),
  );
  console.info(
    JSON.stringify({ dryRun: !apply, migrationId: id, candidates: candidates.length }, null, 2),
  );
  if (!apply || !candidates.length) return;
  await backups.insertMany(candidates, { ordered: false });
  for (const row of candidates) {
    await ProductModel.updateOne(
      {
        _id: row.productId,
        'variants._id': row.variantId,
        'variants.inventory.baseQuantity': { $exists: false },
      },
      { $set: { 'variants.$.inventory.baseQuantity': row.afterBaseQuantity } },
    );
  }
  console.info(
    JSON.stringify({ dryRun: false, migrationId: id, applied: candidates.length }, null, 2),
  );
}

run().finally(() => mongoose.disconnect());

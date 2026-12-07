import mongoose from 'mongoose';

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/ecommerce';

async function main() {
  await mongoose.connect(MONGO_URI);
  const db = mongoose.connection.db;
  const col = db.collection('products');

  const total = await col.countDocuments({});
  const statuses = await col.distinct('status');

  console.log('=== TOROB PRODUCT CHECK ===');
  console.log('Total:', total);
  console.log('Distinct statuses:', statuses);

  for (const s of statuses) {
    const c = await col.countDocuments({ status: s });
    console.log(`  ${s}: ${c}`);
  }

  // Sample 5 products to see their status
  const samples = await col.find({}).limit(5).project({ title: 1, status: 1, slug: 1 }).toArray();
  console.log('\nSamples:');
  samples.forEach((s) => console.log(`  ${s.title} -> status: ${s.status}, slug: ${s.slug}`));

  // Check if any products are missing the status field
  const missingStatus = await col.countDocuments({ status: { $exists: false } });
  console.log('\nMissing status field:', missingStatus);

  // Products that match the current query
  const activeMatch = await col.countDocuments({ status: 'active' });
  console.log('Matching current query (status=active):', activeMatch);

  // Products ACTIVE + have variants with stock > 0
  const readyForTorob = await col.countDocuments({
    status: 'active',
    variants: {
      $elemMatch: { active: true, 'inventory.quantity': { $gt: 0 }, 'price.amount': { $gt: 0 } },
    },
  });
  console.log('Ready for Torob (active + stock > 0 + price > 0):', readyForTorob);

  await mongoose.disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

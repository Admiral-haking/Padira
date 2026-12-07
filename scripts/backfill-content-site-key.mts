import mongoose from 'mongoose';

const mongoUri = (process.env.MONGODB_URI || process.env.MONGO_URI)?.trim();
if (!mongoUri) throw new Error('MONGO_URI or MONGODB_URI is required');

const owner = 'ghalb-dovom';
const dryRun = process.env.DRY_RUN === '1';
const resetSaraye = process.env.RESET_SARAYE_CONTENT === '1';

await mongoose.connect(mongoUri);
const db = mongoose.connection.db;
if (!db) throw new Error('MongoDB connection is unavailable');

const contentCollections = ['pages', 'blog_posts', 'blog_categories', 'slides'];
const legacyOwner = {
  $or: [
    { siteKey: { $exists: false } },
    { siteKey: null },
    { siteKey: '' },
    { siteKey: 'default' },
  ],
};

for (const name of contentCollections) {
  const collection = db.collection(name);
  if (dryRun) {
    const [legacy, ghalb, saraye] = await Promise.all([
      collection.countDocuments(legacyOwner),
      collection.countDocuments({ siteKey: 'ghalb-dovom' }),
      collection.countDocuments({ siteKey: 'saraye-hamid' }),
    ]);
    console.log(`${name}: legacy=${legacy}, ghalb-dovom=${ghalb}, saraye-hamid=${saraye}`);
    continue;
  }
  const result = await collection.updateMany(legacyOwner, { $set: { siteKey: owner } });
  console.log(`${name}: assigned ${result.modifiedCount} legacy records to ${owner}`);
}

if (!dryRun && resetSaraye) {
  const backup = db.collection('content_site_migration_backup');
  const migratedAt = new Date();
  const identityFields: Record<string, string[]> = {
    pages: ['slug'],
    blog_posts: ['slug'],
    slides: ['href', 'placement', 'device', 'mediaId', 'mediaDesktopId', 'mediaMobileId'],
  };

  for (const name of ['pages', 'blog_posts', 'slides']) {
    const collection = db.collection(name);
    const sarayeDocs = await collection.find({ siteKey: 'saraye-hamid' }).toArray();
    for (const doc of sarayeDocs) {
      await backup.updateOne(
        { sourceCollection: name, sourceId: doc._id },
        { $setOnInsert: { sourceCollection: name, sourceId: doc._id, migratedAt, document: doc } },
        { upsert: true },
      );
      const match = Object.fromEntries(
        identityFields[name].map((field) => [field, doc[field] ?? null]),
      );
      const duplicate = await collection.findOne({ siteKey: owner, ...match });
      if (duplicate) await collection.deleteOne({ _id: doc._id });
      else await collection.updateOne({ _id: doc._id }, { $set: { siteKey: owner } });
    }
    console.log(`${name}: backed up and removed/reassigned ${sarayeDocs.length} current records`);
  }
}

const categories = db.collection('blog_categories');
if (dryRun) {
  await mongoose.disconnect();
  console.log('Dry run completed; no records or indexes changed.');
  process.exit(0);
}
for (const indexName of ['path_1', 'parentId_1_slug_1']) {
  try {
    await categories.dropIndex(indexName);
    console.log(`blog_categories: dropped legacy index ${indexName}`);
  } catch (error) {
    const codeName = (error as { codeName?: string }).codeName;
    if (codeName !== 'IndexNotFound' && codeName !== 'NamespaceNotFound') throw error;
  }
}
await categories.createIndex({ siteKey: 1, path: 1 }, { unique: true });
await categories.createIndex({ siteKey: 1, parentId: 1, slug: 1 }, { unique: true });

await mongoose.disconnect();
console.log('Content ownership backfill completed.');

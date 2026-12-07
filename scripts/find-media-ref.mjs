/**
 * find-media-ref.mjs
 *
 * Locate where a media id is referenced across the database — used to track down
 * the "valid image for /api/media/<id> ... received null" log lines when the id
 * is NOT in any product variant (slides, blog, pages, site config/logo, etc.).
 *
 * Usage:
 *   MONGO_URI="..." node scripts/find-media-ref.mjs <id> [<id> ...]
 *
 * Reports, for each id: whether it exists as a media doc / GridFS file, and
 * every collection + document that references it. Read-only — never writes.
 */

import mongoose from 'mongoose';

const URI = process.env.MONGO_URI || process.env.MONGODB_URI;
const IDS = process.argv.slice(2).filter(Boolean);

if (!URI) {
  console.error('MONGO_URI is not set. Source your .env first.');
  process.exit(1);
}
if (!IDS.length) {
  console.error(
    'Pass at least one media id. e.g. node scripts/find-media-ref.mjs 699736fd6100402c71e213ce',
  );
  process.exit(1);
}

const { ObjectId } = mongoose.Types;
const SKIP_COLLECTIONS = new Set(['fs.chunks']); // huge binary chunks
const SCAN_LIMIT = 50000; // scan only reasonably-sized collections

async function main() {
  await mongoose.connect(URI, { serverSelectionTimeoutMS: 15000 });
  const db = mongoose.connection.db;

  const media = db.collection('media');
  const files = db.collection('fs.files');
  const collections = (await db.listCollections().toArray()).map((c) => c.name).sort();

  for (const idStr of IDS) {
    console.log(`\n================ ${idStr} ================`);
    const id = ObjectId.isValid(idStr) ? new ObjectId(idStr) : null;
    if (!id) {
      console.log('  ⚠️  not a valid ObjectId');
      continue;
    }

    // Existence as media doc / file.
    const mediaDoc = await media.findOne({ _id: id });
    const fileDoc = await files.findOne({ _id: id });
    const mediaByChild = await media.findOne({
      $or: [{ originalId: id }, { thumbId: id }, { mobileId: id }],
    });
    console.log(`  media doc (_id): ${mediaDoc ? 'EXISTS' : '—'}`);
    if (mediaDoc) {
      const child = mediaDoc.thumbId ?? mediaDoc.originalId ?? mediaDoc.mobileId;
      const childExists = child
        ? await files.findOne({ _id: child }, { projection: { _id: 1 } })
        : null;
      console.log(`    serves file ${child ?? '—'}: ${childExists ? 'EXISTS' : 'MISSING ⚠️'}`);
    }
    console.log(`  GridFS file (_id): ${fileDoc ? 'EXISTS' : '—'}`);
    console.log(
      `  media doc pointing at it (original/thumb/mobile): ${mediaByChild ? `yes (media _id=${mediaByChild._id})` : '—'}`,
    );

    // Where is it referenced?
    console.log('  referenced in:');
    let found = false;
    for (const name of collections) {
      if (SKIP_COLLECTIONS.has(name)) continue;
      const coll = db.collection(name);
      const count = await coll.estimatedDocumentCount();
      if (count > SCAN_LIMIT) {
        console.log(`    (skipped ${name} — ${count.toLocaleString()} docs, too large to scan)`);
        continue;
      }
      const cursor = coll.find({});
      for await (const doc of cursor) {
        if (JSON.stringify(doc).includes(idStr)) {
          found = true;
          console.log(
            `    • ${name}  _id=${doc._id}${doc.title ? `  «${doc.title}»` : doc.name ? `  «${doc.name}»` : ''}`,
          );
        }
      }
    }
    if (!found) console.log('    (no references found in scanned collections)');
  }

  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error('find-media-ref failed:', err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});

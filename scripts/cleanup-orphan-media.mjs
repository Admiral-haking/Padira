/**
 * cleanup-orphan-media.mjs
 *
 * Finds product variant `mediaIds` that point to Media documents (or underlying
 * GridFS files) that no longer exist. These orphans cause the recurring
 * "The requested resource isn't a valid image for /api/media/<id> ... received null"
 * errors and broken product images.
 *
 * Usage:
 *   node scripts/cleanup-orphan-media.mjs          # dry run — report only
 *   node scripts/cleanup-orphan-media.mjs --apply  # remove orphan ids from variants
 *
 * Reads MONGO_URI from the environment (source .env.production first).
 */

import mongoose from 'mongoose';

const APPLY = process.argv.includes('--apply');
const URI = process.env.MONGO_URI;

if (!URI) {
  console.error('MONGO_URI is not set. Source your .env file first.');
  process.exit(1);
}

function toId(value) {
  try {
    return value instanceof mongoose.Types.ObjectId
      ? value
      : new mongoose.Types.ObjectId(String(value));
  } catch {
    return null;
  }
}

async function main() {
  await mongoose.connect(URI, { serverSelectionTimeoutMS: 10000 });
  const db = mongoose.connection.db;
  const products = db.collection('products');
  const media = db.collection('media');
  const files = db.collection('fs.files');

  // 1. Collect every mediaId referenced by any product variant.
  const referenced = new Map(); // idString -> ObjectId
  const cursor = products.find({}, { projection: { 'variants.mediaIds': 1 } });
  let productCount = 0;
  for await (const p of cursor) {
    productCount += 1;
    for (const v of p.variants ?? []) {
      for (const mid of v.mediaIds ?? []) {
        const id = toId(mid);
        if (id) referenced.set(id.toString(), id);
      }
    }
  }
  console.log(
    `Scanned ${productCount} products, ${referenced.size} distinct referenced media ids.`,
  );

  if (referenced.size === 0) {
    await mongoose.disconnect();
    return;
  }

  const ids = [...referenced.values()];

  // 2. Which referenced ids have a Media doc?
  const mediaDocs = await media
    .find({ _id: { $in: ids } })
    .project({ originalId: 1, thumbId: 1, mobileId: 1 })
    .toArray();
  const mediaById = new Map(mediaDocs.map((d) => [d._id.toString(), d]));

  // 3. Which GridFS file ids exist? (resolve each Media to the file it serves)
  const fileIdsToCheck = new Set();
  for (const d of mediaDocs) {
    const resolved = d.thumbId ?? d.originalId ?? d.mobileId;
    if (resolved) fileIdsToCheck.add(resolved.toString());
  }
  // Media docs may be absent — the id itself might be a direct GridFS file id.
  for (const id of ids) if (!mediaById.has(id.toString())) fileIdsToCheck.add(id.toString());

  const existingFiles = new Set();
  const fileIdArr = [...fileIdsToCheck].map((s) => toId(s)).filter(Boolean);
  for (let i = 0; i < fileIdArr.length; i += 500) {
    const chunk = fileIdArr.slice(i, i + 500);
    const found = await files
      .find({ _id: { $in: chunk } })
      .project({ _id: 1 })
      .toArray();
    found.forEach((f) => existingFiles.add(f._id.toString()));
  }

  // 4. An id is an orphan if: no Media doc AND no direct GridFS file, OR
  //    a Media doc exists but its resolved file is missing.
  const orphans = [];
  for (const id of ids) {
    const key = id.toString();
    const doc = mediaById.get(key);
    if (!doc) {
      if (!existingFiles.has(key)) orphans.push(key);
      continue;
    }
    const resolved = (doc.thumbId ?? doc.originalId ?? doc.mobileId)?.toString();
    if (!resolved || !existingFiles.has(resolved)) orphans.push(key);
  }

  console.log(`Found ${orphans.length} orphan media ids.`);
  if (orphans.length)
    console.log(
      orphans.slice(0, 50).join('\n') +
        (orphans.length > 50 ? `\n… +${orphans.length - 50} more` : ''),
    );

  if (!orphans.length) {
    await mongoose.disconnect();
    return;
  }

  if (!APPLY) {
    console.log(
      '\nDry run — no changes made. Re-run with --apply to pull these ids from variants.mediaIds.',
    );
    await mongoose.disconnect();
    return;
  }

  const orphanIds = orphans.map((s) => toId(s)).filter(Boolean);
  const res = await products.updateMany(
    { 'variants.mediaIds': { $in: orphanIds } },
    { $pull: { 'variants.$[].mediaIds': { $in: orphanIds } } },
  );
  console.log(`Applied: matched ${res.matchedCount}, modified ${res.modifiedCount} products.`);

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error('cleanup-orphan-media failed:', err);
  process.exit(1);
});

/**
 * One-off: store Google Search Console service-account credential in SiteConfig.
 * Run: MONGO_URI=... node scripts/set-gsc-credential.mjs /path/to/gsc-key.json
 *
 * Writes values.gscServiceAccount (JSON string) and values.gscSiteUrl so the SEO
 * engine can authenticate. Safe to re-run (idempotent upsert on the single config).
 */
import mongoose from 'mongoose';
import { readFileSync } from 'fs';

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/ecommerce';
const keyPath = process.argv[2];
const siteUrl = process.argv[3] || 'http://62.3.41.87/';

if (!keyPath) {
  console.error('Usage: node scripts/set-gsc-credential.mjs <key.json> [siteUrl]');
  process.exit(1);
}

const raw = readFileSync(keyPath, 'utf8');
const parsed = JSON.parse(raw); // validate it's real JSON
if (!parsed.client_email || !parsed.private_key) {
  console.error('Key file missing client_email/private_key');
  process.exit(1);
}

async function main() {
  await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 10000 });
  const col = mongoose.connection.db.collection('site_config');

  const res = await col.updateOne(
    {},
    {
      $set: {
        'values.gscServiceAccount': JSON.stringify(parsed),
        'values.gscSiteUrl': siteUrl,
        updatedAt: new Date(),
      },
    },
    { upsert: true },
  );
  console.log(
    `GSC credential stored for ${parsed.client_email} (site ${siteUrl}). matched=${res.matchedCount} upserted=${res.upsertedCount}`,
  );
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

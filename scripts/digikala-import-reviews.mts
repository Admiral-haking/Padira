/** Import and auto-publish every historical/current review for linked Digikala products. */
import { readFileSync } from 'node:fs';
import mongoose from 'mongoose';
import { importAllDigikalaReviews } from '@/services/reviews/digikalaReviewImport';

for (const file of [process.env.DGK_REVIEWS_ENV_FILE || '.env.production', '.env']) {
  try {
    for (const line of readFileSync(file, 'utf8').split('\n')) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (!match || process.env[match[1]]) continue;
      let value = match[2].trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      )
        value = value.slice(1, -1);
      process.env[match[1]] = value;
    }
  } catch {
    /* production env is already present */
  }
}

async function main() {
  const result = await importAllDigikalaReviews();
  console.log(JSON.stringify(result));
  if (!result.ok) process.exitCode = 1;
  await mongoose.disconnect();
}

main().catch((error) => {
  console.error('digikala_review_import_failed', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

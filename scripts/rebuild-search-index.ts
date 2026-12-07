/**
 * One-off: (re)build the site search index from current catalog/content.
 * Run: npm run search:rebuild
 * (bundles with esbuild then runs on node; env is read from .env.production,
 *  override with SEARCH_ENV_FILE=.env.development)
 */
import { readFileSync } from 'node:fs';
import { connectMongoose } from '@/lib/mongoose';
import { rebuildSearchIndex } from '@/services/search/searchIndex';

const ENV_FILE = process.env.SEARCH_ENV_FILE || '.env.production';
for (const line of readFileSync(ENV_FILE, 'utf8').split('\n')) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (!m) continue;
  let v = m[2].trim();
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))
    v = v.slice(1, -1);
  if (!process.env[m[1]]) process.env[m[1]] = v;
}

async function main() {
  await connectMongoose();
  const counts = await rebuildSearchIndex();
  console.log('search index rebuilt', counts);
  process.exit(0);
}

main().catch((err) => {
  console.error('search index rebuild failed', err);
  process.exit(1);
});

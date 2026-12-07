/**
 * Delete cached AI responses that were stored while truncated.
 *
 * The proxy used to cache whatever the provider returned, including completions
 * the provider had cut off at the output-token limit (`finish_reason: "length"`).
 * Those entries are fragments — the JSON flows cannot parse them — and they carry
 * TTLs of up to 90 days, so the failure survives the code fix and keeps being
 * served as a cache hit. This removes them so the next call regenerates.
 *
 *   npm run ai:purge-truncated          # delete them
 *   DRY=1 npm run ai:purge-truncated    # count only, delete nothing
 */
import { readFileSync } from 'node:fs';
import { connectMongoose } from '@/lib/mongoose';
import { AiResponseCacheModel } from '@/business/model-access/ai/AiResponseCache';

// Same env bootstrap as the other maintenance scripts: they run under plain node,
// which never loads .env.production the way `next` does.
const ENV_FILE = process.env.HOLOO_ENV_FILE || '.env.production';
try {
  for (const line of readFileSync(ENV_FILE, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let v = m[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))
      v = v.slice(1, -1);
    if (!process.env[m[1]]) process.env[m[1]] = v;
  }
} catch {
  /* env file optional if vars already set */
}

async function main() {
  // Read from the environment as well as argv: `npm run x -- --dry` appends the
  // flag to the end of the whole script line, which is not necessarily node.
  const dryRun = process.env.DRY === '1' || process.argv.includes('--dry');
  await connectMongoose();

  const selector = { 'response.choices.0.finish_reason': 'length' };
  const affected = await AiResponseCacheModel.find(selector)
    .select({ key: 1, task: 1, model: 1, hits: 1, expiresAt: 1 })
    .lean()
    .exec();

  const total = await AiResponseCacheModel.countDocuments({});
  if (!affected.length) {
    console.log(`No truncated entries found (${total} cached responses total).`);
    return;
  }

  const byTask = new Map<string, { entries: number; hitsServed: number }>();
  for (const entry of affected) {
    const task = String((entry as { task?: string }).task ?? 'unknown');
    const current = byTask.get(task) ?? { entries: 0, hitsServed: 0 };
    current.entries += 1;
    current.hitsServed += Number((entry as { hits?: number }).hits ?? 0);
    byTask.set(task, current);
  }

  console.log(`Truncated cache entries: ${affected.length} of ${total}`);
  for (const [task, stat] of [...byTask.entries()].sort((a, b) => b[1].entries - a[1].entries)) {
    console.log(`  ${task}: ${stat.entries} entries, served ${stat.hitsServed} times`);
  }

  if (dryRun) {
    console.log('\nDRY=1 given; nothing deleted.');
    return;
  }

  const { deletedCount } = await AiResponseCacheModel.deleteMany(selector).exec();
  console.log(`\nDeleted ${deletedCount} truncated entries. They will regenerate on next use.`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

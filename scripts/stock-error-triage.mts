/**
 * Read-only: what is actually failing on the outbound stock path right now?
 *
 * Groups the recent inventory/sync error log by source + message so the real
 * reason behind "می‌زنه موفق ولی ست نمی‌شه" and the 400s is visible, then dumps
 * full samples (including the marketplace response body we store in metadata).
 */
import { readFileSync } from 'node:fs';
import { inspect } from 'node:util';
import { connectMongoose } from '@/lib/mongoose';
import { ErrorLogModel } from '@/models/observability/ErrorLog';

inspect.defaultOptions.depth = null;
inspect.defaultOptions.maxStringLength = 900;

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
  /* env optional */
}

const HOURS = Number(process.env.HOURS || 12);

async function main() {
  await connectMongoose();
  const since = new Date(Date.now() - HOURS * 60 * 60 * 1000);

  console.log(`\n=== error sources since ${since.toISOString()} ===`);
  console.log(
    await ErrorLogModel.aggregate([
      { $match: { createdAt: { $gte: since } } },
      { $group: { _id: { source: '$source', level: '$level' }, n: { $sum: 1 } } },
      { $sort: { n: -1 } },
      { $limit: 30 },
    ]),
  );

  console.log(`\n=== stock / marketplace errors, grouped by message ===`);
  console.log(
    await ErrorLogModel.aggregate([
      {
        $match: {
          createdAt: { $gte: since },
          source: { $regex: 'stock|digikala|basalaam|snapp|sync', $options: 'i' },
        },
      },
      {
        $group: {
          _id: {
            source: '$source',
            message: { $substrCP: [{ $ifNull: ['$message', ''] }, 0, 160] },
          },
          n: { $sum: 1 },
          last: { $max: '$createdAt' },
        },
      },
      { $sort: { n: -1 } },
      { $limit: 25 },
    ]),
  );

  console.log(`\n=== full samples: digikala stock-update failures ===`);
  const dgk = await ErrorLogModel.find({
    createdAt: { $gte: since },
    source: { $regex: 'digikala.stock-update', $options: 'i' },
  })
    .sort({ createdAt: -1 })
    .limit(6)
    .lean();
  dgk.forEach((row) => console.log({ at: row.createdAt, msg: row.message, meta: row.metadata }));

  console.log(`\n=== full samples: basalaam / snapp failures ===`);
  const other = await ErrorLogModel.find({
    createdAt: { $gte: since },
    source: { $regex: 'basalaam|snapp', $options: 'i' },
  })
    .sort({ createdAt: -1 })
    .limit(6)
    .lean();
  other.forEach((row) => console.log({ at: row.createdAt, msg: row.message, meta: row.metadata }));

  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

import { createWriteStream, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

import { connectMongoose } from '@/lib/mongoose';
import { AuditLogModel } from '@/models/observability/AuditLog';

const args = new Set(process.argv.slice(2));
const deleteAfterExport = args.has('--delete');
const daysArg = process.argv.find((arg) => arg.startsWith('--days='));
const outArg = process.argv.find((arg) => arg.startsWith('--out='));
const days = Math.max(1, Number(daysArg?.split('=')[1] ?? 180) || 180);
const outputPath = resolve(outArg?.split('=')[1] ?? `audit-logs-archive-${Date.now()}.jsonl`);

async function main() {
  await connectMongoose();
  const before = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  mkdirSync(dirname(outputPath), { recursive: true });

  const stream = createWriteStream(outputPath, { encoding: 'utf8' });
  const cursor = AuditLogModel.find({ createdAt: { $lt: before } })
    .sort({ createdAt: 1 })
    .lean()
    .cursor();

  let count = 0;
  for await (const item of cursor) {
    stream.write(`${JSON.stringify(item)}\n`);
    count += 1;
  }

  await new Promise<void>((resolveStream, reject) => {
    stream.end((error?: Error | null) => (error ? reject(error) : resolveStream()));
  });

  if (deleteAfterExport && count > 0) {
    await AuditLogModel.deleteMany({ createdAt: { $lt: before } });
  }

  console.log(
    JSON.stringify({
      archived: count,
      before: before.toISOString(),
      outputPath,
      deleted: deleteAfterExport,
    }),
  );
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

/** Read-only inspection of recent sanitized marketplace request/response logs. */
import { readFileSync } from 'node:fs';
import { inspect } from 'node:util';
import { connectMongoose } from '@/lib/mongoose';
import { ErrorLogModel } from '@/models/observability/ErrorLog';

inspect.defaultOptions.depth = null;
inspect.defaultOptions.maxStringLength = 1500;

const envFile = process.env.HOLOO_ENV_FILE || '.env.production';
try {
  for (const line of readFileSync(envFile, 'utf8').split('\n')) {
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
  // Environment may already be provided by PM2.
}

async function main() {
  await connectMongoose();
  const platform = String(process.env.PLATFORM || 'snapp');
  const method = String(process.env.METHOD || 'PATCH').toUpperCase();
  const limit = Math.min(50, Math.max(1, Number(process.env.LIMIT || 10)));
  const barcode = String(process.env.BARCODE || '').trim();
  const rows = await ErrorLogModel.find({
    source: 'marketplace.http.request',
    method,
    'metadata.platform': platform,
    ...(barcode ? { 'metadata.requestBody.products.sku': barcode } : {}),
  })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
  for (const row of rows) {
    console.log({
      at: row.createdAt,
      status: row.statusCode,
      route: row.route,
      request: (row.metadata as any)?.requestBody,
      response: (row.metadata as any)?.responseBody,
    });
  }
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

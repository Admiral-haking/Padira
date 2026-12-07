import { readFile } from 'node:fs/promises';
import path from 'node:path';
import ProductModel from '@/models/catalog/Product';
import { VariantSyncPayloadModel } from '@/models/inventory/VariantSyncPayload';
import { ErrorLogModel } from '@/models/observability/ErrorLog';
import { AuditLogModel } from '@/models/observability/AuditLog';
import DgkVariantModel from '@/models/digikala/variants';
import BslVariantModel from '@/models/basalaam/variants';
import SnapVariantModel from '@/models/snapp/variants';
import MarketplaceStockPushJobModel from '@/models/inventory/MarketplaceStockPushJob';

export async function resolveVariantIdForAssistant(variantId?: string, barcode?: string) {
  if (variantId?.trim()) return variantId.trim();
  if (!barcode?.trim()) return undefined;
  const product = await ProductModel.findOne(
    { 'variants.barcode': barcode.trim() },
    { 'variants.$': 1 },
  ).lean();
  const resolved = product?.variants?.[0]?._id;
  return resolved ? String(resolved) : undefined;
}

function safeValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.slice(0, 50).map(safeValue);
  if (typeof value === 'string')
    return value.length > 12_000 ? `${value.slice(0, 12_000)}\n...[خلاصه شد]` : value;
  if (!value || typeof value !== 'object') return value;
  const result: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (/token|authorization|cookie|secret|password|api[-_]?key/i.test(key)) continue;
    result[key] = safeValue(item);
  }
  return result;
}

export async function buildVariantsAssistantContext(input: {
  variantId?: string;
  barcode?: string;
}) {
  const match = input.variantId
    ? { 'variants._id': input.variantId }
    : input.barcode
      ? { 'variants.barcode': input.barcode }
      : null;
  const product = match
    ? // The assistant needs the addressed variant, not every sibling variant in
      // a large product. Returning the whole array was the main source of long
      // prompts and DeepSeek gateway 504s on multi-size products.
      await ProductModel.findOne(match, { title: 1, name: 1, slug: 1, 'variants.$': 1 }).lean()
    : null;
  const variant = product?.variants?.find((row: any) =>
    input.variantId ? String(row._id) === input.variantId : row.barcode === input.barcode,
  );
  const variantId = variant?._id;
  const marketplaceMatch = variantId
    ? { variantId }
    : input.barcode
      ? { barcode: input.barcode }
      : null;
  const sync = variantId
    ? await VariantSyncPayloadModel.find({ variantId }).sort({ updatedAt: -1 }).limit(30).lean()
    : [];
  const logQuery: Record<string, unknown> = {
    category: { $in: ['sync', 'marketplace', 'inventory'] },
  };
  if (input.barcode || input.variantId) {
    logQuery.$or = [
      ...(input.barcode ? [{ 'metadata.barcode': input.barcode }, { message: input.barcode }] : []),
      ...(input.variantId
        ? [{ 'metadata.variantId': input.variantId }, { entityId: input.variantId }]
        : []),
    ];
  }
  const [errors, audits, digikala, basalam, snapp, stockJob] = await Promise.all([
    ErrorLogModel.find(logQuery).sort({ createdAt: -1 }).limit(30).lean(),
    AuditLogModel.find({ entity: { $in: ['variant', 'marketplace', 'wms-assistant'] } })
      .sort({ createdAt: -1 })
      .limit(30)
      .lean(),
    marketplaceMatch
      ? DgkVariantModel.find(marketplaceMatch).sort({ updatedAt: -1 }).limit(50).lean()
      : [],
    marketplaceMatch
      ? BslVariantModel.find(marketplaceMatch).sort({ updatedAt: -1 }).limit(50).lean()
      : [],
    marketplaceMatch
      ? SnapVariantModel.find(marketplaceMatch).sort({ updatedAt: -1 }).limit(50).lean()
      : [],
    variantId
      ? MarketplaceStockPushJobModel.findOne({ variantId }).lean()
      : input.barcode
        ? MarketplaceStockPushJobModel.findOne({ barcode: input.barcode }).lean()
        : null,
  ]);
  const files = [
    'docs/inventory-risk-operations.md',
    'docs/ECOMMERCE_PARITY_BACKLOG.md',
    'docs/chatgpt-product-assistant/PRODUCT-CONTENT-RULES.md',
    // Keep the marketplace contracts available to the operational assistant.
    // These are bounded excerpts: live rows, requests and read-backs remain
    // the source of truth, while the docs explain each API's field semantics.
    'mostanadat/basalam.txt',
    'mostanadat/snappshop_api_doc.txt',
    'mostanadat/dg1.txt',
    'mostanadat/dg2.txt',
    'mostanadat/dg3.txt',
    'mostanadat/dg4.txt',
    'mostanadat/dg5.txt',
    'mostanadat/dg6.txt',
    'mostanadat/dg7.txt',
    'mostanadat/dg8.txt',
  ];
  const documentation = await Promise.all(
    files.map(async (file) => {
      try {
        return {
          file,
          content: (await readFile(path.join(process.cwd(), file), 'utf8')).slice(
            0,
            file.startsWith('mostanadat/') ? 1_500 : 4_000,
          ),
        };
      } catch {
        return { file, content: 'در محیط اجرا موجود نیست' };
      }
    }),
  );
  return safeValue({
    variantId: variant?._id ? String(variant._id) : undefined,
    product: product && { title: product.title, slug: product.slug, variant },
    sync,
    marketplaces: { digikala, basalam, snapp },
    stockJob,
    errors,
    audits,
    documentation,
  });
}

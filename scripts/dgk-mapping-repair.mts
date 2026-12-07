/**
 * Safe Digikala mapping repair.
 *
 * What it auto-fixes:
 * 1) missing `variantId` rows whose barcode maps to EXACTLY ONE site variant
 * 2) same vendor + same barcode fanout where EXACTLY ONE row is linked and the
 *    rest are unlinked duplicates -> deactivate duplicates and zero their cache
 *
 * Preview by default. Apply with:
 *   APPLY=1 npm run dgk:mapping-repair
 */
import { readFileSync } from 'node:fs';

import { connectMongoose } from '@/lib/mongoose';
import ProductModel from '@/models/catalog/Product';
import DgkVariantModel from '@/models/digikala/variants';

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

const APPLY = process.env.APPLY === '1';
const LIMIT = Math.max(20, Number(process.env.LIMIT || 100));

type SiteVariantRef = {
  productId: string;
  variantId: string;
};

function normalizeText(value: unknown): string {
  return String(value || '')
    .toLocaleLowerCase('fa-IR')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u200b\u200c\u200e\u200f\ufeff]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function variantTextValues(variant: any): string[] {
  const read = (value: any): string[] => {
    if (value == null) return [];
    if (typeof value !== 'object') return [String(value)];
    return ['name', 'rtlName', 'label', 'value', 'key', 'aliases']
      .flatMap((key) => (Array.isArray(value[key]) ? value[key] : [value[key]]))
      .flatMap((item) =>
        item && typeof item === 'object' ? read(item) : item == null ? [] : [String(item)],
      );
  };
  const raw = variant?.attributeValues ?? {};
  const items = Array.isArray(raw)
    ? raw
    : Object.entries(raw).map(([key, value]) => ({ key, value }));
  return items
    .filter((item: any) => item?.key && !/^weight(?:_|)grams$/i.test(String(item.key)))
    .flatMap((item: any) => read(item.value))
    .map(normalizeText)
    .filter((value, index, all) => Boolean(value) && all.indexOf(value) === index);
}

async function main() {
  await connectMongoose();

  const siteProducts = await ProductModel.find(
    { 'variants.0': { $exists: true } },
    {
      title: 1,
      slug: 1,
      'variants._id': 1,
      'variants.barcode': 1,
      'variants.sku': 1,
      'variants.attributeValues': 1,
    },
  ).lean();

  // The live importer resolves by Digikala variant id (site SKU) first and
  // supplier barcode second. Keep the repair tool aligned with that contract.
  const siteByCode = new Map<string, SiteVariantRef[]>();
  for (const product of siteProducts as any[]) {
    for (const variant of product.variants ?? []) {
      const ref = { productId: String(product._id), variantId: String(variant._id) };
      for (const code of [variant?.barcode, variant?.sku]) {
        const normalized = String(code || '').trim();
        if (!normalized) continue;
        const list = siteByCode.get(normalized) ?? [];
        if (!list.some((item) => item.variantId === ref.variantId)) list.push(ref);
        siteByCode.set(normalized, list);
      }
    }
  }

  const rows = await DgkVariantModel.find(
    {},
    {
      vendorId: 1,
      dgkVariantId: 1,
      dgkProductId: 1,
      variantId: 1,
      productId: 1,
      barcode: 1,
      displayName: 1,
      title: 1,
      productTitle: 1,
      name: 1,
      quantity: 1,
      active: 1,
      updatedAt: 1,
    },
  ).lean();

  let relinkCandidates = 0;
  let relinkApplied = 0;
  const relinkSamples: string[] = [];

  const relinkOps: Array<{
    _id: unknown;
    productId: string;
    variantId: string;
    vendorId: string;
    dgkVariantId: number;
    barcode: string;
  }> = [];

  const indexedProducts = (siteProducts as any[]).map((product) => ({
    productId: String(product._id),
    title: normalizeText(product.title),
    variants: product.variants ?? [],
  }));

  for (const row of rows as any[]) {
    if (row.variantId) continue;
    const barcode = String(row.barcode || '').trim();
    const codes = [barcode, String(row.dgkVariantId || '').trim()].filter(Boolean);
    let siteMatches = codes
      .flatMap((code) => siteByCode.get(code) ?? [])
      .filter(
        (item, index, all) =>
          all.findIndex((candidate) => candidate.variantId === item.variantId) === index,
      );
    if (siteMatches.length !== 1) {
      // Historical rows may have lost their supplier code. Recover only when
      // the marketplace title identifies one site product and one variant's
      // deterministic attributes are all present in that title.
      const source = normalizeText(row.displayName || row.title || row.productTitle || row.name);
      const productCandidates = indexedProducts.filter(
        (product) =>
          product.title &&
          source &&
          (source.startsWith(product.title) || product.title.startsWith(source)),
      );
      const variantCandidates = productCandidates.flatMap((product) => {
        if (productCandidates.length !== 1) return [];
        if (product.variants.length === 1) {
          return [
            {
              productId: product.productId,
              variantId: String(product.variants[0]._id),
            },
          ];
        }
        return product.variants
          .filter((variant: any) => {
            const values = variantTextValues(variant);
            return values.length > 0 && values.every((value) => source.includes(value));
          })
          .map((variant: any) => ({
            productId: product.productId,
            variantId: String(variant._id),
          }));
      });
      if (variantCandidates.length === 1) {
        siteMatches = variantCandidates;
      } else {
        continue;
      }
    }
    relinkCandidates += 1;
    relinkOps.push({
      _id: row._id,
      productId: siteMatches[0].productId,
      variantId: siteMatches[0].variantId,
      vendorId: String(row.vendorId || ''),
      dgkVariantId: Number(row.dgkVariantId),
      barcode: barcode || String(row.dgkVariantId),
    });
    if (relinkSamples.length < LIMIT) {
      relinkSamples.push(
        `${row.vendorId} dgkVariant=${row.dgkVariantId} barcode=${barcode} -> variantId=${siteMatches[0].variantId}`,
      );
    }
  }

  if (APPLY && relinkOps.length) {
    const bulk = relinkOps.map((op) => ({
      updateOne: {
        filter: { _id: op._id, variantId: { $in: [null, undefined] } },
        update: {
          $set: {
            productId: op.productId,
            variantId: op.variantId,
          },
        },
      },
    }));
    const result = await DgkVariantModel.bulkWrite(bulk, { ordered: false });
    relinkApplied = Number(result.modifiedCount || 0);
  }

  const byVendorBarcode = new Map<string, any[]>();
  for (const row of rows as any[]) {
    const vendorId = String(row.vendorId || '').trim();
    const barcode = String(row.barcode || '').trim();
    if (!vendorId || !barcode) continue;
    const key = `${vendorId}::${barcode}`;
    byVendorBarcode.set(key, [...(byVendorBarcode.get(key) ?? []), row]);
  }

  let duplicateGroups = 0;
  let duplicateRows = 0;
  let duplicateApplied = 0;
  const duplicateSamples: string[] = [];
  const deactivateIds: unknown[] = [];

  for (const [key, list] of byVendorBarcode.entries()) {
    if (list.length <= 1) continue;
    const linked = list.filter((row) => row.variantId);
    const unlinked = list.filter(
      (row) => !row.variantId && (row.active !== false || Number(row.quantity || 0) > 0),
    );
    if (linked.length !== 1 || unlinked.length === 0) continue;
    duplicateGroups += 1;
    duplicateRows += unlinked.length;
    deactivateIds.push(...unlinked.map((row) => row._id));
    if (duplicateSamples.length < LIMIT) {
      duplicateSamples.push(
        `${key} canonical=${linked[0].dgkVariantId} duplicates=${unlinked
          .map((row) => row.dgkVariantId)
          .join(',')}`,
      );
    }
  }

  if (APPLY && deactivateIds.length) {
    const result = await DgkVariantModel.updateMany(
      { _id: { $in: deactivateIds } },
      { $set: { active: false, quantity: 0 } },
    );
    duplicateApplied = Number(result.modifiedCount || 0);
  }

  console.log('\nDGK mapping repair');
  console.log(`mode=${APPLY ? 'apply' : 'preview'}`);
  console.log(`relink_candidates=${relinkCandidates}`);
  console.log(`relink_applied=${relinkApplied}`);
  console.log(`duplicate_groups=${duplicateGroups}`);
  console.log(`duplicate_rows=${duplicateRows}`);
  console.log(`duplicate_applied=${duplicateApplied}`);

  console.log(`\nrelink samples: ${relinkSamples.length}`);
  for (const item of relinkSamples) console.log(`  ${item}`);

  console.log(`\nduplicate samples: ${duplicateSamples.length}`);
  for (const item of duplicateSamples) console.log(`  ${item}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

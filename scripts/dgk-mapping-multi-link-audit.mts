/**
 * Read-only audit for Digikala rows sharing one site variant.
 * It separates harmless cross-vendor links from duplicate rows that can make
 * import, transfer, or stock read-back target the wrong listing.
 */
import { readFileSync } from 'node:fs';
import { connectMongoose } from '@/lib/mongoose';
import DgkVariantModel from '@/models/digikala/variants';
import ProductModel from '@/models/catalog/Product';

const normalizeText = (value: unknown) =>
  String(value ?? '')
    .normalize('NFKC')
    .replace(/[\u200c\u200f\u200e]/g, ' ')
    .replace(/[يى]/g, 'ی')
    .replace(/[ك]/g, 'ک')
    .replace(/ـ/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLocaleLowerCase('fa-IR');

function variantTextValues(variant: any): string[] {
  const valueText = (value: any): string => {
    if (value == null) return '';
    if (typeof value !== 'object') return normalizeText(value);
    for (const key of ['name', 'label', 'rtlName', 'value', 'key']) {
      const nested = valueText(value[key]);
      if (nested && nested !== '[object object]') return nested;
    }
    return '';
  };
  return Object.entries(variant?.attributeValues ?? {})
    .filter(([key]) => !['weightGrams', 'weight_grams'].includes(key))
    .flatMap(([, value]) => (Array.isArray(value) ? value : [value]))
    .map(valueText)
    .filter((value) => value && value.length > 1);
}

try {
  for (const line of readFileSync(process.env.HOLOO_ENV_FILE || '.env.production', 'utf8').split(
    '\n',
  )) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!match || process.env[match[1]]) continue;
    let value = match[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[match[1]] = value;
  }
} catch {
  // The runtime may already provide the database URI.
}

const LIMIT = Math.max(1, Number(process.env.LIMIT || 20));
const APPLY = process.env.APPLY === '1';

async function main() {
  await connectMongoose();
  const rows = await DgkVariantModel.find(
    { variantId: { $exists: true, $ne: null } },
    {
      vendorId: 1,
      dgkVariantId: 1,
      dgkProductId: 1,
      displayName: 1,
      title: 1,
      productTitle: 1,
      name: 1,
      variantId: 1,
      barcode: 1,
      quantity: 1,
      active: 1,
    },
  ).lean();
  const products = await ProductModel.find(
    { 'variants.0': { $exists: true } },
    { title: 1, variants: 1 },
  ).lean();
  const indexedProducts = (products as any[]).map((product) => ({
    productId: String(product._id),
    title: normalizeText(product.title),
    variants: product.variants ?? [],
  }));

  const groups = new Map<string, any[]>();
  for (const row of rows as any[]) {
    const key = String(row.variantId || '').trim();
    if (key) groups.set(key, [...(groups.get(key) ?? []), row]);
  }

  const shared = [...groups.entries()].filter(([, list]) => list.length > 1);
  const sameVendorDuplicate: Array<[string, any[]]> = [];
  const actionableSameVendorDuplicate: Array<[string, any[]]> = [];
  const uniquelyActionableSameVendorDuplicate: Array<[string, any[]]> = [];
  const multiplyActionableSameVendorDuplicate: Array<[string, any[]]> = [];
  const crossVendorShared: Array<[string, any[]]> = [];
  const sameVendorDifferentDgk: Array<[string, any[]]> = [];
  const correctionCandidates: Array<{
    row: any;
    target: { productId: string; variantId: string };
    sourceTitle: string;
    targetTitle: string;
    targetValues: string[];
  }> = [];
  const linkedVendorVariant = new Set(
    (rows as any[]).map(
      (row) => `${String(row.vendorId || '').trim()}::${String(row.variantId || '').trim()}`,
    ),
  );
  for (const [variantId, list] of shared) {
    const vendors = new Set(list.map((row) => String(row.vendorId || '').trim()).filter(Boolean));
    const vendorDgk = new Map<string, Set<string>>();
    for (const row of list) {
      const vendor = String(row.vendorId || '').trim();
      const ids = vendorDgk.get(vendor) ?? new Set<string>();
      ids.add(String(row.dgkVariantId || '').trim());
      vendorDgk.set(vendor, ids);
    }
    if (vendors.size > 1) crossVendorShared.push([variantId, list]);
    if ([...vendorDgk.values()].some((ids) => ids.size > 1))
      sameVendorDifferentDgk.push([variantId, list]);
    const vendorCounts = new Map<string, number>();
    for (const row of list) {
      const vendor = String(row.vendorId || '').trim();
      vendorCounts.set(vendor, (vendorCounts.get(vendor) ?? 0) + 1);
    }
    if ([...vendorCounts.values()].some((count) => count > 1)) {
      sameVendorDuplicate.push([variantId, list]);
      if (list.some((row) => row.active !== false || Number(row.quantity || 0) > 0)) {
        actionableSameVendorDuplicate.push([variantId, list]);
        const operational = list.filter(
          (row) => row.active !== false || Number(row.quantity || 0) > 0,
        );
        if (operational.length === 1) uniquelyActionableSameVendorDuplicate.push([variantId, list]);
        else multiplyActionableSameVendorDuplicate.push([variantId, list]);
      }
    }
  }

  for (const row of rows as any[]) {
    if (!row.variantId || !(row.displayName || row.title || row.productTitle || row.name)) continue;
    const sourceTitle = row.displayName || row.title || row.productTitle || row.name;
    const source = normalizeText(sourceTitle);
    const productCandidates = indexedProducts.filter(
      (product) =>
        product.title && (source.startsWith(product.title) || product.title.startsWith(source)),
    );
    const candidates = productCandidates.flatMap((product) => {
      if (productCandidates.length !== 1) return [];
      const variants = product.variants.filter((variant: any) => {
        const values = variantTextValues(variant);
        return values.length === 0 || values.every((value) => source.includes(value));
      });
      return variants.map((variant: any) => ({
        productId: product.productId,
        variantId: String(variant._id),
      }));
    });
    if (
      candidates.length === 1 &&
      candidates[0].variantId !== String(row.variantId) &&
      !linkedVendorVariant.has(`${String(row.vendorId || '').trim()}::${candidates[0].variantId}`)
    ) {
      const targetProduct = indexedProducts.find(
        (product) => product.productId === candidates[0].productId,
      );
      const targetVariant = targetProduct?.variants.find(
        (variant: any) => String(variant._id) === candidates[0].variantId,
      );
      correctionCandidates.push({
        row,
        target: candidates[0],
        sourceTitle: String(sourceTitle),
        targetTitle: targetProduct?.title || '-',
        targetValues: variantTextValues(targetVariant),
      });
    }
  }

  let correctionApplied = 0;
  if (APPLY && correctionCandidates.length) {
    const result = await DgkVariantModel.bulkWrite(
      correctionCandidates.map(({ row, target }) => ({
        updateOne: {
          filter: { _id: row._id, variantId: row.variantId },
          update: { $set: { productId: target.productId, variantId: target.variantId } },
        },
      })),
      { ordered: false },
    );
    correctionApplied = Number(result.modifiedCount || 0);
  }

  console.log(`DGK multi-link audit (${APPLY ? 'apply' : 'read-only'})`);
  console.log(`linked_rows=${rows.length}`);
  console.log(`shared_site_variants=${shared.length}`);
  console.log(`cross_vendor_shared=${crossVendorShared.length}`);
  console.log(`same_vendor_duplicate=${sameVendorDuplicate.length}`);
  console.log(`actionable_same_vendor_duplicate=${actionableSameVendorDuplicate.length}`);
  console.log(
    `uniquely_actionable_same_vendor_duplicate=${uniquelyActionableSameVendorDuplicate.length}`,
  );
  console.log(
    `multiply_actionable_same_vendor_duplicate=${multiplyActionableSameVendorDuplicate.length}`,
  );
  console.log(`same_vendor_multiple_dgk_ids=${sameVendorDifferentDgk.length}`);
  console.log(`linked_mapping_correction_candidates=${correctionCandidates.length}`);
  console.log(`linked_mapping_correction_applied=${correctionApplied}`);
  const print = (title: string, items: Array<[string, any[]]>) => {
    console.log(`\n${title} samples=${items.length}`);
    for (const [variantId, list] of items.slice(0, LIMIT)) {
      console.log(`  siteVariant=${variantId}`);
      for (const row of list)
        console.log(
          `    vendor=${row.vendorId || '-'} dgkProduct=${row.dgkProductId || '-'} dgkVariant=${row.dgkVariantId || '-'} barcode=${row.barcode || '-'} qty=${row.quantity ?? 0} active=${row.active !== false} title=${String(row.displayName || '').slice(0, 120)}`,
        );
    }
  };
  print('cross_vendor_shared', crossVendorShared);
  print('same_vendor_duplicate', sameVendorDuplicate);
  print('uniquely_actionable_same_vendor_duplicate', uniquelyActionableSameVendorDuplicate);
  print('actionable_same_vendor_duplicate', actionableSameVendorDuplicate);
  print('multiply_actionable_same_vendor_duplicate', multiplyActionableSameVendorDuplicate);
  print('same_vendor_multiple_dgk_ids', sameVendorDifferentDgk);
  console.log(
    `\nlinked_mapping_correction_candidates samples=${Math.min(correctionCandidates.length, LIMIT)}`,
  );
  for (const item of correctionCandidates.slice(0, LIMIT)) {
    console.log(
      `  vendor=${item.row.vendorId || '-'} dgkVariant=${item.row.dgkVariantId || '-'} current=${item.row.variantId} -> target=${item.target.variantId} targetTitle=${item.targetTitle} targetValues=${item.targetValues.join('|') || '-'} source=${item.sourceTitle.slice(0, 120)}`,
    );
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

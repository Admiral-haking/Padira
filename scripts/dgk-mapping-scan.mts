/**
 * Scan Digikala mapping health:
 * - rows without site variantId
 * - rows linked to a deleted site variant
 * - ambiguous barcode fanout per vendor
 * - many dgkVariantIds sharing one site variant / one barcode
 *
 * Read-only.
 *
 *   npm run dgk:mapping-scan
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
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    if (!process.env[m[1]]) process.env[m[1]] = v;
  }
} catch {
  /* env optional */
}

const LIMIT = Math.max(20, Number(process.env.LIMIT || 100));

async function main() {
  await connectMongoose();

  const rows = await DgkVariantModel.find(
    {},
    {
      vendorId: 1,
      dgkVariantId: 1,
      dgkProductId: 1,
      variantId: 1,
      productId: 1,
      barcode: 1,
      quantity: 1,
      active: 1,
      updatedAt: 1,
    },
  ).lean();

  const siteProducts = await ProductModel.find(
    { 'variants.0': { $exists: true } },
    { title: 1, slug: 1, 'variants._id': 1, 'variants.barcode': 1, 'variants.sku': 1 },
  ).lean();

  const siteVariantIds = new Set<string>();
  for (const product of siteProducts as any[]) {
    for (const variant of product.variants ?? []) {
      siteVariantIds.add(String(variant._id));
    }
  }

  const missingSiteVariant: string[] = [];
  let missingWithoutCode = 0;
  let missingCodeNotFound = 0;
  let missingCodeAmbiguous = 0;
  let missingActive = 0;
  let missingWithQuantity = 0;
  let missingActiveWithQuantity = 0;
  const deletedSiteVariant: string[] = [];
  const vendorBarcodeMap = new Map<string, any[]>();
  const siteVariantMap = new Map<string, any[]>();
  const siteCodes = new Map<string, Set<string>>();
  for (const product of siteProducts as any[]) {
    for (const variant of product.variants ?? []) {
      const variantId = String(variant?._id || '');
      if (!variantId) continue;
      for (const code of [variant?.barcode, variant?.sku]) {
        const normalized = String(code || '').trim();
        if (!normalized) continue;
        const matches = siteCodes.get(normalized) ?? new Set<string>();
        matches.add(variantId);
        siteCodes.set(normalized, matches);
      }
    }
  }

  for (const row of rows as any[]) {
    const vendorId = String(row.vendorId || '').trim();
    const barcode = String(row.barcode || '').trim();
    const variantId = row.variantId ? String(row.variantId) : '';
    const rowLabel = `${vendorId} dgkVariant=${row.dgkVariantId} barcode=${barcode || '-'} variantId=${variantId || '-'}`;

    if (!variantId) {
      missingSiteVariant.push(rowLabel);
      const active = row.active !== false;
      const quantity = Number(row.quantity || 0);
      if (active && quantity > 0) {
        const barcode = String(row.barcode || '').trim();
        const code = barcode || String(row.dgkVariantId || '').trim();
        if (!code) missingWithoutCode += 1;
        else {
          const matches = siteCodes.get(code);
          if (!matches?.size) missingCodeNotFound += 1;
          else if (matches.size > 1) missingCodeAmbiguous += 1;
        }
      }
      if (active) missingActive += 1;
      if (quantity > 0) missingWithQuantity += 1;
      if (active && quantity > 0) missingActiveWithQuantity += 1;
    } else if (!siteVariantIds.has(variantId)) {
      deletedSiteVariant.push(rowLabel);
    }

    if (vendorId && barcode) {
      const key = `${vendorId}::${barcode}`;
      vendorBarcodeMap.set(key, [...(vendorBarcodeMap.get(key) ?? []), row]);
    }
    if (variantId) {
      siteVariantMap.set(variantId, [...(siteVariantMap.get(variantId) ?? []), row]);
    }
  }

  const fanoutBarcodes = [...vendorBarcodeMap.entries()]
    .filter(([, list]) => list.length > 1)
    .sort((a, b) => b[1].length - a[1].length);
  const manyToOneSiteVariants = [...siteVariantMap.entries()]
    .filter(([, list]) => list.length > 1)
    .sort((a, b) => b[1].length - a[1].length);

  console.log('\nDGK mapping scan');
  console.log(`total_rows=${rows.length}`);
  console.log(`missing_site_variant=${missingSiteVariant.length}`);
  console.log(`missing_active=${missingActive}`);
  console.log(`missing_with_quantity=${missingWithQuantity}`);
  console.log(`missing_active_with_quantity=${missingActiveWithQuantity}`);
  console.log(`missing_active_with_quantity_without_code=${missingWithoutCode}`);
  console.log(`missing_active_with_quantity_code_not_found=${missingCodeNotFound}`);
  console.log(`missing_active_with_quantity_code_ambiguous=${missingCodeAmbiguous}`);
  console.log(`deleted_site_variant=${deletedSiteVariant.length}`);
  console.log(`vendor_barcode_fanout=${fanoutBarcodes.length}`);
  console.log(`site_variant_multi_link=${manyToOneSiteVariants.length}`);

  function printList(title: string, items: string[]) {
    console.log(`\n${title}: ${items.length}`);
    for (const item of items.slice(0, LIMIT)) console.log(`  ${item}`);
  }

  printList('missing_site_variant samples', missingSiteVariant);
  printList('deleted_site_variant samples', deletedSiteVariant);

  console.log(`\nvendor_barcode_fanout samples: ${fanoutBarcodes.length}`);
  for (const [key, list] of fanoutBarcodes.slice(0, LIMIT)) {
    console.log(`  ${key} count=${list.length}`);
    for (const row of list.slice(0, 8)) {
      console.log(
        `    dgkVariant=${row.dgkVariantId} variantId=${row.variantId ? String(row.variantId) : '-'} productId=${row.dgkProductId} qty=${row.quantity}`,
      );
    }
  }

  console.log(`\nsite_variant_multi_link samples: ${manyToOneSiteVariants.length}`);
  for (const [variantId, list] of manyToOneSiteVariants.slice(0, LIMIT)) {
    console.log(`  siteVariant=${variantId} count=${list.length}`);
    for (const row of list.slice(0, 8)) {
      console.log(
        `    vendor=${row.vendorId} dgkVariant=${row.dgkVariantId} barcode=${row.barcode || '-'} qty=${row.quantity}`,
      );
    }
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

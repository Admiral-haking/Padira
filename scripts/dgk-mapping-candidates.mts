/**
 * Read-only historical mapping report.
 *
 * It deliberately does not write mappings: title similarity is evidence for
 * an operator, not proof that stock belongs to a product.
 */
import { readFileSync } from 'node:fs';
import { connectMongoose } from '@/lib/mongoose';
import ProductModel from '@/models/catalog/Product';
import DgkVariantModel from '@/models/digikala/variants';

const ENV_FILE = process.env.HOLOO_ENV_FILE || '.env.production';
try {
  for (const line of readFileSync(ENV_FILE, 'utf8').split('\n')) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    let value = match[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[match[1]]) process.env[match[1]] = value;
  }
} catch {
  /* env optional */
}

const LIMIT = Math.max(1, Number(process.env.LIMIT || 25));

function normalize(value: unknown): string {
  return String(value || '')
    .toLocaleLowerCase('fa-IR')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u200b\u200c\u200e\u200f\ufeff]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function variantValues(variant: any): string[] {
  const read = (value: any): string => {
    if (value == null) return '';
    if (typeof value !== 'object') return normalize(value);
    for (const key of ['name', 'label', 'rtlName', 'value', 'key']) {
      const next = read(value[key]);
      if (next && next !== 'object') return next;
    }
    return '';
  };
  return Object.entries(variant?.attributeValues ?? {})
    .filter(([key]) => !['weightGrams', 'weight_grams'].includes(key))
    .flatMap(([, value]) => (Array.isArray(value) ? value : [value]))
    .map(read)
    .filter((value) => value.length > 1);
}

async function main() {
  await connectMongoose();
  const [rows, products] = await Promise.all([
    DgkVariantModel.find(
      { variantId: { $in: [null, undefined] }, active: { $ne: false }, quantity: { $gt: 0 } },
      {
        vendorId: 1,
        dgkVariantId: 1,
        dgkProductId: 1,
        displayName: 1,
        title: 1,
        productTitle: 1,
        name: 1,
        barcode: 1,
        quantity: 1,
      },
    ).lean(),
    ProductModel.find(
      { 'variants.0': { $exists: true } },
      { title: 1, slug: 1, variants: 1 },
    ).lean(),
  ]);

  const indexed = (products as any[]).map((product) => ({
    productId: String(product._id),
    title: String(product.title || ''),
    normalizedTitle: normalize(product.title),
    variantCount: Array.isArray(product.variants) ? product.variants.length : 0,
    variants: product.variants ?? [],
  }));
  const counts = {
    uniqueProduct: 0,
    multipleProducts: 0,
    noProduct: 0,
    exactVariant: 0,
    ambiguousVariant: 0,
  };
  const samples: string[] = [];
  const exactSamples: string[] = [];
  for (const row of rows as any[]) {
    const source = normalize(row.displayName || row.title || row.productTitle || row.name);
    const candidates = indexed.filter((product) => {
      if (!product.normalizedTitle || !source) return false;
      return (
        source.startsWith(product.normalizedTitle) || product.normalizedTitle.startsWith(source)
      );
    });
    if (candidates.length === 1) counts.uniqueProduct += 1;
    else if (candidates.length > 1) counts.multipleProducts += 1;
    else counts.noProduct += 1;
    if (candidates.length === 1) {
      const exact = candidates[0].variants.filter((variant: any) => {
        const values = variantValues(variant);
        return values.length === 0 || values.every((value) => source.includes(value));
      });
      if (exact.length === 1) counts.exactVariant += 1;
      else if (exact.length > 1) counts.ambiguousVariant += 1;
      if (exact.length === 1 && exactSamples.length < LIMIT) {
        exactSamples.push(
          `${row.vendorId} dgkVariant=${row.dgkVariantId} -> variant=${String(exact[0]._id)} source=${row.displayName || row.title || row.productTitle || row.name}`,
        );
      }
    }
    if (samples.length < LIMIT && candidates.length > 0) {
      samples.push(
        `${row.vendorId} dgkVariant=${row.dgkVariantId} dgkProduct=${row.dgkProductId} ` +
          `candidates=${candidates.length} source=${row.displayName || row.title || row.productTitle || row.name} -> ` +
          `${candidates.map((candidate) => `${candidate.productId}:${candidate.title}`).join(' | ')}`,
      );
    }
  }

  console.log('\nDGK historical mapping candidates (read-only)');
  console.log(`rows=${rows.length}`);
  console.log(`unique_product_title=${counts.uniqueProduct}`);
  console.log(`multiple_product_titles=${counts.multipleProducts}`);
  console.log(`no_product_title=${counts.noProduct}`);
  console.log(`exact_variant_attributes=${counts.exactVariant}`);
  console.log(`ambiguous_variant_attributes=${counts.ambiguousVariant}`);
  console.log(`\nsamples=${samples.length}`);
  for (const sample of samples) console.log(`  ${sample}`);
  console.log(`\nexact_variant_samples=${exactSamples.length}`);
  for (const sample of exactSamples) console.log(`  ${sample}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

/**
 * Import every Digikala listing that has not been linked to the site catalog.
 *
 * This is intentionally conservative: it never changes an existing product and
 * every new product is a non-sellable draft.  The operator can review/edit the
 * generated copy, images and specifications in the admin before publishing.
 *
 *   npm run digikala:import-drafts              # report only
 *   APPLY=1 npm run digikala:import-drafts      # create drafts
 *   AI_ENRICH=1 APPLY=1 npm run ...             # opt in to AI copy polishing
 *
 * The script reads the already-synchronised seller-variant mirror.  It is safe
 * to rerun: a vendor + Digikala variant can be linked only once.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import axios from 'axios';

import { connectMongoose } from '@/lib/mongoose';
import CategoryModel from '@/models/catalog/Category';
import ProductModel from '@/models/catalog/Product';
import ProductTypeModel from '@/models/catalog/ProductType';
import DgkVariantModel from '@/models/digikala/variants';
import { defaultSitesForNewItem } from '@/services/settings/siteScope';
import { resolveAiProvider } from '@/utils/ai-provider';

for (const file of [process.env.DGK_IMPORT_ENV_FILE || '.env.production', '.env']) {
  try {
    for (const line of readFileSync(file, 'utf8').split('\n')) {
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
    // The production process normally provides its env.  A missing file is OK.
  }
}

const APPLY = process.env.APPLY === '1' || process.argv.includes('--apply');
// Source text/specifications are more accurate and free.  AI is deliberately
// opt-in for this bulk importer; invoking a model for every marketplace listing
// is both expensive and more likely to introduce wording that needs review.
const AI_ENRICH = process.env.AI_ENRICH === '1';
const LIMIT = Math.max(1, Math.min(20_000, Number(process.env.LIMIT || 20_000) || 20_000));
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type SourceRow = {
  _id: unknown;
  vendorId: string;
  dgkVariantId: number;
  dgkProductId: number;
  barcode?: string;
  quantity?: number;
  active?: boolean;
  displayName?: string;
  imageUrl?: string;
  productUrl?: string;
  price?: number;
  productId?: unknown;
  variantId?: unknown;
};

type Detail = { brand: string; description: string; specs: Array<{ key: string; value: string }> };

function clean(value: unknown, max = 4000) {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

function shortHash(value: string) {
  return createHash('sha256').update(value).digest('hex').slice(0, 8);
}

/** A deterministic internal barcode when the seller did not provide one. */
function barcodeFor(row: SourceRow) {
  const supplierCode = clean(row.barcode, 80);
  return supplierCode || `DGK-${shortHash(row.vendorId)}-${Number(row.dgkVariantId)}`;
}

function slugFor(row: SourceRow) {
  return `digikala-${shortHash(row.vendorId)}-${Number(row.dgkProductId)}`;
}

function specsFrom(payload: any): Array<{ key: string; value: string }> {
  const raw = payload?.data?.product?.specifications ?? payload?.specifications ?? [];
  const result: Array<{ key: string; value: string }> = [];
  const walk = (entry: any) => {
    const key = clean(entry?.title ?? entry?.key ?? entry?.name, 120);
    const values = entry?.attributes ?? entry?.values ?? entry?.value;
    const value = Array.isArray(values)
      ? values
          .map((x) => clean(x?.value ?? x?.title ?? x, 300))
          .filter(Boolean)
          .join('، ')
      : clean(values, 300);
    if (key && value) result.push({ key, value });
  };
  if (Array.isArray(raw))
    raw.forEach((group) => {
      if (Array.isArray(group?.attributes)) group.attributes.forEach(walk);
      else walk(group);
    });
  return result.slice(0, 30);
}

async function fetchDetail(productId: number): Promise<Detail> {
  try {
    const response = await axios.get(`https://api.digikala.com/v2/product/${productId}/`, {
      headers: { Accept: 'application/json', 'User-Agent': 'padira-catalog-import/1.0' },
      timeout: 12_000,
    });
    const payload: any = response.data;
    const product = payload?.data?.product ?? payload?.product ?? payload;
    return {
      brand: clean(product?.brand?.title_fa ?? product?.brand?.title ?? '', 160),
      description: clean(
        product?.review?.description ?? product?.description ?? product?.meta?.description ?? '',
        10_000,
      ),
      specs: specsFrom(payload),
    };
  } catch {
    return { brand: '', description: '', specs: [] };
  }
}

async function enrich(title: string, detail: Detail) {
  const fallback = {
    description:
      detail.description ||
      [title, detail.brand, ...detail.specs.map((x) => `${x.key}: ${x.value}`)]
        .filter(Boolean)
        .join('\n\n'),
    seoTitle: title.slice(0, 60),
    seoDescription: clean(
      detail.description || `${title}${detail.brand ? `، برند ${detail.brand}` : ''}`,
      155,
    ),
  };
  const ai = resolveAiProvider();
  if (!AI_ENRICH || !ai.apiKey) return fallback;
  try {
    const response = await axios.post(
      `${ai.baseUrl.replace(/\/+$/, '')}/chat/completions`,
      {
        model: ai.chatModel,
        temperature: 0.2,
        max_tokens: 500,
        messages: [
          {
            role: 'system',
            content:
              'فقط JSON معتبر برگردان. هیچ مشخصه یا ادعایی را نساز؛ تنها از دادهٔ منبع استفاده کن.',
          },
          {
            role: 'user',
            content: JSON.stringify({
              task: 'برای پیش‌نویس کالا، description کوتاه، seoTitle و seoDescription فارسی بساز.',
              title,
              brand: detail.brand,
              description: detail.description,
              specifications: detail.specs,
            }),
          },
        ],
      },
      {
        headers: { Authorization: `Bearer ${ai.apiKey}`, 'Content-Type': 'application/json' },
        timeout: 25_000,
      },
    );
    const payload: any = response.data;
    const text = String(payload?.choices?.[0]?.message?.content ?? '')
      .replace(/^```json\s*|```$/g, '')
      .trim();
    const result = JSON.parse(text);
    return {
      description: clean(result.description, 10_000) || fallback.description,
      seoTitle: clean(result.seoTitle, 60) || fallback.seoTitle,
      seoDescription: clean(result.seoDescription, 155) || fallback.seoDescription,
    };
  } catch {
    return fallback;
  }
}

async function main() {
  await connectMongoose();
  let productType = await ProductTypeModel.findOne({ name: 'متفرقه' });
  if (!productType && APPLY) {
    productType = await ProductTypeModel.create({
      name: 'متفرقه',
      version: 1,
      attributes: [
        { key: 'brand', label: 'برند', kind: 'text', filterable: true, searchable: true },
        { key: 'digikalaSpecifications', label: 'مشخصات دیجی‌کالا', kind: 'json' },
      ],
    });
  }
  if (!productType) throw new Error('missing_product_type:متفرقه (run with APPLY=1 to create it)');

  const rows = await DgkVariantModel.find({
    $or: [
      { productId: { $exists: false } },
      { productId: null },
      { variantId: { $exists: false } },
      { variantId: null },
    ],
  })
    .sort({ vendorId: 1, dgkProductId: 1 })
    .lean<SourceRow[]>();
  const groups = new Map<string, SourceRow[]>();
  for (const row of rows) {
    const key = `${row.vendorId}:${row.dgkProductId}`;
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  const candidates = [...groups.values()].slice(0, LIMIT);
  console.log(
    `mode=${APPLY ? 'APPLY' : 'DRY_RUN'} source_rows=${rows.length} draft_candidates=${candidates.length} ai=${AI_ENRICH ? 'enabled' : 'disabled'}`,
  );

  let created = 0,
    linked = 0,
    skipped = 0;
  for (const sourceRows of candidates) {
    const first = sourceRows[0];
    const title = clean(first.displayName || `کالای دیجی‌کالا ${first.dgkProductId}`, 240);
    const barcodes = sourceRows.map(barcodeFor);
    const existing = await ProductModel.findOne({
      $or: [{ 'variants.barcode': { $in: barcodes } }, { slug: slugFor(first) }],
    }).lean();
    if (existing) {
      skipped++;
      if (APPLY) {
        const updates = sourceRows
          .map((row) => {
            const barcode = barcodeFor(row);
            const variant = (existing.variants ?? []).find((item: any) => item.barcode === barcode);
            return variant
              ? {
                  updateOne: {
                    filter: { _id: row._id },
                    update: { $set: { productId: existing._id, variantId: variant._id, barcode } },
                  },
                }
              : null;
          })
          .filter(Boolean) as any[];
        if (updates.length) await DgkVariantModel.bulkWrite(updates, { ordered: false });
        linked += updates.length;
      }
      continue;
    }
    if (!APPLY) continue;

    const detail = await fetchDetail(Number(first.dgkProductId));
    const text = await enrich(title, detail);
    const product = await ProductModel.create({
      productTypeId: productType._id,
      typeVersion: productType.version,
      title,
      slug: slugFor(first),
      description: text.description,
      brand: detail.brand || undefined,
      attributeValues: detail.brand ? [{ key: 'brand', value: detail.brand }] : [],
      attrs: {
        digikalaSpecifications: detail.specs,
        digikalaProductId: Number(first.dgkProductId),
        digikalaVendorId: first.vendorId,
      },
      searchableText: [title, detail.brand, ...detail.specs.map((x) => `${x.key} ${x.value}`)]
        .filter(Boolean)
        .join(' | '),
      seoTitle: text.seoTitle,
      seoDescription: text.seoDescription,
      status: 'draft',
      showInCart: false,
      sites: defaultSitesForNewItem('ghalb-dovom'),
      variants: sourceRows.map((row) => ({
        sku: barcodeFor(row),
        barcode: barcodeFor(row),
        active: false,
        // Keep the structured marketplace attributes so colour values can be
        // canonicalised against the product type after import.
        attributeValues: Array.isArray((row as any).attributeValues)
          ? (row as any).attributeValues
          : [],
        price: { model: 'fixed', amount: Math.max(0, Number(row.price ?? 0)) },
        inventory: { trackingUnit: 'unit', quantity: Math.max(0, Number(row.quantity ?? 0)) },
      })),
      categories: [],
    });
    const updates = sourceRows.map((row) => {
      const barcode = barcodeFor(row);
      const variant = product.variants.find((item: any) => item.barcode === barcode);
      return {
        updateOne: {
          filter: { _id: row._id },
          update: { $set: { productId: product._id, variantId: variant!._id, barcode } },
        },
      };
    });
    await DgkVariantModel.bulkWrite(updates, { ordered: false });
    created++;
    linked += updates.length;
    console.log(
      `created dgk=${first.dgkProductId} vendor=${first.vendorId} variants=${sourceRows.length}`,
    );
    await delay(AI_ENRICH ? 350 : 100);
  }
  console.log(
    `done created=${created} linked=${linked} already_present=${skipped} remaining_groups=${Math.max(0, groups.size - candidates.length)}`,
  );
}

main().catch((error) => {
  console.error('digikala_draft_import_failed', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

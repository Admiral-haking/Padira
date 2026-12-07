import { type Model, type PipelineStage } from 'mongoose';

import ProductModel from '@/models/catalog/Product';
import BslVariantModel from '@/models/basalaam/variants';
import DgkVariantModel from '@/models/digikala/variants';
import SnapVariantModel from '@/models/snapp/variants';

export type LinkageService = 'digikala' | 'snapp' | 'basalaam';

export type DuplicateLinkRow = {
  service: LinkageService;
  vendorId: string;
  barcode: string;
  /** Rows in the same channel+vendor that claim the same barcode. */
  rows: Array<{
    id: string;
    displayName?: string;
    variantId?: string;
    quantity?: number;
    updatedAt?: string;
  }>;
  suggestion: string;
};

export type BarcodeDriftRow = {
  service: LinkageService;
  vendorId: string;
  rowId: string;
  displayName?: string;
  variantId: string;
  /** Barcode stored on the marketplace row. */
  rowBarcode: string;
  /** Barcode of the site variant this row is linked to. */
  siteBarcode: string;
  siteProductTitle?: string;
  siteProductSlug?: string;
  quantity?: number;
  updatedAt?: string;
  suggestion: string;
};

export type InvalidMappingRow = {
  service: LinkageService;
  vendorId: string;
  rowId: string;
  marketplaceId?: string;
  barcode?: string;
  variantId?: string;
  displayName?: string;
  reason: 'invalid_barcode' | 'missing_variant';
  suggestion: string;
};

export type LinkageDriftReport = {
  duplicates: DuplicateLinkRow[];
  barcodeDrift: BarcodeDriftRow[];
  invalidMappings: InvalidMappingRow[];
  stats: {
    duplicateGroups: number;
    duplicateRows: number;
    barcodeDrift: number;
    invalidMappings: number;
  };
  generatedAt: string;
};

const SERVICE_MODELS: Array<{ service: LinkageService; model: Model<any> }> = [
  { service: 'digikala', model: DgkVariantModel as unknown as Model<any> },
  { service: 'snapp', model: SnapVariantModel as unknown as Model<any> },
  { service: 'basalaam', model: BslVariantModel as unknown as Model<any> },
];

function toIso(value: unknown): string | undefined {
  if (!value) return undefined;
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isFinite(date.getTime()) ? date.toISOString() : undefined;
}

async function findInvalidMappingsForService(
  service: LinkageService,
  model: Model<any>,
  limit: number,
): Promise<InvalidMappingRow[]> {
  const rows = await model
    .find(
      {
        $or: [
          { barcode: { $in: [null, '', '0', 'null', 'undefined'] } },
          { variantId: { $exists: false } },
          { variantId: null },
        ],
      },
      {
        vendorId: 1,
        barcode: 1,
        variantId: 1,
        displayName: 1,
        updatedAt: 1,
        dgkVariantId: 1,
        snpProductId: 1,
        bslVariantId: 1,
      },
    )
    .limit(limit)
    .lean()
    .exec();

  return (rows as any[]).map((row) => {
    const barcode = String(row.barcode ?? '').trim();
    const reason =
      !barcode || ['0', 'null', 'undefined'].includes(barcode)
        ? 'invalid_barcode'
        : 'missing_variant';
    const marketplaceId =
      service === 'digikala'
        ? row.dgkVariantId
        : service === 'snapp'
          ? row.snpProductId
          : row.bslVariantId;
    return {
      service,
      vendorId: String(row.vendorId ?? ''),
      rowId: String(row._id),
      marketplaceId: marketplaceId ? String(marketplaceId) : undefined,
      barcode: barcode || undefined,
      variantId: row.variantId ? String(row.variantId) : undefined,
      displayName: row.displayName ?? undefined,
      reason,
      suggestion:
        reason === 'invalid_barcode'
          ? 'این ردیف بارکد معتبر ندارد؛ تا اصلاح بارکد نباید برای آن موجودی ارسال شود.'
          : 'این ردیف به تنوع سایت وصل نیست؛ ابتدا نگاشت واریانت را تأیید کنید.',
    };
  });
}

/**
 * Two rows in one channel claiming the same barcode. The stock pusher already
 * refuses to guess between them (`resolveLinkedRows` blocks the fan-out), so
 * these variants silently stop syncing — the block is only a console warning.
 * This turns it into something an operator can find and fix.
 */
async function findDuplicatesForService(
  service: LinkageService,
  model: Model<any>,
  limit: number,
): Promise<DuplicateLinkRow[]> {
  const pipeline: PipelineStage[] = [
    {
      $match: {
        barcode: { $nin: [null, ''] },
        vendorId: { $nin: [null, ''] },
      },
    },
    {
      $group: {
        _id: { vendorId: '$vendorId', barcode: '$barcode' },
        count: { $sum: 1 },
        rows: {
          $push: {
            id: { $toString: '$_id' },
            displayName: '$displayName',
            variantId: { $toString: '$variantId' },
            quantity: '$quantity',
            updatedAt: '$updatedAt',
          },
        },
      },
    },
    { $match: { count: { $gt: 1 } } },
    { $sort: { count: -1, '_id.barcode': 1 } },
    { $limit: limit },
  ];

  const groups = await model.aggregate(pipeline).exec();
  return groups.map((group: any) => {
    const rows = (group.rows ?? []).map((row: any) => ({
      id: String(row.id),
      displayName: row.displayName ?? undefined,
      variantId: row.variantId && row.variantId !== 'null' ? String(row.variantId) : undefined,
      quantity: typeof row.quantity === 'number' ? row.quantity : undefined,
      updatedAt: toIso(row.updatedAt),
    }));
    const linked = rows.filter((row: { variantId?: string }) => row.variantId).length;
    return {
      service,
      vendorId: String(group._id.vendorId),
      barcode: String(group._id.barcode),
      rows,
      suggestion:
        linked > 1
          ? 'چند ردیف با همین بارکد به تنوع سایت وصل‌اند؛ فقط ردیف درست را نگه دارید و بقیه را جدا یا حذف کنید.'
          : 'بارکد تکراری است؛ تا وقتی یک ردیف مشخص نشود، ارسال موجودی این بارکد متوقف می‌ماند.',
    };
  });
}

/**
 * A row whose `variantId` points at a site variant carrying a different barcode.
 * Pushes resolve by variantId first, so the channel keeps receiving the stock of
 * whatever variant the id points to — the barcode on the row is then a lie, and
 * every barcode-based report (Holoo, reconcile) reads it wrong.
 */
async function findBarcodeDriftForService(
  service: LinkageService,
  model: Model<any>,
  limit: number,
): Promise<BarcodeDriftRow[]> {
  const rows = await model
    .find(
      { variantId: { $ne: null }, barcode: { $nin: [null, ''] } },
      { vendorId: 1, barcode: 1, displayName: 1, variantId: 1, quantity: 1, updatedAt: 1 },
    )
    .limit(Math.min(Math.max(limit * 20, 200), 5000))
    .lean()
    .exec();

  if (!rows.length) return [];

  const variantIds = Array.from(new Set(rows.map((row: any) => String(row.variantId))));
  const products = await ProductModel.find(
    { 'variants._id': { $in: variantIds } },
    { title: 1, slug: 1, 'variants._id': 1, 'variants.barcode': 1 },
  )
    .lean()
    .exec();

  const siteByVariant = new Map<string, { barcode: string; title?: string; slug?: string }>();
  for (const product of products) {
    for (const variant of product.variants ?? []) {
      siteByVariant.set(String(variant._id), {
        barcode: String(variant.barcode ?? '').trim(),
        title: product.title,
        slug: product.slug,
      });
    }
  }

  const drifted: BarcodeDriftRow[] = [];
  for (const row of rows as any[]) {
    const site = siteByVariant.get(String(row.variantId));
    // A variant with no barcode of its own cannot contradict the row.
    if (!site || !site.barcode) continue;
    const rowBarcode = String(row.barcode ?? '').trim();
    if (!rowBarcode || rowBarcode === site.barcode) continue;

    drifted.push({
      service,
      vendorId: String(row.vendorId ?? ''),
      rowId: String(row._id),
      displayName: row.displayName ?? undefined,
      variantId: String(row.variantId),
      rowBarcode,
      siteBarcode: site.barcode,
      siteProductTitle: site.title,
      siteProductSlug: site.slug,
      quantity: typeof row.quantity === 'number' ? row.quantity : undefined,
      updatedAt: toIso(row.updatedAt),
      suggestion: `بارکد این ردیف «${rowBarcode}» است ولی تنوع متصل در سایت بارکد «${site.barcode}» دارد. اگر اتصال درست است بارکد ردیف را اصلاح کنید، وگرنه اتصال variantId را به تنوع درست تغییر دهید.`,
    });
    if (drifted.length >= limit) break;
  }

  return drifted;
}

export async function getLinkageDriftReport(limit = 50): Promise<LinkageDriftReport> {
  const safeLimit = Math.min(Math.max(Math.floor(limit), 1), 200);

  const [duplicateGroups, driftRows, invalidRows] = await Promise.all([
    Promise.all(
      SERVICE_MODELS.map(({ service, model }) =>
        findDuplicatesForService(service, model, safeLimit),
      ),
    ),
    Promise.all(
      SERVICE_MODELS.map(({ service, model }) =>
        findBarcodeDriftForService(service, model, safeLimit),
      ),
    ),
    Promise.all(
      SERVICE_MODELS.map(({ service, model }) =>
        findInvalidMappingsForService(service, model, safeLimit),
      ),
    ),
  ]);

  const duplicates = duplicateGroups.flat();
  const barcodeDrift = driftRows.flat();
  const invalidMappings = invalidRows.flat();

  return {
    duplicates,
    barcodeDrift,
    invalidMappings,
    stats: {
      duplicateGroups: duplicates.length,
      duplicateRows: duplicates.reduce((sum, group) => sum + group.rows.length, 0),
      barcodeDrift: barcodeDrift.length,
      invalidMappings: invalidMappings.length,
    },
    generatedAt: new Date().toISOString(),
  };
}

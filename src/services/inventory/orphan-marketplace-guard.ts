import { Types, type Model } from 'mongoose';

import ProductModel from '@/models/catalog/Product';
import DgkVariantModel from '@/models/digikala/variants';
import SnapVariantModel from '@/models/snapp/variants';
import BslVariantModel from '@/models/basalaam/variants';
import { updateDgkVariantStockById } from '@/services/digikala/veriant-update';
import { snpSyncStock } from '@/services/snapp/sync-stock';
import { isSnappAutomaticSyncEnabled } from '@/services/snapp/automatic-sync-policy';
import { bslVariantUpdate } from '@/services/basalaam/updateVarinat';
import { logErrorLater } from '@/observability/error-log';
import { notifyAdminInventoryAlertLater } from '@/services/notifications/admin-inventory-alert';

type Channel = 'digikala' | 'snapp' | 'basalaam';
type Listing = {
  _id: unknown;
  vendorId?: string;
  variantId?: unknown;
  barcode?: string;
  quantity?: number;
  dgkVariantId?: number;
};

type ChannelConfig = {
  channel: Channel;
  model: Model<any>;
};

const channels: ChannelConfig[] = [
  { channel: 'digikala', model: DgkVariantModel },
  { channel: 'snapp', model: SnapVariantModel },
  { channel: 'basalaam', model: BslVariantModel },
];

export type OrphanMarketplaceListing = Listing & { channel: Channel; reason: string };

export type OrphanMarketplaceGuardOptions = {
  /** Provider writes are disabled unless an operator explicitly opts in. */
  apply?: boolean;
  explicitOperatorAction?: boolean;
};

function clean(value: unknown): string {
  return String(value ?? '').trim();
}

/**
 * A positive marketplace listing is sellable only when it resolves to exactly
 * one site variant. An explicit variantId must exist; legacy rows without one
 * may use a barcode only when that barcode is unique in the site catalog.
 */
export async function collectOrphanMarketplaceListings(
  _limit?: number,
): Promise<OrphanMarketplaceListing[]> {
  const channelRows = await Promise.all(
    channels.map(async ({ channel, model }) => ({
      channel,
      rows: await model
        .find(
          { quantity: { $gt: 0 } },
          { vendorId: 1, variantId: 1, barcode: 1, quantity: 1, dgkVariantId: 1 },
        )
        .lean<Listing[]>(),
    })),
  );
  const rows = channelRows.flatMap(({ channel, rows }) => rows.map((row) => ({ ...row, channel })));
  if (!rows.length) return [];

  const ids = rows
    .map((row) => clean(row.variantId))
    .filter((id) => Types.ObjectId.isValid(id))
    .map((id) => new Types.ObjectId(id));
  const barcodes = Array.from(new Set(rows.map((row) => clean(row.barcode)).filter(Boolean)));
  const siteRows = await ProductModel.aggregate<{ variantId: unknown; barcode?: string }>([
    { $unwind: '$variants' },
    {
      $match: {
        $or: [
          ...(ids.length ? [{ 'variants._id': { $in: ids } }] : []),
          ...(barcodes.length ? [{ 'variants.barcode': { $in: barcodes } }] : []),
        ],
      },
    },
    { $project: { _id: 0, variantId: '$variants._id', barcode: '$variants.barcode' } },
  ]).exec();
  const existingIds = new Set(siteRows.map((row) => clean(row.variantId)));
  const barcodeCounts = new Map<string, number>();
  for (const row of siteRows) {
    const barcode = clean(row.barcode);
    if (barcode) barcodeCounts.set(barcode, (barcodeCounts.get(barcode) ?? 0) + 1);
  }

  return rows.flatMap((row) => {
    const variantId = clean(row.variantId);
    if (variantId) {
      return existingIds.has(variantId)
        ? []
        : [{ ...row, reason: 'explicit_variant_missing_from_site' }];
    }
    const barcode = clean(row.barcode);
    if (!barcode) return [{ ...row, reason: 'site_variant_and_barcode_missing' }];
    const count = barcodeCounts.get(barcode) ?? 0;
    if (count === 1) return [];
    return [{ ...row, reason: count === 0 ? 'barcode_missing_from_site' : 'barcode_ambiguous' }];
  });
}

async function zeroListing(row: OrphanMarketplaceListing): Promise<void> {
  const vendorId = clean(row.vendorId);
  if (!vendorId) throw new Error('orphan_marketplace_vendor_missing');
  if (row.channel === 'digikala') {
    if (!Number.isFinite(Number(row.dgkVariantId)))
      throw new Error('orphan_dgk_variant_id_missing');
    await updateDgkVariantStockById(vendorId, Number(row.dgkVariantId), 0);
    return;
  }
  const barcode = clean(row.barcode);
  if (!barcode) throw new Error('orphan_marketplace_barcode_missing');
  if (row.channel === 'snapp') {
    if (!isSnappAutomaticSyncEnabled()) return;
    await snpSyncStock(vendorId, [{ sku: barcode, stock: 0 }]);
  } else await bslVariantUpdate(vendorId, barcode, 0);
}

export async function failCloseMarketplaceChannels(channelNames: string[]): Promise<{
  found: number;
  zeroed: number;
  failed: number;
  skipped: number;
  errors: string[];
}> {
  const wanted = new Set(
    channelNames.filter((name): name is Channel => channels.some((c) => c.channel === name)),
  );
  const selected = channels.filter(({ channel }) => wanted.has(channel));
  const rows = (
    await Promise.all(
      selected.map(async ({ channel, model }) => {
        const listings = await model
          .find(
            { quantity: { $gt: 0 } },
            { vendorId: 1, variantId: 1, barcode: 1, quantity: 1, dgkVariantId: 1 },
          )
          .lean<Listing[]>();
        return listings.map((row) => ({
          ...row,
          channel,
          reason: 'order_ingestion_unavailable',
        }));
      }),
    )
  ).flat();
  const actionableRows = rows.filter(
    (row) => row.channel !== 'snapp' || isSnappAutomaticSyncEnabled(),
  );
  const results = await Promise.allSettled(actionableRows.map(zeroListing));
  const errors = results.flatMap((result, index) =>
    result.status === 'fulfilled'
      ? []
      : [
          `${actionableRows[index].channel}:${clean(actionableRows[index]._id)}:${result.reason instanceof Error ? result.reason.message : String(result.reason)}`,
        ],
  );
  return {
    found: rows.length,
    zeroed: actionableRows.length - errors.length,
    failed: errors.length,
    skipped: rows.length - actionableRows.length,
    errors: errors.slice(0, 20),
  };
}

export async function enforceOrphanMarketplaceFailClosed(
  options: OrphanMarketplaceGuardOptions = {},
): Promise<{
  found: number;
  zeroed: number;
  failed: number;
  skipped: number;
  errors: string[];
  mutationMode: 'observe' | 'apply';
}> {
  const rows = await collectOrphanMarketplaceListings();
  const mutationMode =
    options.apply === true && options.explicitOperatorAction === true ? 'apply' : 'observe';
  // These rows have no safe target: without a barcode or external variant id
  // there is no documented API call that can be addressed correctly. Retrying
  // them every sweep only creates an unbounded error storm (477k+ records in
  // production) and can never repair the mapping.
  const blocked = rows.filter(
    (row) =>
      (row.channel === 'digikala' && !Number.isFinite(Number(row.dgkVariantId))) ||
      (row.channel !== 'digikala' && !clean(row.barcode)),
  );
  const actionable =
    mutationMode === 'apply'
      ? rows.filter(
          (row) =>
            !blocked.includes(row) && (row.channel !== 'snapp' || isSnappAutomaticSyncEnabled()),
        )
      : [];
  if (rows.length && mutationMode === 'observe') {
    logErrorLater({
      level: 'warning',
      category: 'inventory',
      source: 'marketplace.inventory.orphan-observation',
      message: 'لیستینگ بدون نگاشت معتبر فقط مشاهده شد؛ اصلاح خودکار انجام نشد.',
      metadata: { count: rows.length, mutationMode },
    });
  }
  const results = await Promise.allSettled(actionable.map(zeroListing));
  const errors = results.flatMap((result, index) => {
    if (result.status === 'fulfilled') return [];
    const row = actionable[index];
    const message = result.reason instanceof Error ? result.reason.message : String(result.reason);
    logErrorLater({
      level: 'error',
      category: 'inventory',
      source: 'marketplace.inventory.orphan-fail-closed',
      error: result.reason,
      metadata: { channel: row.channel, listingId: clean(row._id), reason: row.reason },
    });
    return [`${row.channel}:${clean(row._id)}:${message}`];
  });
  if (blocked.length && mutationMode === 'apply') {
    logErrorLater({
      level: 'warning',
      category: 'inventory',
      source: 'marketplace.inventory.orphan-fail-closed',
      error: new Error('orphan_marketplace_mapping_unrepairable'),
      metadata: {
        reason: 'missing_target_identifier',
        count: blocked.length,
        sample: blocked.slice(0, 20).map((row) => ({
          channel: row.channel,
          listingId: clean(row._id),
          reason: row.reason,
        })),
      },
    });
  }
  if (rows.length) {
    notifyAdminInventoryAlertLater({
      title: 'لیستینگ بدون کالای معتبر در سایت',
      dedupeKey: `orphan-marketplace-listings:${new Date().toISOString().slice(0, 13)}`,
      payloadSummary: `found=${rows.length} blocked=${blocked.length} failed=${errors.length} mutationMode=${mutationMode}`,
      lines: [
        `لیستینگ مثبت پیدا شده: ${rows.length.toLocaleString('fa-IR')}`,
        `صفرشده: ${(actionable.length - errors.length).toLocaleString('fa-IR')}`,
        `فقط مشاهده‌شده: ${mutationMode === 'observe' ? rows.length.toLocaleString('fa-IR') : '۰'}`,
        `به‌دلیل غیرفعال بودن اتصال خودکار: ${(rows.length - blocked.length - actionable.length).toLocaleString('fa-IR')}`,
        `بدون شناسه قابل اصلاح: ${blocked.length.toLocaleString('fa-IR')}`,
        `ناموفق: ${errors.length.toLocaleString('fa-IR')}`,
        mutationMode === 'observe'
          ? 'این sweep فقط گزارش کرد؛ برای اصلاح، اقدام صریح و read-back اپراتور لازم است.'
          : 'این ردیف‌ها تا ایجاد نگاشت یکتا نباید دوباره موجود شوند.',
      ],
    });
  }
  return {
    found: rows.length,
    zeroed: actionable.length - errors.length,
    failed: mutationMode === 'apply' ? errors.length + blocked.length : 0,
    skipped: rows.length - blocked.length - actionable.length,
    errors: errors.slice(0, 20),
    mutationMode,
  };
}

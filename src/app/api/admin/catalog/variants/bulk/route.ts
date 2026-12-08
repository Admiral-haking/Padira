import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { connectMongoose } from '@/lib/mongoose';
import { jsonError } from '@/lib/http';
import { requirePermission } from '@/lib/auth';
import { mergeSitePrices, patchVariant } from '@/services/catalog/variantsService';
import { resolveSitePrice } from '@/services/catalog/sitePricing';
import { currentSiteKey, SITE_KEYS } from '@/services/settings/siteScope';
import { actorFromUser, logAuditLater, requestContext } from '@/observability/audit-log';
import {
  logVariantChangeFailure,
  logVariantMutations,
} from '@/services/observability/variant-change-log';
import ProductModel from '@/business/model-access/catalog/Product';
import DgkVariantModel from '@/business/model-access/digikala/variants';
import BslVariantModel from '@/business/model-access/basalaam/variants';
import SnapVariantModel from '@/business/model-access/snapp/variants';
import {
  createDgkSmartDiscount,
  getDgkPriceUpdate,
  updateDgkPriceById,
} from '@/services/digikala/price-update';
import { updateDgkActivationById } from '@/services/digikala/veriant-update';
import { applyDgkActivation as applyDgkActivationWithStock } from '@/services/digikala/activation';
import {
  bslVariantDiscountUpdate,
  bslVariantPriceUpdate,
  bslVariantUpdate,
} from '@/services/basalaam/updateVarinat';
import { snpSyncPrice, snpSyncSpecialPrice, snpSyncStock } from '@/services/snapp/sync-stock';
import { assertHolooStockLimit } from '@/services/holoo/stock-limit';
import { resolveMarketplaceStockCeiling } from '@/services/inventory/marketplace-stock-policy';
import { normalizeDateInput, toEnglishDigits } from '@/lib/jalali';
import {
  getInventoryReservations,
  hasSupportedInventoryPrecision,
  INVENTORY_QUANTITY_EPSILON,
  roundInventoryQuantity,
} from '@/lib/inventory-state';
import { TAGS, revalidatePath, revalidateTag } from '@/lib/cache';
import { applyDiscountWithRetry } from '@/services/catalog/discount-propagation';
import * as XLSX from 'xlsx';
import { randomUUID } from 'node:crypto';
import {
  captureBulkMarketplaceSnapshot,
  saveBulkOperation,
} from '@/services/catalog/bulk-variant-operation';
import {
  explainOperationError,
  operationResultState,
} from '@/services/observability/operation-error';
import { PADIRA_EXTERNAL_CATALOG_SYNC_DISABLED, padiraCatalogSyncMessage } from '@/config/padira';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  await requirePermission(req, 'products:read');
  await connectMongoose();
  const ids = (req.nextUrl.searchParams.get('ids') ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean)
    .slice(0, 5000);
  if (!ids.length) return jsonError(400, 'حداقل یک واریانت لازم است');
  const products = await ProductModel.find(
    { 'variants._id': { $in: ids } },
    { title: 1, variants: 1 },
  ).lean();
  const esc = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
  const rows: string[][] = [['شناسه', 'کالا', 'SKU', 'بارکد', 'قیمت', 'تخفیف', 'موجودی', 'فعال']];
  for (const product of products)
    for (const variant of product.variants ?? [])
      if (ids.includes(String(variant._id))) {
        rows.push([
          String(variant._id),
          String(product.title ?? ''),
          String(variant.sku ?? ''),
          String(variant.barcode ?? ''),
          String(variant.price?.amount ?? ''),
          String(variant.offer?.amount ?? ''),
          String(variant.inventory?.quantity ?? ''),
          variant.active === false ? 'غیرفعال' : 'فعال',
        ]);
      }
  if (req.nextUrl.searchParams.get('format') === 'xlsx') {
    const sheet = XLSX.utils.aoa_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, 'bulk-result');
    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
    return new NextResponse(buffer, {
      headers: {
        'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'content-disposition': 'attachment; filename="variant-bulk-export.xlsx"',
      },
    });
  }
  return new NextResponse('\ufeff' + rows.map((row) => row.map(esc).join(',')).join('\r\n'), {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': 'attachment; filename="variant-bulk-export.csv"',
    },
  });
}

/**
 * PATCH /api/admin/catalog/variants/bulk — apply one group edit to many
 * variants. Each variant is processed independently and the response reports
 * exactly how many succeeded / failed, so one bad item never silently drops the
 * rest.
 *
 * Body: { ids, active?, activeTargets?, quantity?, sync?, discount?, price? }
 */
const discountTargetSchema = z.enum(['site', 'dgk', 'snp', 'bsl']);
const siteTargetSchema = z.enum([SITE_KEYS.ghalbDovom, SITE_KEYS.sarayeHamid]);

function normalizeNumericInput(value: unknown) {
  if (value === null || value === undefined || value === '') return undefined;
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  const normalized = toEnglishDigits(String(value))
    .replace(/[,\s٬،]/g, '')
    .trim();
  if (!normalized) return undefined;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : value;
}

const optionalNumber = (schema: z.ZodNumber) =>
  z.preprocess(normalizeNumericInput, schema.optional());

const bodySchema = z.object({
  ids: z
    .array(z.string().trim().min(1))
    .min(1, 'حداقل یک واریانت لازم است')
    .max(10_000, 'حداکثر ۱۰٬۰۰۰ واریانت در هر عملیات مجاز است'),
  active: z.boolean().optional(),
  /**
   * Where the active toggle applies. Defaults to the site variant only.
   * Snapp/Basalam represent sellability through stock, so they are supported
   * here as explicit stock-zero/safe-ceiling mutations too.
   */
  activeTargets: z
    .array(z.enum(['site', 'dgk', 'snp', 'bsl']))
    .min(1)
    .optional(),
  quantity: optionalNumber(
    z
      .number()
      .nonnegative()
      .refine(hasSupportedInventoryPrecision, 'موجودی حداکثر می‌تواند سه رقم اعشار داشته باشد'),
  ),
  stockChangeReason: z.string().trim().max(240).optional(),
  /**
   * Group price edit. mode=set writes `value` as the new price; increase /
   * decrease shift the current price by `value` percent (rounded to roundTo).
   * Applies to the site price and/or pushes the same figure to the linked
   * marketplace rows, per `targets`.
   */
  price: z
    .object({
      targets: z.array(discountTargetSchema).min(1, 'حداقل یک مقصد قیمت لازم است'),
      mode: z.enum(['set', 'increase', 'decrease']).default('set'),
      value: z.preprocess(normalizeNumericInput, z.number().positive('مقدار قیمت معتبر نیست')),
      roundTo: optionalNumber(z.number().int().positive()),
    })
    .optional(),
  sync: z.boolean().optional().default(false),
  vendorTargets: z.record(z.string(), z.array(z.string().trim().min(1))).optional(),
  siteTargets: z.array(siteTargetSchema).optional(),
  dryRun: z.boolean().optional().default(false),
  discount: z
    .object({
      targets: z.array(discountTargetSchema).min(1, 'حداقل یک مقصد تخفیف لازم است'),
      // Zero is an intentional "clear site discount" operation. It is not a
      // marketplace promotion and is rejected below when a marketplace target
      // is selected, instead of being silently treated as a failed discount.
      percent: optionalNumber(z.number().nonnegative().max(99)),
      finalPrice: optionalNumber(z.number().int().nonnegative()),
      roundTo: optionalNumber(z.number().int().positive()),
      label: z.string().trim().max(120).optional(),
      startsAt: z.string().trim().optional(),
      endsAt: z.string().trim().optional(),
    })
    .refine(
      (value) => !(value.percent !== undefined && value.finalPrice !== undefined),
      'درصد تخفیف و قیمت نهایی را هم‌زمان ارسال نکنید',
    )
    .optional(),
  attributePatch: z
    .object({
      key: z.string().trim().min(1).max(80),
      value: z.union([
        z.string().trim().min(1).max(500),
        z.array(z.string().trim().min(1).max(160)).min(1).max(16),
      ]),
    })
    .optional(),
});

type DiscountTarget = z.infer<typeof discountTargetSchema>;

function selectedVendorRows<T extends { vendorId?: string }>(
  rows: T[],
  service: DiscountTarget,
  vendorTargets?: Record<string, string[]>,
) {
  const selected = vendorTargets?.[service];
  // An explicitly supplied empty selection means "no vendor", not "all
  // vendors". Treating [] as all could update an unselected marketplace shop.
  return selected !== undefined
    ? rows.filter((row) => selected.includes(String(row.vendorId)))
    : rows;
}

/**
 * Marketplace bulk edits must be serialized. Sending one request per linked
 * seller at once amplifies rate limits and makes a partial result look like a
 * transport failure for every destination. Each task is still reported on its
 * own, while the queue keeps the upstream request rate predictable.
 */
async function runMarketplaceTasks<
  T extends { account: string; operation: () => Promise<unknown> },
>(
  tasks: T[],
  operation: (
    task: T,
  ) => Promise<{ status: 'applied' | 'failed'; attempts?: number; error?: string }>,
) {
  const results: {
    account: string;
    status: 'applied' | 'failed';
    attempts?: number;
    error?: string;
  }[] = [];
  for (const task of tasks) {
    const result = await operation(task);
    results.push({ account: task.account, ...result });
  }
  return results;
}

function calculateDiscount(
  basePrice: number,
  discount: NonNullable<z.infer<typeof bodySchema>['discount']>,
) {
  if (discount.finalPrice !== undefined) {
    return Math.max(0, Math.floor(discount.finalPrice));
  }

  const percent = Number(discount.percent ?? 0);
  const roundTo = Math.max(1, Number(discount.roundTo ?? 1000) || 1000);
  const rawAmount = (basePrice * percent) / 100;
  const offerAmount = Math.ceil(rawAmount / roundTo) * roundTo;
  return Math.max(0, Math.floor(basePrice - offerAmount));
}

function calculatePriceChange(
  currentPrice: number,
  setPrice: number,
  mode: 'set' | 'increase' | 'decrease',
  value: number,
  roundTo?: number,
) {
  if (mode === 'set') return Math.max(0, Math.floor(setPrice));
  const factor = mode === 'increase' ? 1 + value / 100 : 1 - value / 100;
  const rounding = Math.max(1, Number(roundTo ?? 1000) || 1000);
  return Math.max(0, Math.round((currentPrice * factor) / rounding) * rounding);
}

async function applyMarketplaceDiscount({
  variantId,
  barcode,
  targets,
  finalPrice,
  discount,
  startsAt,
  endsAt,
  vendorTargets,
}: {
  variantId: string;
  barcode?: string;
  targets: DiscountTarget[];
  finalPrice: number;
  discount: NonNullable<z.infer<typeof bodySchema>['discount']>;
  startsAt?: string;
  endsAt?: string;
  vendorTargets?: Record<string, string[]>;
}) {
  const trimmedBarcode = barcode?.trim();
  const or: Record<string, unknown>[] = [{ variantId }];
  if (trimmedBarcode) or.push({ barcode: trimmedBarcode });

  const tasks: { account: string; operation: () => Promise<unknown> }[] = [];
  const missingTargets: string[] = [];

  if (targets.includes('dgk')) {
    let rows = await DgkVariantModel.find(
      { $or: or },
      { vendorId: 1, barcode: 1, dgkVariantId: 1, price: 1, referencePrice: 1 },
    ).lean();
    rows = selectedVendorRows(rows, 'dgk', vendorTargets);
    if (!rows.length) missingTargets.push('دیجی‌کالا / غرفه انتخاب‌شده');
    for (const row of rows) {
      const rowBarcode = String(row.barcode || '').trim();
      if (!row.vendorId || !rowBarcode) continue;
      const marketplaceBase = Number(row.referencePrice ?? row.price ?? 0);
      const marketplaceFinal =
        discount.finalPrice !== undefined
          ? finalPrice
          : calculateDiscount(marketplaceBase, discount);
      if (marketplaceBase > 0 && marketplaceFinal >= marketplaceBase) {
        throw new Error(
          `قیمت تخفیف دیجی‌کالا (${marketplaceFinal.toLocaleString('fa-IR')}) از قیمت پایه (${marketplaceBase.toLocaleString('fa-IR')}) کمتر نیست`,
        );
      }
      tasks.push({
        account: `dgk:${row.vendorId}`,
        operation: row.dgkVariantId
          ? () =>
              createDgkSmartDiscount({
                vendorId: row.vendorId,
                variantId: Number(row.dgkVariantId),
                promotionPrice: marketplaceFinal,
                startedAt: startsAt,
                endAt: endsAt,
              }).then(async (result) => {
                await DgkVariantModel.updateOne(
                  { vendorId: row.vendorId, dgkVariantId: Number(row.dgkVariantId) },
                  { $set: { promotionPrice: result.observedPrice } },
                );
                return result;
              })
          : () =>
              Promise.reject(
                new Error('تخفیف دیجی‌کالا اعمال نشد: شناسه واریانت دیجی‌کالا پیدا نشد'),
              ),
      });
    }
  }

  if (targets.includes('bsl')) {
    let rows = await BslVariantModel.find(
      { $or: or },
      { vendorId: 1, barcode: 1, price: 1 },
    ).lean();
    rows = selectedVendorRows(rows, 'bsl', vendorTargets);
    if (!rows.length) missingTargets.push('باسلام');
    for (const row of rows) {
      const rowBarcode = String(row.barcode || '').trim();
      if (row.vendorId && rowBarcode) {
        const marketplaceBase = Number(row.price ?? 0);
        const marketplaceFinal =
          discount.finalPrice !== undefined
            ? finalPrice
            : calculateDiscount(marketplaceBase, discount);
        if (!row.vendorId || !rowBarcode) {
          missingTargets.push(`باسلام / ${row.vendorId || 'غرفه نامشخص'}`);
          continue;
        }
        tasks.push({
          account: `bsl:${row.vendorId}`,
          operation: () =>
            bslVariantDiscountUpdate(row.vendorId!, rowBarcode, marketplaceFinal, startsAt, endsAt),
        });
      }
    }
  }

  if (targets.includes('snp')) {
    let rows = await SnapVariantModel.find(
      { $or: or },
      { vendorId: 1, barcode: 1, price: 1 },
    ).lean();
    rows = selectedVendorRows(rows, 'snp', vendorTargets);
    if (!rows.length) missingTargets.push('اسنپ‌شاپ');
    for (const row of rows) {
      const rowBarcode = String(row.barcode || '').trim();
      if (row.vendorId && rowBarcode) {
        const marketplaceBase = Number(row.price ?? 0);
        const marketplaceFinal =
          discount.finalPrice !== undefined
            ? finalPrice
            : calculateDiscount(marketplaceBase, discount);
        if (!row.vendorId || !rowBarcode) {
          missingTargets.push(`اسنپ‌شاپ / ${row.vendorId || 'غرفه نامشخص'}`);
          continue;
        }
        tasks.push({
          account: `snp:${row.vendorId}`,
          operation: () =>
            snpSyncSpecialPrice(row.vendorId!, [
              {
                sku: rowBarcode,
                special_price: marketplaceFinal,
                special_price_start_at: startsAt,
                special_price_end_at: endsAt,
              },
            ]),
        });
      }
    }
  }

  if (missingTargets.length) {
    throw new Error(`اتصال قابل‌ارسال برای ${missingTargets.join('، ')} پیدا نشد`);
  }
  if (!tasks.length) throw new Error('هیچ اتصال قابل‌ارسالی برای این واریانت پیدا نشد');
  return runMarketplaceTasks(tasks, async (task) => {
    const result = await applyDiscountWithRetry(task.operation);
    return {
      status: result.status,
      attempts: result.attempts,
      ...(result.status === 'failed'
        ? {
            error:
              result.error instanceof Error ? result.error.message : 'marketplace_discount_failed',
          }
        : {}),
    };
  });
}

/** Push one regular (non-discount) price to every linked row of the chosen marketplaces. */
async function applyMarketplacePrice({
  variantId,
  barcode,
  targets,
  price,
  mode,
  value,
  roundTo,
  vendorTargets,
}: {
  variantId: string;
  barcode?: string;
  targets: DiscountTarget[];
  price: number;
  mode: 'set' | 'increase' | 'decrease';
  value: number;
  roundTo?: number;
  vendorTargets?: Record<string, string[]>;
}) {
  const trimmedBarcode = barcode?.trim();
  const or: Record<string, unknown>[] = [{ variantId }];
  if (trimmedBarcode) or.push({ barcode: trimmedBarcode });

  const tasks: { account: string; operation: () => Promise<unknown> }[] = [];
  const missingTargets: string[] = [];

  if (targets.includes('dgk')) {
    let rows = await DgkVariantModel.find(
      { $or: or },
      { vendorId: 1, barcode: 1, dgkVariantId: 1, price: 1, referencePrice: 1 },
    ).lean();
    rows = selectedVendorRows(rows, 'dgk', vendorTargets);
    if (!rows.length) missingTargets.push('دیجی‌کالا / غرفه انتخاب‌شده');
    for (const row of rows) {
      const rowBarcode = String(row.barcode || '').trim();
      if (!row.vendorId) continue;
      const current = Math.max(0, Number(row.price ?? row.referencePrice ?? 0) || 0);
      const targetPrice = calculatePriceChange(current, price, mode, value, roundTo);
      tasks.push({
        account: `dgk:${row.vendorId}`,
        operation: () =>
          row.dgkVariantId
            ? updateDgkPriceById(row.vendorId, Number(row.dgkVariantId), targetPrice)
            : rowBarcode
              ? getDgkPriceUpdate(row.vendorId, rowBarcode, targetPrice)
              : Promise.resolve(),
      });
    }
  }

  if (targets.includes('bsl')) {
    let rows = await BslVariantModel.find(
      { $or: or },
      { vendorId: 1, barcode: 1, price: 1 },
    ).lean();
    rows = selectedVendorRows(rows, 'bsl', vendorTargets);
    if (!rows.length) missingTargets.push('باسلام');
    for (const row of rows) {
      const rowBarcode = String(row.barcode || '').trim();
      if (row.vendorId && rowBarcode) {
        const targetPrice = calculatePriceChange(
          Number(row.price ?? 0),
          price,
          mode,
          value,
          roundTo,
        );
        tasks.push({
          account: `bsl:${row.vendorId}`,
          operation: () => bslVariantPriceUpdate(row.vendorId, rowBarcode, targetPrice),
        });
      }
    }
  }

  if (targets.includes('snp')) {
    let rows = await SnapVariantModel.find(
      { $or: or },
      { vendorId: 1, barcode: 1, price: 1 },
    ).lean();
    rows = selectedVendorRows(rows, 'snp', vendorTargets);
    if (!rows.length) missingTargets.push('اسنپ‌شاپ');
    for (const row of rows) {
      const rowBarcode = String(row.barcode || '').trim();
      if (row.vendorId && rowBarcode) {
        const targetPrice = calculatePriceChange(
          Number(row.price ?? 0),
          price,
          mode,
          value,
          roundTo,
        );
        tasks.push({
          account: `snp:${row.vendorId}`,
          operation: () => snpSyncPrice(row.vendorId, [{ sku: rowBarcode, price: targetPrice }]),
        });
      }
    }
  }

  if (missingTargets.length) {
    throw new Error(`اتصال قابل‌ارسال برای ${missingTargets.join('، ')} پیدا نشد`);
  }
  if (!tasks.length) throw new Error('هیچ اتصال قابل‌ارسالی برای این واریانت پیدا نشد');
  return runMarketplaceTasks(tasks, async (task) => {
    try {
      await task.operation();
      return { status: 'applied' };
    } catch (reason) {
      return {
        status: 'failed',
        error: reason instanceof Error ? reason.message : 'marketplace_price_failed',
      };
    }
  });
}

/** Toggle Digikala activation for every linked row of the variant. */
async function applyDgkActivation({
  variantId,
  barcode,
  active,
}: {
  variantId: string;
  barcode?: string;
  active: boolean;
}) {
  const trimmedBarcode = barcode?.trim();
  const or: Record<string, unknown>[] = [{ variantId }];
  if (trimmedBarcode) or.push({ barcode: trimmedBarcode });
  const rows = await DgkVariantModel.find({ $or: or }, { vendorId: 1, dgkVariantId: 1 }).lean();
  const tasks = rows
    .filter((row) => row.vendorId && row.dgkVariantId)
    .map(
      (row) => () =>
        // The catalog drives activation from the site's own active flag, so the
        // Digikala listing must not be flipped on its own: push the safe stock
        // first and zero it again when switching off.
        applyDgkActivationWithStock({
          vendorId: String(row.vendorId),
          dgkVariantId: Number(row.dgkVariantId),
          active,
          enforcePolicy: false,
        }),
    );
  if (!tasks.length) return;
  for (const task of tasks) {
    try {
      await task();
    } catch (error) {
      throw error instanceof Error ? error : new Error('dgk_activation_failed');
    }
  }
}

/**
 * Snapp and Basalam do not have the Digikala activation endpoint. In their
 * adapters, a zero stock is the provider-supported way to stop selling and a
 * positive, reservation-aware site ceiling is the way to make a linked row
 * sellable again. Keep this explicit in the bulk path; otherwise selecting a
 * platform in the editor only changed the local product and silently skipped
 * the marketplace rows.
 */
async function applyNonDgkActivation({
  variantId,
  barcode,
  active,
  targets,
  vendorTargets,
}: {
  variantId: string;
  barcode?: string;
  active: boolean;
  targets: Array<'snp' | 'bsl'>;
  vendorTargets?: Record<string, string[]>;
}) {
  const trimmedBarcode = barcode?.trim();
  const lookup: Record<string, unknown> = {
    $or: [{ variantId }, ...(trimmedBarcode ? [{ barcode: trimmedBarcode }] : [])],
  };
  const safeStock = active
    ? await (async () => {
        const site = await resolveMarketplaceStockCeiling({ variantId });
        if (site.ceiling <= 0) {
          throw new Error('این تنوع موجودی امن برای فعال‌سازی در مارکت‌پلیس ندارد.');
        }
        return site.ceiling;
      })()
    : 0;

  for (const service of targets) {
    const rows =
      service === 'bsl'
        ? await BslVariantModel.find(lookup, { vendorId: 1, barcode: 1 }).lean()
        : await SnapVariantModel.find(lookup, { vendorId: 1, barcode: 1 }).lean();
    const selectedVendors = vendorTargets?.[service];
    const filteredRows =
      selectedVendors === undefined
        ? rows
        : rows.filter((row) => selectedVendors.includes(String(row.vendorId)));
    if (!filteredRows.length) {
      throw new Error(
        `اتصال ${service === 'bsl' ? 'باسلام' : 'اسنپ‌شاپ'} برای این واریانت پیدا نشد`,
      );
    }
    for (const row of filteredRows) {
      const rowVendorId = String(row.vendorId ?? '').trim();
      const rowBarcode = String(row.barcode ?? '').trim();
      if (!rowVendorId || !rowBarcode) {
        throw new Error(
          `نگاشت ${service === 'bsl' ? 'باسلام' : 'اسنپ‌شاپ'} برای این واریانت ناقص است`,
        );
      }
      await assertHolooStockLimit(rowBarcode, safeStock);
      if (service === 'bsl') {
        await bslVariantUpdate(rowVendorId, rowBarcode, safeStock);
      } else {
        await snpSyncStock(rowVendorId, [{ sku: rowBarcode, stock: safeStock }]);
      }
    }
  }
}

export async function PATCH(req: NextRequest): Promise<NextResponse> {
  const actor = await requirePermission(req, 'products:write');

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return jsonError(400, 'بدنه نامعتبر است');
  }
  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success)
    return jsonError(400, parsed.error.issues[0]?.message || 'درخواست نامعتبر است');

  const {
    ids: parsedIds,
    active,
    activeTargets,
    quantity,
    stockChangeReason,
    sync,
    discount,
    attributePatch,
    price,
    dryRun,
    vendorTargets,
    siteTargets,
  } = parsed.data;
  const requestedExternalTargets = [
    ...(activeTargets ?? []),
    ...(price?.targets ?? []),
    ...(discount?.targets ?? []),
  ].some((target) => target !== 'site');
  const requestedExternalVendorScope = Object.keys(vendorTargets ?? {}).some((target) =>
    ['dgk', 'snp', 'bsl'].includes(target),
  );
  if (
    PADIRA_EXTERNAL_CATALOG_SYNC_DISABLED &&
    (sync || requestedExternalTargets || requestedExternalVendorScope)
  ) {
    return jsonError(409, padiraCatalogSyncMessage());
  }
  // A repeated id must never receive the same stock, price, or discount twice
  // in one request. The UI already uses a Set, but the API must enforce this
  // invariant for direct callers and retries too.
  const ids = Array.from(new Set(parsedIds));
  if (
    active === undefined &&
    quantity === undefined &&
    discount === undefined &&
    price === undefined &&
    attributePatch === undefined
  ) {
    return jsonError(400, 'هیچ تغییری مشخص نشده است');
  }
  if (discount && discount.percent === undefined && discount.finalPrice === undefined) {
    return jsonError(400, 'درصد تخفیف یا قیمت نهایی لازم است');
  }
  if (discount?.percent === 0 && discount.targets.some((target) => target !== 'site')) {
    return jsonError(
      400,
      'پاک‌کردن تخفیف فقط برای سایت پشتیبانی می‌شود؛ مقصد مارکت‌پلیس را جدا کنید',
    );
  }
  if (price && price.mode === 'decrease' && price.value >= 100) {
    return jsonError(400, 'درصد کاهش قیمت باید کمتر از ۱۰۰ باشد');
  }
  if (price && price.mode === 'increase' && price.value > 900) {
    return jsonError(400, 'درصد افزایش قیمت بیش از حد مجاز است');
  }
  // A dry-run only validates the requested quantity; the audit reason is
  // required for the real mutation and is collected by the client at apply
  // time. Blocking it here made quantity previews impossible.
  if (quantity !== undefined && !stockChangeReason?.trim() && !dryRun) {
    return jsonError(400, 'برای تغییر دستی موجودی، ثبت دلیل الزامی است');
  }
  const resolvedActiveTargets = activeTargets ?? ['site'];
  if (
    siteTargets?.length === 0 &&
    (discount?.targets.includes('site') || price?.targets.includes('site'))
  ) {
    return jsonError(400, 'حداقل یک سایت را برای اعمال تغییر سایت انتخاب کنید');
  }

  const discountStartsAt = normalizeDateInput(discount?.startsAt);
  const discountEndsAt = normalizeDateInput(discount?.endsAt);
  if (discount?.startsAt && !discountStartsAt) return jsonError(400, 'تاریخ شروع معتبر نیست');
  if (discount?.endsAt && !discountEndsAt) return jsonError(400, 'تاریخ پایان معتبر نیست');
  if (discount && discount.targets.includes('dgk') && (!discountStartsAt || !discountEndsAt)) {
    return jsonError(400, 'دیجی‌کالا برای تخفیف هوشمند تاریخ شروع و پایان را الزامی می‌داند');
  }
  if (discountStartsAt && discountEndsAt && discountStartsAt >= discountEndsAt) {
    return jsonError(400, 'تاریخ شروع باید قبل از پایان باشد');
  }

  await connectMongoose();

  const updates: { active?: boolean; quantity?: number; stockChangeReason?: string } = {};
  if (active !== undefined && resolvedActiveTargets.includes('site')) updates.active = active;
  if (quantity !== undefined) updates.quantity = Math.max(0, quantity); // never negative
  if (quantity !== undefined) updates.stockChangeReason = stockChangeReason?.trim();

  let succeeded = 0;
  let partial = 0;
  // Track mutations that completed before a later destination failed. A
  // partial result is not limited to discounts: site prices, marketplace
  // prices, activation, and stock can all be applied independently.
  const mutatedBeforeFailure = new Set<string>();
  const failed: { id: string; error: string }[] = [];
  const discountStatuses: {
    variantId: string;
    account: string;
    status: string;
    attempts: number;
    error?: string;
  }[] = [];
  const priceStatuses: { variantId: string; account: string; status: string; error?: string }[] =
    [];
  const preview: {
    id: string;
    title?: string;
    status: 'ready' | 'skipped';
    reason?: string;
    before: Record<string, unknown>;
    after: Record<string, unknown>;
  }[] = [];
  const operationId = randomUUID();
  const snapshots: { variantId: string; variant: unknown; marketplaceSnapshots?: unknown[] }[] = [];
  for (const id of ids) {
    try {
      const beforeProduct = await ProductModel.findOne(
        { 'variants._id': id },
        { title: 1, slug: 1, variants: 1 },
      ).lean();
      const beforeVariant = beforeProduct?.variants?.find(
        (item) => String(item._id) === String(id),
      );
      if (!dryRun && beforeVariant) {
        const marketplaceTargets = Array.from(
          new Set([...(price?.targets ?? []), ...(discount?.targets ?? [])]),
        );
        snapshots.push({
          variantId: id,
          variant: JSON.parse(JSON.stringify(beforeVariant)),
          marketplaceSnapshots: marketplaceTargets.length
            ? await captureBulkMarketplaceSnapshot(
                id,
                beforeVariant.barcode || beforeVariant.sku,
                marketplaceTargets,
                vendorTargets,
              )
            : [],
        });
      }
      if (dryRun) {
        if (!beforeProduct || !beforeVariant) {
          preview.push({
            id,
            status: 'skipped',
            reason: 'واریانت پیدا نشد یا حذف شده است',
            before: {},
            after: {},
          });
          continue;
        }
        const resolved = resolveSitePrice(beforeVariant, currentSiteKey());
        const currentPrice = Math.max(0, Number(resolved.amount ?? 0) || 0);
        let nextPrice: number | undefined;
        if (price) {
          const roundTo = Math.max(1, Number(price.roundTo ?? 1000) || 1000);
          nextPrice =
            price.mode === 'set'
              ? Math.max(0, Math.floor(price.value))
              : Math.max(
                  0,
                  Math.round(
                    (currentPrice *
                      (price.mode === 'increase' ? 1 + price.value / 100 : 1 - price.value / 100)) /
                      roundTo,
                  ) * roundTo,
                );
        }
        const previewPrice =
          nextPrice !== undefined && price?.targets.includes('site') ? nextPrice : currentPrice;
        const selectedPreviewSites = siteTargets?.length ? siteTargets : [currentSiteKey()];
        const previewSitePrices = selectedPreviewSites.map((site) => {
          const siteResolved = resolveSitePrice(beforeVariant, site);
          const siteBase = Math.max(0, Number(siteResolved.amount ?? 0) || 0);
          const siteNext =
            price?.targets.includes('site') && price
              ? price.mode === 'set'
                ? Math.max(0, Math.floor(price.value))
                : Math.max(
                    0,
                    Math.round(
                      (siteBase *
                        (price.mode === 'increase'
                          ? 1 + price.value / 100
                          : 1 - price.value / 100)) /
                        Math.max(1, Number(price.roundTo ?? 1000) || 1000),
                    ) * Math.max(1, Number(price.roundTo ?? 1000) || 1000),
                  )
              : siteBase;
          return {
            site,
            basePrice: siteBase,
            price: siteNext,
            ...(discount && discount.targets.includes('site')
              ? {
                  finalPrice: calculateDiscount(siteNext, discount),
                  discountAmount: Math.max(0, siteNext - calculateDiscount(siteNext, discount)),
                }
              : {}),
          };
        });
        const previewReasons: string[] = [];
        if (quantity !== undefined) {
          const reservations = getInventoryReservations(beforeVariant.inventory);
          const reservedTotal = roundInventoryQuantity(
            (reservations.site ?? 0) +
              (reservations.digikala ?? 0) +
              (reservations.snapp ?? 0) +
              (reservations.basalaam ?? 0),
          );
          if (quantity + INVENTORY_QUANTITY_EPSILON < reservedTotal) {
            previewReasons.push(
              `موجودی اصلی نمی‌تواند کمتر از مجموع رزرو فعال (${reservedTotal.toLocaleString('fa-IR')}) باشد`,
            );
          }
        }
        if (discount && discount.targets.includes('site')) {
          const clearingSiteDiscount =
            discount.percent === 0 && discount.targets.every((target) => target === 'site');
          if (
            previewSitePrices.some(
              (item) =>
                (item.finalPrice ?? 0) <= 0 ||
                ((item.finalPrice ?? 0) >= item.price && !clearingSiteDiscount),
            )
          ) {
            previewReasons.push('قیمت نهایی تخفیف باید بیشتر از صفر و کمتر از قیمت پایه باشد');
          }
        }
        const lookup = {
          $or: [
            { variantId: id },
            ...(beforeVariant.barcode ? [{ barcode: beforeVariant.barcode }] : []),
          ],
        };
        if (price?.targets.includes('dgk') || discount?.targets.includes('dgk')) {
          if (!(await DgkVariantModel.exists(lookup)))
            previewReasons.push('اتصال دیجی‌کالا پیدا نشد');
        }
        if (price?.targets.includes('snp') || discount?.targets.includes('snp')) {
          if (!(await SnapVariantModel.exists(lookup)))
            previewReasons.push('اتصال اسنپ‌شاپ پیدا نشد');
        }
        if (price?.targets.includes('bsl') || discount?.targets.includes('bsl')) {
          if (!(await BslVariantModel.exists(lookup))) previewReasons.push('اتصال باسلام پیدا نشد');
        }
        const marketplaceActiveTargets = resolvedActiveTargets.filter(
          (target): target is 'snp' | 'bsl' => target === 'snp' || target === 'bsl',
        );
        for (const target of marketplaceActiveTargets) {
          const connected =
            target === 'bsl'
              ? await BslVariantModel.exists(lookup)
              : await SnapVariantModel.exists(lookup);
          if (!connected) {
            previewReasons.push(
              `اتصال ${target === 'bsl' ? 'باسلام' : 'اسنپ‌شاپ'} برای تغییر وضعیت پیدا نشد`,
            );
          }
        }
        if (active === true && marketplaceActiveTargets.length) {
          try {
            const site = await resolveMarketplaceStockCeiling({ variantId: id });
            if (site.ceiling <= 0) {
              previewReasons.push('موجودی امن سایت برای فعال‌سازی مارکت‌پلیس صفر است');
            }
          } catch (error) {
            previewReasons.push(
              error instanceof Error
                ? error.message
                : 'بررسی موجودی امن سایت برای فعال‌سازی ناموفق بود',
            );
          }
        }
        preview.push({
          id,
          title: beforeProduct.title,
          status: previewReasons.length ? 'skipped' : 'ready',
          ...(previewReasons.length ? { reason: previewReasons.join('؛ ') } : {}),
          before: {
            active: beforeVariant.active,
            quantity: beforeVariant.inventory?.quantity,
            price: currentPrice,
          },
          after: {
            ...(active !== undefined ? { active } : {}),
            ...(quantity !== undefined ? { quantity } : {}),
            ...(nextPrice !== undefined ? { price: nextPrice } : {}),
            sitePrices: previewSitePrices,
            ...(discount && discount.targets.includes('site')
              ? {
                  discount: {
                    finalPrice: calculateDiscount(previewPrice, discount),
                    percent: discount.percent,
                    targets: discount.targets,
                  },
                }
              : {}),
          },
        });
        continue;
      }
      const res =
        Object.keys(updates).length > 0 || attributePatch
          ? await patchVariant(
              {
                variantId: id,
                updates: {
                  ...updates,
                  ...(attributePatch
                    ? {
                        attributeValues: (() => {
                          const values = Array.isArray(beforeVariant?.attributeValues)
                            ? beforeVariant.attributeValues
                            : [];
                          const next = values.map((entry) => ({ ...entry }));
                          const index = next.findIndex((entry) => entry.key === attributePatch.key);
                          if (index >= 0)
                            next[index] = { key: attributePatch.key, value: attributePatch.value };
                          else next.push(attributePatch);
                          return next;
                        })(),
                      }
                    : {}),
                },
              },
              sync,
            )
          : null;
      if (res?.product) mutatedBeforeFailure.add(id);

      if (active !== undefined && resolvedActiveTargets.includes('dgk')) {
        await applyDgkActivation({
          variantId: id,
          barcode: beforeVariant?.barcode || beforeVariant?.sku,
          active,
        });
        mutatedBeforeFailure.add(id);
      }

      const nonDgkActiveTargets = resolvedActiveTargets.filter(
        (target): target is 'snp' | 'bsl' => target === 'snp' || target === 'bsl',
      );
      if (active !== undefined && nonDgkActiveTargets.length) {
        await applyNonDgkActivation({
          variantId: id,
          barcode: beforeVariant?.barcode || beforeVariant?.sku,
          active,
          targets: nonDgkActiveTargets,
          vendorTargets,
        });
        mutatedBeforeFailure.add(id);
      }

      if (price) {
        if (!beforeVariant) {
          failed.push({ id, error: 'یافت نشد' });
          continue;
        }
        // Percentage shifts are relative to what THIS storefront currently sells
        // at, not the shared base — otherwise a +10% on پادیرا would be
        // computed from پادیرا's number.
        const selectedSites = siteTargets?.length ? siteTargets : [currentSiteKey()];
        const siteKey = selectedSites[0];
        const resolved = resolveSitePrice(beforeVariant, siteKey);
        const basePrice = Math.max(0, Number(resolved.amount ?? 0) || 0);
        const roundTo = Math.max(1, Number(price.roundTo ?? 1000) || 1000);
        let nextPrice: number;
        if (price.mode === 'set') {
          nextPrice = Math.max(0, Math.floor(price.value));
        } else {
          const factor = price.mode === 'increase' ? 1 + price.value / 100 : 1 - price.value / 100;
          nextPrice = Math.max(0, Math.round((basePrice * factor) / roundTo) * roundTo);
        }

        if (price.targets.includes('site')) {
          for (const targetSite of selectedSites) {
            const targetResolved = resolveSitePrice(beforeVariant, targetSite);
            const targetBase = Math.max(0, Number(targetResolved.amount ?? 0) || 0);
            const targetNext =
              price.mode === 'set'
                ? nextPrice
                : Math.max(
                    0,
                    Math.round(
                      (targetBase *
                        (price.mode === 'increase'
                          ? 1 + price.value / 100
                          : 1 - price.value / 100)) /
                        roundTo,
                    ) * roundTo,
                  );
            const targetPrices = mergeSitePrices(
              beforeVariant.sitePrices,
              { [targetSite]: { amount: targetNext } },
              {
                amount: targetBase,
                costPrice: beforeVariant.price?.costPrice,
                offer: targetResolved.offer,
              },
            );
            await ProductModel.updateOne(
              { 'variants._id': id },
              { $set: { 'variants.$.sitePrices': targetPrices } },
              { runValidators: true },
            );
            mutatedBeforeFailure.add(id);
          }
        }
        const marketplacePriceTargets = price.targets.filter((target) => target !== 'site');
        if (marketplacePriceTargets.length) {
          const statuses = await applyMarketplacePrice({
            variantId: id,
            barcode: beforeVariant.barcode || beforeVariant.sku,
            targets: marketplacePriceTargets,
            price: nextPrice,
            mode: price.mode,
            value: price.value,
            roundTo: price.roundTo,
            vendorTargets,
          });
          priceStatuses.push(...statuses.map((status) => ({ variantId: id, ...status })));
          if (statuses.some((status) => status.status === 'applied')) mutatedBeforeFailure.add(id);
          const failedDestinations = statuses.filter((status) => status.status === 'failed');
          if (failedDestinations.length) {
            throw new Error(
              `اعمال قیمت در ${failedDestinations.map((item) => `${item.account}: ${explainOperationError(item.error || 'خطا')}`).join('؛ ')} ناموفق بود`,
            );
          }
        }
      }

      if (discount) {
        const product = await ProductModel.findOne(
          { 'variants._id': id },
          { variants: 1, slug: 1 },
        ).exec();
        const variant = product?.variants.find((item) => String(item._id) === String(id));
        if (!product || !variant) {
          failed.push({ id, error: 'یافت نشد' });
          continue;
        }

        // Discount off THIS storefront's price. Marketplace targets below still
        // work from the base price, which is what those channels are fed.
        const selectedSites = siteTargets?.length ? siteTargets : [currentSiteKey()];
        const discountSiteKey = selectedSites[0];
        const resolvedForDiscount = resolveSitePrice(variant, discountSiteKey);
        const basePrice = Math.max(0, Number(resolvedForDiscount.amount ?? 0) || 0);
        const finalPrice = calculateDiscount(basePrice, discount);
        if (finalPrice <= 0) {
          failed.push({ id, error: 'قیمت تخفیف باید بزرگ‌تر از صفر باشد' });
          continue;
        }
        const clearingSiteDiscount =
          discount.percent === 0 && discount.targets.every((target) => target === 'site');
        if (finalPrice >= basePrice && !clearingSiteDiscount) {
          failed.push({ id, error: 'قیمت تخفیف باید کمتر از قیمت اصلی باشد' });
          continue;
        }

        if (discount.targets.includes('site')) {
          for (const targetSite of selectedSites) {
            const targetBase = Math.max(
              0,
              Number(resolveSitePrice(variant, targetSite).amount ?? 0) || 0,
            );
            const targetFinal = calculateDiscount(targetBase, discount);
            if (
              targetFinal <= 0 ||
              targetFinal > targetBase ||
              (!clearingSiteDiscount && targetFinal >= targetBase)
            ) {
              throw new Error(
                `قیمت تخفیف برای ${targetSite} باید بیشتر از صفر و کمتر از قیمت پایه باشد`,
              );
            }
            const nextOffer = {
              amount: Math.max(0, targetBase - targetFinal),
              ...(discountStartsAt ? { startsAt: new Date(discountStartsAt) } : {}),
              ...(discountEndsAt ? { endsAt: new Date(discountEndsAt) } : {}),
              ...(discount.label ? { label: discount.label } : {}),
            };
            // Store it on this site's own entry so the other storefront's campaign
            // (or lack of one) is untouched.
            const nextSitePrices = mergeSitePrices(
              variant.sitePrices,
              { [targetSite]: {} },
              {
                amount: targetBase,
                costPrice: variant.price?.costPrice,
                offer: resolvedForDiscount.offer,
              },
            ).map((entry) =>
              entry.site === targetSite
                ? {
                    ...entry,
                    offer: { ...nextOffer, amount: Math.max(0, targetBase - targetFinal) },
                  }
                : entry,
            );
            const writeResult = await ProductModel.updateOne(
              { 'variants._id': id },
              { $set: { 'variants.$.sitePrices': nextSitePrices } },
              { runValidators: true },
            );
            if (!writeResult.matchedCount) {
              throw new Error(`ذخیره تخفیف سایت برای ${id} انجام نشد`);
            }
            const persisted = await ProductModel.findOne({ 'variants._id': id }).lean();
            const persistedVariant = persisted?.variants?.find(
              (entry: { _id?: unknown }) => String(entry._id) === String(id),
            );
            const persistedEntry = persistedVariant?.sitePrices?.find(
              (entry: { site?: string }) => entry.site === targetSite,
            );
            const expectedOffer = Math.max(0, targetBase - targetFinal);
            if (Number(persistedEntry?.offer?.amount ?? -1) !== expectedOffer) {
              throw new Error(`read-back تخفیف سایت برای ${id}/${targetSite} ناموفق بود`);
            }
            mutatedBeforeFailure.add(id);
          }
        }

        const marketplaceTargets = discount.targets.filter((target) => target !== 'site');
        if (marketplaceTargets.length) {
          const statuses = await applyMarketplaceDiscount({
            variantId: id,
            barcode: variant.barcode || variant.sku,
            targets: marketplaceTargets,
            finalPrice,
            startsAt: discountStartsAt,
            endsAt: discountEndsAt,
            discount,
            vendorTargets,
          });
          const variantStatuses = statuses.map((status) => ({
            variantId: id,
            ...status,
            attempts: status.attempts ?? 1,
          }));
          discountStatuses.push(...variantStatuses);
          if (variantStatuses.some((status) => status.status === 'applied'))
            mutatedBeforeFailure.add(id);
          const failedDestinations = variantStatuses
            .filter((status) => status.status === 'failed')
            .map((status) => `${status.account}: ${status.error || 'marketplace_discount_failed'}`);
          if (failedDestinations.length) {
            throw new Error(
              `اعمال تخفیف در ${failedDestinations.map((item) => explainOperationError(item)).join('؛ ')} ناموفق بود`,
            );
          }
        }

        const afterProduct =
          res?.product ??
          (await ProductModel.findOne(
            { 'variants._id': id },
            { title: 1, slug: 1, variants: 1 },
          ).lean());
        logVariantMutations({
          req,
          actor: actorFromUser(actor),
          beforeProduct,
          afterProduct,
          source: 'catalog.variant.bulk',
          metadata: {
            mode: 'bulk',
            sync,
            updates,
            discount: {
              targets: discount.targets,
              percent: discount.percent,
              finalPrice,
              startsAt: discountStartsAt,
              endsAt: discountEndsAt,
              label: discount.label,
            },
          },
        });
      } else if (beforeProduct && (res?.product || price)) {
        const afterProduct =
          res?.product ??
          (await ProductModel.findOne(
            { 'variants._id': id },
            { title: 1, slug: 1, variants: 1 },
          ).lean());
        logVariantMutations({
          req,
          actor: actorFromUser(actor),
          beforeProduct,
          afterProduct,
          source: 'catalog.variant.bulk',
          metadata: {
            mode: 'bulk',
            sync,
            updates,
            ...(price ? { price } : {}),
          },
        });
      }

      succeeded += 1;
    } catch (err) {
      if (mutatedBeforeFailure.has(id)) {
        partial += 1;
      }
      logVariantChangeFailure({
        req,
        actorId: actor?._id ? String(actor._id) : undefined,
        source: 'catalog.variant.bulk.failed',
        error: err,
        metadata: { variantId: id, sync, updates, discount, price, activeTargets },
      });
      failed.push({ id, error: explainOperationError(err) });
    }
  }

  if (succeeded > 0) {
    // Bulk discount writes bypass patchVariant because marketplace mutations
    // must happen in the same per-variant operation. Invalidate storefront
    // product/list caches explicitly so the database write cannot remain only
    // visible to the admin response.
    revalidateTag(TAGS.PRODUCT_LIST);
    revalidateTag(TAGS.CATALOG);
    revalidateTag(TAGS.OFFERS);
    revalidatePath('/');
  }

  logAuditLater({
    action: 'update',
    entity: 'variant',
    summary: `ویرایش گروهی ${succeeded} تنوع محصول`,
    actor: {
      id: req.headers.get('x-user-id') ?? undefined,
      phone: req.headers.get('x-user-phone') ?? undefined,
      roles: req.headers.get('x-user-roles')?.split(',').filter(Boolean) ?? [],
    },
    changes: [
      ...Object.entries(updates).map(([field, after]) => ({ field, after })),
      ...(active !== undefined && resolvedActiveTargets.includes('dgk')
        ? [{ field: 'dgkActive', after: active }]
        : []),
      ...(price
        ? [
            {
              field: 'price',
              after: {
                targets: price.targets,
                mode: price.mode,
                value: price.value,
                roundTo: price.roundTo,
              },
            },
          ]
        : []),
      ...(discount
        ? [
            {
              field: 'discount',
              after: {
                targets: discount.targets,
                percent: discount.percent,
                finalPrice: discount.finalPrice,
                startsAt: discountStartsAt,
                endsAt: discountEndsAt,
              },
            },
          ]
        : []),
    ],
    severity: 'high',
    metadata: { ids, sync, succeeded, failed, discountStatuses },
    ...requestContext(req),
  });

  if (dryRun) return NextResponse.json({ ok: true, dryRun: true, total: ids.length, preview });
  if (snapshots.length && succeeded > 0) {
    await saveBulkOperation({
      operationId,
      snapshots,
      createdBy: req.headers.get('x-user-id') ?? undefined,
    });
  }
  return NextResponse.json(
    {
      ok: failed.length === 0,
      total: ids.length,
      succeeded,
      partial,
      failed,
      discountStatuses,
      priceStatuses,
      destinationSummary: {
        discount: operationResultState(discountStatuses),
        price: operationResultState(priceStatuses),
      },
      ...(snapshots.length && succeeded > 0 ? { operationId } : {}),
    },
    { status: failed.length ? 207 : 200 },
  );
}

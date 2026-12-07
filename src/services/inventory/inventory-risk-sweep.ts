import ProductModel from '@/models/catalog/Product';
import {
  computeExpectedInventoryMongoExpression,
  INVENTORY_DECIMAL_PLACES,
  INVENTORY_QUANTITY_EPSILON,
} from '@/lib/inventory-state';
import { logErrorLater } from '@/observability/error-log';
import { notifyAdminInventoryAlertLater } from '@/services/notifications/admin-inventory-alert';
import { applyDeepseekOversellGuard } from './deepseek-oversell-guard';

const DEFAULT_INTERVAL_MS = 60 * 1000;
const DEFAULT_LIMIT = 12;

type SweepState = typeof globalThis & {
  __inventoryRiskSweepLastRun?: number;
};

const state = globalThis as SweepState;

export type InventoryRiskSweepRow = {
  _id: unknown;
  title?: string;
  slug?: string;
  variantId: unknown;
  sku?: string;
  barcode?: string;
  quantity: number;
  baseQuantity: number;
  reservedTotal: number;
  expectedAvailable: number;
  overReservedBy: number;
  riskScore: number;
  lastStockChangeAt?: Date;
  inventoryVersion?: number;
  frozen?: boolean;
  frozenAt?: Date;
  frozenReason?: string;
};

export type InventoryRiskSweepResult = {
  total: number;
  critical: number;
  warning: number;
  rows: InventoryRiskSweepRow[];
};

function envNumber(name: string, fallback: number, max: number): number {
  const parsed = Number(process.env[name]);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.min(Math.floor(parsed), max);
}

function intervalMs() {
  return envNumber('INVENTORY_RISK_SWEEP_INTERVAL_MINUTES', 1, 24 * 60) * 60_000;
}

export async function runInventoryRiskSweepIfDue(): Promise<void> {
  if (process.env.INVENTORY_RISK_SWEEP_ENABLED === 'false') return;
  const now = Date.now();
  const last = state.__inventoryRiskSweepLastRun ?? 0;
  const dueMs = intervalMs() || DEFAULT_INTERVAL_MS;
  if (now - last < dueMs) return;
  state.__inventoryRiskSweepLastRun = now;
  await runInventoryRiskSweep();
}

export async function collectOpenInventoryRiskRows(limit = DEFAULT_LIMIT) {
  return ProductModel.aggregate<InventoryRiskSweepRow>([
    { $match: { 'variants.0': { $exists: true } } },
    { $unwind: '$variants' },
    {
      $project: {
        title: 1,
        slug: 1,
        variantId: '$variants._id',
        sku: '$variants.sku',
        barcode: '$variants.barcode',
        quantity: { $ifNull: ['$variants.inventory.quantity', 0] },
        baseQuantity: {
          $ifNull: ['$variants.inventory.baseQuantity', '$variants.inventory.quantity'],
        },
        reservations: {
          site: { $max: [{ $ifNull: ['$variants.inventory.reservations.site', 0] }, 0] },
          digikala: { $max: [{ $ifNull: ['$variants.inventory.reservations.digikala', 0] }, 0] },
          snapp: { $max: [{ $ifNull: ['$variants.inventory.reservations.snapp', 0] }, 0] },
          basalaam: { $max: [{ $ifNull: ['$variants.inventory.reservations.basalaam', 0] }, 0] },
        },
        lastStockChangeAt: '$variants.inventory.lastStockChangeAt',
        inventoryVersion: '$variants.inventory.inventoryVersion',
        frozen: { $ifNull: ['$variants.inventory.frozen', false] },
        frozenAt: '$variants.inventory.frozenAt',
        frozenReason: '$variants.inventory.frozenReason',
      },
    },
    {
      $addFields: {
        reservedTotal: {
          $round: [
            {
              $add: [
                '$reservations.site',
                '$reservations.digikala',
                '$reservations.snapp',
                '$reservations.basalaam',
              ],
            },
            INVENTORY_DECIMAL_PLACES,
          ],
        },
      },
    },
    {
      $addFields: {
        expectedAvailable: {
          ...computeExpectedInventoryMongoExpression('$baseQuantity', '$reservedTotal'),
        },
        overReservedBy: {
          $max: [
            {
              $round: [
                { $subtract: ['$reservedTotal', '$baseQuantity'] },
                INVENTORY_DECIMAL_PLACES,
              ],
            },
            0,
          ],
        },
      },
    },
    {
      $match: {
        $or: [
          { overReservedBy: { $gt: INVENTORY_QUANTITY_EPSILON } },
          {
            $expr: {
              $gt: [
                { $abs: { $subtract: ['$quantity', '$expectedAvailable'] } },
                INVENTORY_QUANTITY_EPSILON,
              ],
            },
          },
        ],
      },
    },
    {
      $addFields: {
        riskScore: {
          $add: [
            { $cond: [{ $gt: ['$overReservedBy', INVENTORY_QUANTITY_EPSILON] }, 100, 0] },
            {
              $cond: [
                {
                  $gt: [
                    { $abs: { $subtract: ['$quantity', '$expectedAvailable'] } },
                    INVENTORY_QUANTITY_EPSILON,
                  ],
                },
                80,
                0,
              ],
            },
          ],
        },
      },
    },
    { $sort: { riskScore: -1, lastStockChangeAt: -1, _id: -1 } },
    { $limit: Math.min(Math.max(Math.floor(limit), 1), 200) },
  ]).exec();
}

export async function getInventoryRiskSweepSummary(
  limit = DEFAULT_LIMIT,
): Promise<InventoryRiskSweepResult> {
  const rows = await collectOpenInventoryRiskRows(limit);
  const critical = rows.filter((row) => Number(row.riskScore || 0) >= 100).length;
  return {
    total: rows.length,
    critical,
    warning: rows.length - critical,
    rows,
  };
}

/**
 * Short-lived cache over the risk aggregate. The sweep unwinds every variant in
 * the catalog, and the admin surfaces poll it (the page every 60s, the menu
 * badge on every navigation), so without this a handful of open admin tabs runs
 * a full-collection aggregation several times a minute.
 */
type CacheState = typeof globalThis & {
  __inventoryRiskSummaryCache?: { key: number; at: number; value: InventoryRiskSweepResult };
};

const cacheState = globalThis as CacheState;

function cacheTtlMs(): number {
  const parsed = Number(process.env.INVENTORY_RISK_CACHE_SECONDS);
  if (!Number.isFinite(parsed) || parsed < 0) return 30_000;
  return Math.min(Math.floor(parsed), 300) * 1000;
}

export async function getCachedInventoryRiskSummary(
  limit = DEFAULT_LIMIT,
): Promise<InventoryRiskSweepResult> {
  const ttl = cacheTtlMs();
  const cached = cacheState.__inventoryRiskSummaryCache;
  // A larger limit cannot be served from a smaller cached page: it would report
  // fewer open risks than actually exist.
  if (ttl > 0 && cached && cached.key >= limit && Date.now() - cached.at < ttl) {
    if (cached.key === limit) return cached.value;
    // Recount from the trimmed rows so the response is identical to what a
    // direct call with this limit would have produced.
    const rows = cached.value.rows.slice(0, limit);
    const critical = rows.filter((row) => Number(row.riskScore || 0) >= 100).length;
    return { total: rows.length, critical, warning: rows.length - critical, rows };
  }
  const value = await getInventoryRiskSweepSummary(limit);
  cacheState.__inventoryRiskSummaryCache = { key: limit, at: Date.now(), value };
  return value;
}

/** Called after any write that can change the risk picture (legacy cleanup, stock edit). */
export function invalidateInventoryRiskSummaryCache(): void {
  cacheState.__inventoryRiskSummaryCache = undefined;
}

/**
 * Push an admin-picked subset of the open risk rows to Bale. Used by the bulk
 * "notify" action so an operator can escalate exactly the rows they triaged,
 * without waiting for the next scheduled sweep to fire for everything.
 */
export async function notifyInventoryRiskSelection(
  variantIds: string[],
): Promise<{ count: number }> {
  const wanted = new Set(variantIds.map(String));
  if (wanted.size === 0) return { count: 0 };

  const rows = (await collectOpenInventoryRiskRows(200)).filter((row) =>
    wanted.has(String(row.variantId)),
  );
  if (!rows.length) return { count: 0 };

  const critical = rows.filter((row) => Number(row.riskScore || 0) >= 100).length;
  notifyAdminInventoryAlertLater({
    title: 'گزارش دستی ریسک موجودی',
    dedupeKey: `inventory-risk-manual:${Date.now()}`,
    payloadSummary: `selected=${rows.length} critical=${critical}`,
    lines: [
      `ردیف‌های انتخاب‌شده: ${rows.length.toLocaleString('fa-IR')}`,
      `بحرانی: ${critical.toLocaleString('fa-IR')}`,
      '',
      ...rows
        .slice(0, 15)
        .map(
          (row, index) =>
            `${index + 1}. ${row.barcode || row.sku || String(row.variantId)} | اصلی ${row.baseQuantity} | رزرو ${row.reservedTotal} | قابل فروش ${row.quantity} | انتظار ${row.expectedAvailable}`,
        ),
    ],
  });

  logErrorLater({
    level: 'info',
    category: 'inventory',
    source: 'inventory.risk-sweep.manual-notify',
    message: 'inventory_risk_manual_notify',
    metadata: { requested: wanted.size, matched: rows.length, critical },
  });

  return { count: rows.length };
}

export async function runInventoryRiskSweep(): Promise<InventoryRiskSweepResult> {
  const limit = envNumber('INVENTORY_RISK_SWEEP_LIMIT', DEFAULT_LIMIT, 100);
  const summary = await getInventoryRiskSweepSummary(limit);
  const rows = summary.rows;

  if (!rows.length) return summary;

  const lines = rows.slice(0, 10).map((row, index) => {
    const label = row.barcode || row.sku || String(row.variantId);
    return `${index + 1}. ${label} | اصلی ${row.baseQuantity} | رزرو ${row.reservedTotal} | قابل فروش ${row.quantity} | انتظار ${row.expectedAvailable}`;
  });
  const guard = await applyDeepseekOversellGuard(rows);

  logErrorLater({
    level: summary.critical > 0 ? 'warning' : 'info',
    category: 'inventory',
    source: 'inventory.risk-sweep',
    message: 'inventory_risk_sweep_found_open_items',
    metadata: {
      total: summary.total,
      critical: summary.critical,
      warning: summary.warning,
      sample: rows.slice(0, 10).map((row) => ({
        productId: String(row._id),
        variantId: String(row.variantId),
        barcode: row.barcode,
        sku: row.sku,
        riskScore: row.riskScore,
        baseQuantity: row.baseQuantity,
        reservedTotal: row.reservedTotal,
        quantity: row.quantity,
        expectedAvailable: row.expectedAvailable,
      })),
      deepseekGuard: {
        aiUsed: guard.aiUsed,
        attempted: guard.attempted,
        changed: guard.changed,
        pushFailed: guard.pushFailed,
        autoRemediation: guard.autoRemediation,
        context: guard.context,
        decisions: guard.decisions.slice(0, 20),
        aiReason: guard.aiReason,
      },
    },
  });

  const dayBucket = new Date().toISOString().slice(0, 13);
  notifyAdminInventoryAlertLater({
    title: 'یادآوری ریسک باز موجودی',
    dedupeKey: `inventory-risk-sweep:${dayBucket}:${summary.critical}:${summary.total}`,
    payloadSummary: `critical=${summary.critical} total=${summary.total}`,
    lines: [
      `موارد باز: ${summary.total.toLocaleString('fa-IR')}`,
      `بحرانی: ${summary.critical.toLocaleString('fa-IR')}`,
      `تغییر خودکار انجام نشد؛ فقط هشدار ثبت شد (${guard.attempted.toLocaleString('fa-IR')} مورد نیازمند بررسی)`,
      guard.aiReason
        ? `تحلیل DeepSeek: ${guard.aiReason}`
        : 'تحلیل DeepSeek در این اجرا در دسترس نبود؛ اعداد و وضعیت کالا تغییر نکرد.',
      '',
      ...lines,
      '',
      'اقدام پیشنهادی: صفحه مقایسه موجودی را با فیلتر ریسک بحرانی باز کنید و قبل از sync یا فروش بعدی اصلاح کنید.',
    ],
  });
  return summary;
}

import { logErrorLater } from '@/observability/error-log';
import { shouldApplyExternalMarketplaceDrift } from '@/services/marketplace/external-drift-policy';
import { isExternalMarketplaceStockAutoRestoreEnabled } from '@/services/settings/settingsService';
import { updateDgkVariantStockById } from './veriant-update';

export type DgkExternalStockRepairInput = {
  vendorId: string;
  dgkVariantId: number;
  expectedSellerStock: number;
  /** Optional evidence supplied by the sync reader before an automatic repair. */
  mappingVerified?: boolean;
  siteStockSnapshot?: number;
  observedMarketplaceStock?: number;
  /** Deprecated legacy metadata; it never blocks a repair. */
  frozen?: boolean;
  conflict?: boolean;
};

export type DgkExternalStockRepairResult = {
  status: 'succeeded' | 'disabled' | 'blocked' | 'failed';
  attempts: number;
  appliedStock: number;
  observedStock?: number;
  error?: string;
};

export type DgkExternalStockRepairOptions = {
  enabled?: boolean;
  /** Required proof that an administrator explicitly requested this repair. */
  explicitOperatorAction?: boolean;
  maxAttempts?: number;
  retryDelayMs?: number;
};

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isRetryableRepairError(error: unknown): boolean {
  const candidate = error as { status?: unknown; code?: unknown } | null;
  const status = Number(candidate?.status);
  if ([408, 425, 429].includes(status) || (status >= 500 && status < 600)) return true;
  const code = String(candidate?.code ?? '').toLowerCase();
  const message = errorMessage(error).toLowerCase();
  return /timeout|timed.?out|econnreset|econnaborted|etimedout|network/.test(`${code} ${message}`);
}

function wait(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Repair a Digikala-side stock edit only after an administrator explicitly
 * requests it. Normal catalog syncs are observe-only: they record the drift
 * and leave the provider value untouched. The updater owns reservation-floor
 * handling and read-back verification; this wrapper only adds an explicit
 * bounded retry policy and a durable failure signal for the caller.
 */
export async function repairDgkExternalStockNow(
  input: DgkExternalStockRepairInput,
  options: DgkExternalStockRepairOptions = {},
): Promise<DgkExternalStockRepairResult> {
  const requestedStock = Math.max(0, Math.floor(Number(input.expectedSellerStock) || 0));
  const snapshotIsValid =
    input.siteStockSnapshot === undefined ||
    Math.max(0, Math.floor(Number(input.siteStockSnapshot) || 0)) === requestedStock;
  if (input.mappingVerified === false || input.conflict === true || !snapshotIsValid) {
    const reason =
      input.mappingVerified === false
        ? 'mapping_not_verified'
        : input.conflict === true
          ? 'inventory_conflict'
          : 'site_stock_snapshot_stale';
    logErrorLater({
      level: 'warning',
      category: 'inventory',
      source: 'marketplace.inventory.external-change.repair-blocked',
      message: 'بازگردانی خودکار موجودی دیجی‌کالا متوقف شد؛ شواهد موجودی قطعی نیست.',
      metadata: {
        vendorId: input.vendorId,
        dgkVariantId: input.dgkVariantId,
        requestedStock,
        observedMarketplaceStock: input.observedMarketplaceStock,
        siteStockSnapshot: input.siteStockSnapshot,
        reason,
        operationState: 'pending_reconciliation',
      },
    });
    return { status: 'blocked', attempts: 0, appliedStock: requestedStock, error: reason };
  }
  const enabled = options.enabled ?? (await isExternalMarketplaceStockAutoRestoreEnabled());
  if (
    !shouldApplyExternalMarketplaceDrift({
      apply: enabled,
      explicitOperatorAction: options.explicitOperatorAction,
    })
  ) {
    return { status: 'disabled', attempts: 0, appliedStock: requestedStock };
  }

  const maxAttempts = Math.max(1, Math.min(3, Math.floor(options.maxAttempts ?? 3)));
  const retryDelayMs = Math.max(0, Math.floor(options.retryDelayMs ?? 1000));
  let lastError: unknown;
  let attemptsUsed = 0;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    attemptsUsed = attempt;
    try {
      const result = await updateDgkVariantStockById(
        input.vendorId,
        input.dgkVariantId,
        requestedStock,
      );
      if (!result || result.ok !== true) {
        throw new Error(
          `digikala_external_stock_repair_not_verified:${result?.blocked ?? 'unknown'}`,
        );
      }

      const appliedStock = Number.isFinite(Number(result.stock))
        ? Number(result.stock)
        : requestedStock;
      const observedStock = Number.isFinite(Number(result.observedStock))
        ? Number(result.observedStock)
        : undefined;
      logErrorLater({
        level: 'info',
        category: 'inventory',
        source: 'marketplace.inventory.external-change.repair',
        message: 'تغییر موجودی خارجی دیجی‌کالا در همان sync اصلاح و read-back شد',
        metadata: {
          vendorId: input.vendorId,
          dgkVariantId: input.dgkVariantId,
          requestedStock,
          appliedStock,
          observedStock,
          attempts: attempt,
        },
      });
      return { status: 'succeeded', attempts: attempt, appliedStock, observedStock };
    } catch (error) {
      lastError = error;
      if (attempt >= maxAttempts || !isRetryableRepairError(error)) break;
      await wait(retryDelayMs * 2 ** (attempt - 1));
    }
  }

  const message = errorMessage(lastError ?? 'digikala_external_stock_repair_failed');
  logErrorLater({
    level: 'error',
    category: 'inventory',
    source: 'marketplace.inventory.external-change.repair',
    error: lastError ?? new Error(message),
    metadata: {
      vendorId: input.vendorId,
      dgkVariantId: input.dgkVariantId,
      requestedStock,
      attempts: attemptsUsed,
      operationState: 'pending_reconciliation',
    },
  });
  return {
    status: 'failed',
    attempts: attemptsUsed,
    appliedStock: requestedStock,
    error: message,
  };
}

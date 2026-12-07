export type MarketplaceResyncService = 'dgk' | 'bsl' | 'snp';

export type MarketplaceResyncTarget = {
  variantId: string;
  service: MarketplaceResyncService;
  vendorId: string;
  barcode: string;
  expectedStock: number;
  reservationSnapshot: unknown;
  remoteId?: string;
};

export type MarketplaceResyncBlockedTarget = MarketplaceResyncTarget & {
  reason:
    | 'missing_vendor'
    | 'missing_barcode'
    | 'missing_remote_id'
    | 'conflict'
    | 'ambiguous'
    | 'inactive'
    | 'archived'
    | 'linkage_issue';
};

export type MarketplaceResyncPlan = {
  targets: MarketplaceResyncTarget[];
  blocked: MarketplaceResyncBlockedTarget[];
};

export type MarketplaceResyncTargetResult = {
  service: MarketplaceResyncService;
  vendorId: string;
  variantId: string;
  barcode: string;
  status:
    | 'queued'
    | 'running'
    | 'verified'
    | 'partial'
    | 'failed'
    | 'pending_reconciliation'
    | 'blocked';
  attempts: number;
  expectedStock?: number;
  observedStock?: number;
  httpStatus?: number;
  failureCategory?: string;
  error?: string;
};

export type MarketplaceResyncLinkedRow = {
  service: MarketplaceResyncService;
  variantId?: unknown;
  vendorId?: unknown;
  barcode?: unknown;
  remoteId?: unknown;
  /** @deprecated retained for old linkage documents; never blocks a resync. */
  frozen?: boolean;
  conflict?: boolean;
  active?: boolean;
  archived?: boolean;
  linkageIssue?: string;
  reservationSnapshot?: unknown;
};

function text(value: unknown) {
  return String(value ?? '').trim();
}

/**
 * Builds the immutable fan-out list for a manual resync. This is deliberately
 * pure: no marketplace value is used as the source of truth and ambiguous or
 * incomplete mappings are returned as blocked instead of guessed.
 */
export function planMarketplaceResyncTargets(input: {
  variantId: unknown;
  expectedStock: number;
  reservationSnapshot: unknown;
  rows: MarketplaceResyncLinkedRow[];
  /** @deprecated retained for old callers; local freezes are no longer enforced. */
  frozen?: boolean;
  conflict?: boolean;
}): MarketplaceResyncPlan {
  const variantId = text(input.variantId);
  const targets: MarketplaceResyncTarget[] = [];
  const blocked: MarketplaceResyncBlockedTarget[] = [];
  const seen = new Set<string>();

  for (const row of input.rows) {
    const vendorId = text(row.vendorId);
    const barcode = text(row.barcode);
    const remoteId = text(row.remoteId);
    const base = {
      variantId,
      service: row.service,
      vendorId,
      barcode,
      expectedStock: input.expectedStock,
      reservationSnapshot: row.reservationSnapshot ?? input.reservationSnapshot,
      ...(remoteId ? { remoteId } : {}),
    } satisfies MarketplaceResyncTarget;

    const reason =
      input.conflict || row.conflict
        ? 'conflict'
        : !vendorId
          ? 'missing_vendor'
          : !barcode
            ? 'missing_barcode'
            : row.service === 'dgk' && !remoteId
              ? 'missing_remote_id'
              : undefined;
    if (reason) {
      blocked.push({ ...base, reason });
      continue;
    }

    const key = `${variantId}:${row.service}:${vendorId}:${barcode}:${remoteId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    targets.push(base);
  }

  return { targets, blocked };
}

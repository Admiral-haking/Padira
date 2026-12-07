/**
 * The variant catalogue is deliberately a database-backed view. These states
 * are derived from the marketplace snapshot rows already stored locally; this
 * module must never call a marketplace API.
 */

export type MarketplaceConnectionService = 'dgk' | 'bsl' | 'snp';

export type MarketplaceConnectionStatus =
  | 'connected'
  | 'stale'
  | 'partial'
  | 'needs_review'
  | 'not_connected'
  | 'unknown';

export type MarketplaceSnapshotRow = {
  vendorId?: unknown;
  variantId?: unknown;
  linkageIssue?: unknown;
  updatedAt?: unknown;
};

export type MarketplaceConnectionState = {
  service: MarketplaceConnectionService;
  status: MarketplaceConnectionStatus;
  connected: boolean;
  stale: boolean;
  rowCount: number;
  linkedRowCount: number;
  issueCount: number;
  vendorIds: string[];
  lastSyncedAt?: string;
  ageMs?: number;
};

// A stale label is informational only. It never causes a live provider call;
// an explicit refresh/reconciliation action remains the only live path.
export const DEFAULT_MARKETPLACE_SNAPSHOT_STALE_AFTER_MS = 60 * 60 * 1000;

function nonEmpty(value: unknown): string | undefined {
  const text = String(value ?? '').trim();
  return text ? text : undefined;
}

function validDate(value: unknown): Date | undefined {
  if (value instanceof Date && Number.isFinite(value.getTime())) return value;
  if (typeof value !== 'string' && typeof value !== 'number') return undefined;
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) ? parsed : undefined;
}

export function summarizeMarketplaceConnection(
  service: MarketplaceConnectionService,
  rows: MarketplaceSnapshotRow[],
  options: {
    now?: Date;
    staleAfterMs?: number;
  } = {},
): MarketplaceConnectionState {
  const now = options.now ?? new Date();
  const nowMs = now.getTime();
  const staleAfterMs = Math.max(
    0,
    Number(options.staleAfterMs ?? DEFAULT_MARKETPLACE_SNAPSHOT_STALE_AFTER_MS),
  );
  const safeRows = Array.isArray(rows) ? rows : [];
  const linkedRows = safeRows.filter((row) => Boolean(nonEmpty(row.variantId)));
  const issueRows = safeRows.filter(
    (row) => Boolean(nonEmpty(row.linkageIssue)) || !nonEmpty(row.variantId),
  );
  const datedRows = safeRows
    .map((row) => validDate(row.updatedAt))
    .filter((date): date is Date => Boolean(date));
  const newest = datedRows.reduce<Date | undefined>(
    (latest, date) => (!latest || date.getTime() > latest.getTime() ? date : latest),
    undefined,
  );
  const ageMs = newest ? Math.max(0, nowMs - newest.getTime()) : undefined;
  const stale = ageMs !== undefined && ageMs > staleAfterMs;
  const vendorIds = Array.from(
    new Set(
      safeRows.map((row) => nonEmpty(row.vendorId)).filter((id): id is string => Boolean(id)),
    ),
  );

  let status: MarketplaceConnectionStatus;
  if (!safeRows.length) status = 'not_connected';
  else if (!linkedRows.length) status = 'needs_review';
  else if (issueRows.length) status = 'partial';
  else if (!newest) status = 'unknown';
  else if (stale) status = 'stale';
  else status = 'connected';

  return {
    service,
    status,
    connected: linkedRows.length > 0,
    stale,
    rowCount: safeRows.length,
    linkedRowCount: linkedRows.length,
    issueCount: issueRows.length,
    vendorIds,
    lastSyncedAt: newest?.toISOString(),
    ageMs,
  };
}

export function summarizeMarketplaceConnections(
  input: {
    dgk?: MarketplaceSnapshotRow[];
    bsl?: MarketplaceSnapshotRow[];
    snp?: MarketplaceSnapshotRow[];
  },
  options: { now?: Date; staleAfterMs?: number } = {},
) {
  return {
    dgk: summarizeMarketplaceConnection('dgk', input.dgk ?? [], options),
    bsl: summarizeMarketplaceConnection('bsl', input.bsl ?? [], options),
    snp: summarizeMarketplaceConnection('snp', input.snp ?? [], options),
  };
}

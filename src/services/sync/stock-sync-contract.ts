import { createHash } from 'node:crypto';

export type StockTargetIdentity = {
  variantId: string;
  service: 'dgk' | 'bsl' | 'snp';
  vendorId: string;
  barcode: string;
  remoteId?: string;
};

export type StockTargetFingerprintInput = StockTargetIdentity & {
  stock?: number;
  price?: number;
  sourceQuantity?: number;
  policyVersion?: string;
};

function normalizedNumber(value: number | undefined) {
  return value === undefined || !Number.isFinite(value) ? null : Number(value);
}

export function normalizeStockTargetIdentity(input: StockTargetIdentity): StockTargetIdentity {
  return {
    variantId: String(input.variantId).trim(),
    service: input.service,
    vendorId: String(input.vendorId).trim(),
    barcode: String(input.barcode).trim(),
    ...(input.remoteId ? { remoteId: String(input.remoteId).trim() } : {}),
  };
}

export function stockTargetKey(input: StockTargetIdentity) {
  const normalized = normalizeStockTargetIdentity(input);
  return [
    normalized.variantId,
    normalized.service,
    normalized.vendorId,
    normalized.barcode,
    normalized.remoteId ?? '',
  ].join(':');
}

/**
 * Stable desired-state identity for idempotent outbox coalescing. JSON key
 * order is fixed here; callers must never use a provider response as input.
 */
export function stockTargetFingerprint(input: StockTargetFingerprintInput) {
  const identity = normalizeStockTargetIdentity(input);
  const canonical = JSON.stringify({
    ...identity,
    stock: normalizedNumber(input.stock),
    price: normalizedNumber(input.price),
    sourceQuantity: normalizedNumber(input.sourceQuantity),
    policyVersion: input.policyVersion ?? 'inventory-v2',
  });
  return createHash('sha256').update(canonical).digest('hex').slice(0, 32);
}

/** Desired-state fingerprint for the variant-level outbox (all marketplaces). */
export function stockPayloadFingerprint(input: {
  variantId: string;
  barcode?: string;
  stock: number;
  policyVersion?: string;
}) {
  const canonical = JSON.stringify({
    variantId: String(input.variantId).trim(),
    barcode: String(input.barcode ?? '').trim(),
    stock: normalizedNumber(input.stock),
    policyVersion: input.policyVersion ?? 'inventory-v2',
  });
  return createHash('sha256').update(canonical).digest('hex').slice(0, 32);
}

export function isTransientStockFailure(code: string | undefined) {
  return code === 'timeout' || code === 'rate_limited' || code === 'network' || code === 'upstream';
}

export function isPendingStockFailure(code: string | undefined) {
  return (
    isTransientStockFailure(code) ||
    code === 'readback_mismatch' ||
    code === 'readback_missing' ||
    code === 'readback_pending' ||
    code === 'accepted_unverified'
  );
}

export function hasVerifiedStockReadback(value: unknown): boolean {
  return (
    Boolean(value) &&
    typeof value === 'object' &&
    (value as { readback?: { verified?: unknown } }).readback?.verified === true
  );
}

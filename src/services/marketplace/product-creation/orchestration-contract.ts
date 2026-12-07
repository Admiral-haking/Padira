import { createHash } from 'node:crypto';
import { toProductCreationVariantPayload } from '@/domain/product-creation';

export type ProductCreationDestination = {
  platform: 'digikala' | 'basalaam' | 'snapp';
  vendorId: string;
  categoryId: string;
};

export type ProductCreationOperationStatus =
  | 'accepted'
  | 'queued'
  | 'running'
  | 'succeeded'
  | 'partial'
  | 'pending_reconciliation'
  | 'timeout_unknown'
  | 'failed'
  | 'cancelled'
  | 'blocked';

type FingerprintInput = {
  sourceProductId: string;
  payload: Record<string, unknown>;
  destinations: ProductCreationDestination[];
};

type ChildDedupeInput = {
  operationFingerprint: string;
  destination: ProductCreationDestination;
};

function stableSerialize(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableSerialize).join(',')}]`;

  const entries = Object.entries(value as Record<string, unknown>)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, entry]) => `${JSON.stringify(key)}:${stableSerialize(entry)}`);
  return `{${entries.join(',')}}`;
}

function normalizedDestination(destination: ProductCreationDestination) {
  return {
    platform: destination.platform,
    vendorId: String(destination.vendorId).trim(),
    categoryId: String(destination.categoryId).trim(),
  };
}

export function buildProductCreationFingerprint(input: FingerprintInput): string {
  const signature = {
    version: 1,
    sourceProductId: String(input.sourceProductId).trim(),
    payload: input.payload,
    destinations: input.destinations
      .map(normalizedDestination)
      .sort((left, right) =>
        [left.platform, left.vendorId, left.categoryId]
          .join(':')
          .localeCompare([right.platform, right.vendorId, right.categoryId].join(':')),
      ),
  };

  return createHash('sha256').update(stableSerialize(signature)).digest('hex');
}

export function buildChildDedupeKey(input: ChildDedupeInput): string {
  const destination = normalizedDestination(input.destination);
  return [
    'marketplace-product-create',
    input.operationFingerprint,
    destination.platform,
    destination.vendorId,
    destination.categoryId,
  ].join(':');
}

export function normalizeProductCreationDestinations(
  destinations: ProductCreationDestination[],
): ProductCreationDestination[] {
  const seen = new Set<string>();
  return destinations.flatMap((destination) => {
    const normalized = normalizedDestination(destination);
    const key = [normalized.platform, normalized.vendorId, normalized.categoryId].join(':');
    if (!normalized.vendorId || !normalized.categoryId || seen.has(key)) return [];
    seen.add(key);
    return [normalized];
  });
}

export function buildProductCreationOperationRequestKey(input: FingerprintInput): string {
  if (!String(input.sourceProductId).trim()) throw new Error('source_product_required');
  if (!normalizeProductCreationDestinations(input.destinations).length)
    throw new Error('destination_required');
  return `site:marketplace-product-creation:${String(input.sourceProductId).trim()}:${buildProductCreationFingerprint(input)}`;
}

export function buildProductCreationChildPayload(input: {
  operationId: string;
  parentOperationId: string;
  sourceProductId: string;
  payload: Record<string, unknown>;
  destination: ProductCreationDestination;
}): Record<string, unknown> {
  const destination = normalizedDestination(input.destination);
  const { executionMode: _executionMode, ...providerPayload } = input.payload;
  const variants = Array.isArray(providerPayload.variants)
    ? providerPayload.variants.map((row) =>
        row && typeof row === 'object' && !Array.isArray(row) && 'supplierCode' in row
          ? toProductCreationVariantPayload(row as any)
          : row,
      )
    : [];
  return {
    ...providerPayload,
    variants,
    ...(destination.platform === 'basalaam' ? { variations: variants } : {}),
    operationId: input.operationId,
    parentOperationId: input.parentOperationId,
    sourceProductId: input.sourceProductId,
    platform: destination.platform,
    vendorId: destination.vendorId,
    categoryId: destination.categoryId,
  };
}

function isVerified(row: { verified?: boolean; readback?: { verified?: boolean } }): boolean {
  return row.verified === true || row.readback?.verified === true;
}

function isPending(status: string): boolean {
  return [
    'accepted',
    'queued',
    'running',
    'pending_reconciliation',
    'timeout_unknown',
    'unknown',
  ].includes(status);
}

export function summarizeProductCreationOutcome(
  rows: Array<{ status: string; verified?: boolean; readback?: { verified?: boolean } }>,
): {
  status: ProductCreationOperationStatus;
  total: number;
  verified: number;
  pending: number;
  failed: number;
} {
  const total = rows.length;
  const verified = rows.filter(isVerified).length;
  const pending = rows.filter((row) => !isVerified(row) && isPending(String(row.status))).length;
  const failed = rows.filter(
    (row) => !isVerified(row) && ['failed', 'cancelled'].includes(String(row.status)),
  ).length;

  let status: ProductCreationOperationStatus;
  if (total === 0) status = 'blocked';
  else if (verified === total) status = 'succeeded';
  else if (verified > 0) status = 'partial';
  else if (pending > 0)
    status = rows.some((row) => String(row.status) === 'timeout_unknown')
      ? 'timeout_unknown'
      : 'pending_reconciliation';
  else if (failed === total) status = 'failed';
  else status = 'partial';

  return { status, total, verified, pending, failed };
}

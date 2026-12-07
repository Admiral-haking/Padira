import type {
  ProductCreationOperationStatus,
  ProductCreationPlatform,
  ProductCreationVariantStatus,
} from './index';

export type ProductCreationExpectedValues = {
  supplierCode?: string;
  price?: number;
  stock?: number;
  active?: boolean;
  [key: string]: unknown;
};

export type ProductCreationObservedValues = {
  price?: number;
  stock?: number;
  active?: boolean;
  [key: string]: unknown;
};

export type ProductCreationVariantResult = {
  supplierCode: string;
  targetVariantId?: string;
  status: ProductCreationVariantStatus;
  expected: ProductCreationExpectedValues;
  observed?: ProductCreationObservedValues;
  readbackVerified: boolean;
  failureCategory?: string;
  reconcileJobId?: string;
  retryCount?: number;
};

export type ProductCreationDestinationResult = {
  platform: ProductCreationPlatform;
  vendorId: string;
  categoryId: string;
  targetProductId?: string;
  status: ProductCreationOperationStatus | ProductCreationVariantStatus;
  variants: ProductCreationVariantResult[];
  jobId?: string;
};

export type ProductCreationOperationSummary = {
  total: number;
  verified: number;
  pending: number;
  failed: number;
  mismatched: number;
  status: ProductCreationOperationStatus;
};

export type ProductCreationOperationResult = {
  operationId: string;
  status: ProductCreationOperationStatus;
  summary: ProductCreationOperationSummary;
  destinations: ProductCreationDestinationResult[];
};

type RecordValue = Record<string, unknown>;

function asRecord(value: unknown): RecordValue {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as RecordValue) : {};
}

function text(value: unknown): string {
  return String(value ?? '').trim();
}

function numberValue(value: unknown): number | undefined {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function booleanValue(value: unknown): boolean | undefined {
  return typeof value === 'boolean' ? value : undefined;
}

function pickNumber(source: RecordValue, ...keys: string[]): number | undefined {
  for (const key of keys) {
    const value = numberValue(source[key]);
    if (value !== undefined) return value;
  }
  return undefined;
}

function compact(values: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined));
}

function readbackVerified(row: RecordValue): boolean {
  const readback = asRecord(row.readback);
  return row.readbackVerified === true || row.verified === true || readback.verified === true;
}

function variantStatus(row: RecordValue, parentStatus: string): ProductCreationVariantStatus {
  if (readbackVerified(row)) {
    return String(row.created ?? row.status).toLowerCase() === 'already_exists'
      ? 'already_exists_verified'
      : 'verified';
  }
  const raw = String(row.status ?? row.created ?? parentStatus).toLowerCase();
  if (raw.includes('mismatch')) return 'readback_mismatch';
  if (raw.includes('auth') || raw === 'unauthorized') return 'auth_failed';
  if (raw.includes('validation') || raw === 'invalid_request') return 'validation_failed';
  if (raw.includes('rate') || raw === '429') return 'rate_limited';
  if (raw.includes('timeout') || raw.includes('pending') || raw.includes('missing')) {
    return raw.includes('timeout') ? 'timeout_unknown' : 'pending_reconciliation';
  }
  if (raw.includes('ambiguous')) return 'ambiguous';
  if (raw === 'skipped') return 'skipped';
  if (raw === 'failed' || raw.includes('error')) return 'failed';
  return 'accepted_unverified';
}

function normalizeVariantResult(row: unknown, parentStatus: string): ProductCreationVariantResult {
  const value = asRecord(row);
  const readback = asRecord(value.readback);
  const expected = asRecord(value.expected);
  const observed = asRecord(value.observed);
  const expectedValues = compact({
    ...expected,
    supplierCode: text(value.supplier_code ?? value.supplierCode) || undefined,
    price:
      pickNumber(expected, 'price', 'seller_price', 'expectedPrice') ??
      pickNumber(value, 'expectedPrice', 'price') ??
      pickNumber(readback, 'expectedPrice'),
    stock:
      pickNumber(expected, 'stock', 'inventory', 'expectedStock') ??
      pickNumber(value, 'expectedStock', 'stock') ??
      pickNumber(readback, 'expectedStock'),
    active:
      booleanValue(expected.active) ??
      booleanValue(value.expectedActive) ??
      booleanValue(readback.expectedActive) ??
      booleanValue(value.active),
  });
  const observedValues = compact({
    ...observed,
    price:
      pickNumber(observed, 'price', 'seller_price', 'observedPrice') ??
      pickNumber(readback, 'price', 'seller_price', 'observedPrice'),
    stock:
      pickNumber(observed, 'stock', 'inventory', 'observedStock') ??
      pickNumber(readback, 'stock', 'inventory', 'observedStock'),
    active:
      booleanValue(observed.active) ??
      booleanValue(readback.active) ??
      booleanValue(value.observedActive),
  });
  const status = variantStatus(value, parentStatus);
  const targetVariantId = text(
    value.targetVariantId ?? value.product_variant_id ?? value.productVariantId,
  );
  const failureCategory = text(value.failureCategory ?? value.errorCategory) || undefined;

  return {
    supplierCode: text(value.supplier_code ?? value.supplierCode ?? expectedValues.supplierCode),
    ...(targetVariantId ? { targetVariantId } : {}),
    status,
    expected: expectedValues,
    ...(Object.keys(observedValues).length ? { observed: observedValues } : {}),
    readbackVerified: readbackVerified(value),
    ...(failureCategory ? { failureCategory } : {}),
    ...(text(value.reconcileJobId) ? { reconcileJobId: text(value.reconcileJobId) } : {}),
    ...(numberValue(value.retryCount) !== undefined
      ? { retryCount: numberValue(value.retryCount) }
      : {}),
  };
}

function aggregateDestinationStatus(
  variants: ProductCreationVariantResult[],
  parentStatus: string,
): ProductCreationOperationStatus | ProductCreationVariantStatus {
  if (!variants.length) {
    if (parentStatus === 'blocked' || parentStatus === 'failed') return parentStatus;
    return parentStatus.includes('timeout') ? 'timeout_unknown' : 'pending_reconciliation';
  }
  const summary = summarizeProductCreationOperation(
    variants.map((variant) => ({ variants: [variant] })),
  );
  return summary.status;
}

export function summarizeProductCreationOperation(
  destinations: Array<{ variants: ProductCreationVariantResult[] }>,
): ProductCreationOperationSummary {
  const variants = destinations.flatMap((destination) => destination.variants);
  const total = variants.length;
  const verified = variants.filter((variant) => variant.readbackVerified).length;
  const pending = variants.filter((variant) =>
    [
      'accepted_unverified',
      'submission_started',
      'pending_reconciliation',
      'timeout_unknown',
      'rate_limited',
    ].includes(variant.status),
  ).length;
  const mismatched = variants.filter((variant) => variant.status === 'readback_mismatch').length;
  const failed = variants.filter((variant) =>
    ['failed', 'validation_failed', 'auth_failed', 'ambiguous', 'skipped'].includes(variant.status),
  ).length;

  let status: ProductCreationOperationStatus;
  if (!total) status = 'blocked';
  else if (verified === total) status = 'verified';
  else if (verified > 0) status = 'partial';
  else if (pending > 0)
    status = variants.some((variant) => variant.status === 'timeout_unknown')
      ? 'timeout_unknown'
      : 'pending_reconciliation';
  else if (failed + mismatched === total) status = 'failed';
  else status = 'partial';

  return { total, verified, pending, failed, mismatched, status };
}

export function normalizeProductCreationOperationResult(input: {
  operationId: string;
  status?: string;
  destinations?: unknown[];
}): ProductCreationOperationResult {
  const destinations = (input.destinations ?? []).map((rawDestination) => {
    const row = asRecord(rawDestination);
    const destination = asRecord(row.destination);
    const result = asRecord(row.result);
    const rawVariants = Array.isArray(result.variantResults)
      ? result.variantResults
      : Array.isArray(row.variantResults)
        ? row.variantResults
        : [];
    const variants = rawVariants.map((variant) =>
      normalizeVariantResult(variant, text(row.status || input.status)),
    );
    const platform = text(destination.platform || row.platform) as ProductCreationPlatform;
    const vendorId = text(destination.vendorId || row.vendorId);
    const categoryId = text(destination.categoryId || row.categoryId);
    const targetProductId = text(result.targetProductId || row.targetProductId);
    return {
      platform: platform || 'other',
      vendorId,
      categoryId,
      ...(targetProductId ? { targetProductId } : {}),
      status: aggregateDestinationStatus(variants, text(row.status || input.status)),
      variants,
      ...(text(row.jobId) ? { jobId: text(row.jobId) } : {}),
    };
  });
  const summary = summarizeProductCreationOperation(destinations);
  return { operationId: text(input.operationId), status: summary.status, summary, destinations };
}

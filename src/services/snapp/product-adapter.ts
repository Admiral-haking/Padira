import { getMarketplaceCapabilities } from '@/domain/product-creation';

export type SnappProductExpectation = {
  sku: string;
  price?: number;
  stock?: number;
  active?: boolean;
};

export type SnappProductReadback = {
  sku: string;
  targetProductId?: string;
  expected: SnappProductExpectation;
  observed?: { price?: number; stock?: number; active?: boolean };
  status: 'verified' | 'readback_mismatch' | 'pending_reconciliation';
  readbackVerified: boolean;
  missingFields: Array<'price' | 'stock' | 'active'>;
  mismatchedFields: Array<'price' | 'stock' | 'active'>;
  failureCategory?: string;
};

function record(value: unknown): Record<string, any> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, any>)
    : {};
}

export function normalizeSnappProductReadback(value: unknown) {
  const row = record(record(value).data ?? value);
  return {
    sku: String(row.sku ?? '').trim(),
    targetProductId: String(row.id ?? '').trim() || undefined,
    observed: {
      price: Number.isFinite(Number(row.price)) ? Number(row.price) : undefined,
      stock: Number.isFinite(Number(row.stock)) ? Number(row.stock) : undefined,
      active: typeof row.active === 'boolean' ? row.active : undefined,
    },
  };
}

export function compareSnappProduct(
  expected: SnappProductExpectation,
  value: unknown,
): SnappProductReadback {
  const actual = normalizeSnappProductReadback(value);
  const fields: Array<'price' | 'stock' | 'active'> = ['price', 'stock', 'active'];
  const missingFields = fields.filter(
    (field) => expected[field] !== undefined && actual.observed[field] === undefined,
  );
  if (missingFields.length) {
    return {
      sku: expected.sku,
      ...(actual.targetProductId ? { targetProductId: actual.targetProductId } : {}),
      expected,
      observed: actual.observed,
      status: 'pending_reconciliation',
      readbackVerified: false,
      missingFields,
      mismatchedFields: [],
      failureCategory: 'readback_missing',
    };
  }
  const mismatchedFields = fields.filter(
    (field) => expected[field] !== undefined && expected[field] !== actual.observed[field],
  );
  return {
    sku: expected.sku,
    ...(actual.targetProductId ? { targetProductId: actual.targetProductId } : {}),
    expected,
    observed: actual.observed,
    status: mismatchedFields.length ? 'readback_mismatch' : 'verified',
    readbackVerified: mismatchedFields.length === 0,
    missingFields: [],
    mismatchedFields,
    ...(mismatchedFields.length ? { failureCategory: 'readback_mismatch' } : {}),
  };
}

export function classifySnappUpdateResponse(response: unknown) {
  const body = record(response);
  const rows = Array.isArray(body.data) ? body.data : [];
  const rejected = rows.filter((row) => record(row).status === false);
  return {
    accepted: body.status === true && rejected.length === 0,
    status: rejected.length ? 'partial' : body.status === true ? 'accepted_unverified' : 'failed',
    rejected: rejected.map((row) => ({
      sku: String(record(row).sku ?? record(row).d ?? '').trim(),
      messages: Array.isArray(record(row).messages) ? record(row).messages : [],
    })),
  } as const;
}

export function getSnappProductCreationCapabilities(vendorId: string) {
  return {
    ...getMarketplaceCapabilities('snapp'),
    platform: 'snapp' as const,
    vendorId: String(vendorId).trim(),
    source: 'configured' as const,
    observedAt: new Date().toISOString(),
  };
}

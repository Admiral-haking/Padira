import {
  classifyProductCreationFailure,
  normalizeMarketplaceSupplierCode,
  type ProductCreationVariantStatus,
} from '@/domain/product-creation';

type RecordValue = Record<string, unknown>;

export type BasalamVariantExpectation = {
  supplierCode: string;
  price?: number;
  stock?: number;
  active?: boolean;
};

export type BasalamVariantReadback = {
  supplierCode: string;
  targetVariantId?: string;
  status: ProductCreationVariantStatus;
  expected: BasalamVariantExpectation;
  observed?: { price?: number; stock?: number; active?: boolean };
  readbackVerified: boolean;
  failureCategory?: string;
};

function record(value: unknown): RecordValue {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as RecordValue) : {};
}

function number(value: unknown): number | undefined {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function boolean(value: unknown): boolean | undefined {
  return typeof value === 'boolean' ? value : undefined;
}

function variantsFrom(value: unknown): RecordValue[] {
  const root = record(record(value).product ?? value);
  for (const key of ['variants', 'variations', 'variant']) {
    if (Array.isArray(root[key])) return root[key].map(record);
  }
  return [];
}

function supplierCode(value: RecordValue): string {
  return normalizeMarketplaceSupplierCode(value.supplier_code ?? value.sku ?? value.barcode);
}

function observed(value: RecordValue) {
  const status = record(value.status);
  return {
    price: number(value.price ?? value.primary_price ?? value.selling_price),
    stock: number(value.stock ?? value.inventory ?? value.quantity),
    active:
      boolean(value.active ?? value.is_active ?? value.enabled) ??
      (typeof status.value === 'boolean' ? status.value : undefined),
  };
}

function compare(
  expected: BasalamVariantExpectation,
  actual: ReturnType<typeof observed>,
): { status: ProductCreationVariantStatus; verified: boolean; failureCategory?: string } {
  const fields: Array<'price' | 'stock' | 'active'> = ['price', 'stock', 'active'];
  const missing = fields.some(
    (field) => expected[field] !== undefined && actual[field] === undefined,
  );
  if (missing)
    return {
      status: 'pending_reconciliation',
      verified: false,
      failureCategory: 'readback_missing',
    };
  const mismatch = fields.some(
    (field) => expected[field] !== undefined && expected[field] !== actual[field],
  );
  return mismatch
    ? { status: 'readback_mismatch', verified: false, failureCategory: 'readback_mismatch' }
    : { status: 'verified', verified: true };
}

export function buildBasalamVariantExpectations(value: unknown): BasalamVariantExpectation[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => {
    const row = record(item);
    return {
      supplierCode: supplierCode(row),
      price: number(row.price ?? row.primary_price),
      stock: number(row.stock ?? row.inventory ?? row.quantity),
      active: boolean(row.active ?? row.is_active),
    };
  });
}

export function buildBasalamVariantResults(
  expected: BasalamVariantExpectation[],
  readback: unknown,
): BasalamVariantReadback[] {
  const liveRows = variantsFrom(readback);
  const bySupplierCode = new Map(liveRows.map((row) => [supplierCode(row), row]));
  return expected.map((item) => {
    const live = bySupplierCode.get(item.supplierCode);
    if (!live) {
      return {
        supplierCode: item.supplierCode,
        status: 'pending_reconciliation',
        expected: item,
        readbackVerified: false,
        failureCategory: 'readback_missing',
      };
    }
    const actual = observed(live);
    const result = compare(item, actual);
    const targetVariantId = String(live.id ?? live.variation_id ?? '').trim() || undefined;
    return {
      supplierCode: item.supplierCode,
      ...(targetVariantId ? { targetVariantId } : {}),
      status: result.status,
      expected: item,
      observed: actual,
      readbackVerified: result.verified,
      ...(result.failureCategory ? { failureCategory: result.failureCategory } : {}),
    };
  });
}

export function classifyBasalamProductCreationError(input: {
  status?: number;
  error?: unknown;
  readbackMismatch?: boolean;
}) {
  return classifyProductCreationFailure(input);
}

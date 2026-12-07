import { describe, expect, it, vi, beforeEach } from 'vitest';

const dgkAggregate = vi.fn();
const dgkFind = vi.fn();
const emptyAggregate = vi.fn();
const emptyFind = vi.fn();
const productFind = vi.fn();

function aggregateResult(rows: unknown[]) {
  return { exec: vi.fn().mockResolvedValue(rows) };
}

function findResult(rows: unknown[]) {
  return {
    limit: vi.fn().mockReturnValue({
      lean: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(rows) }),
    }),
    lean: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(rows) }),
  };
}

vi.mock('@/models/digikala/variants', () => ({
  default: { aggregate: dgkAggregate, find: dgkFind },
}));
vi.mock('@/models/snapp/variants', () => ({
  default: { aggregate: emptyAggregate, find: emptyFind },
}));
vi.mock('@/models/basalaam/variants', () => ({
  default: { aggregate: emptyAggregate, find: emptyFind },
}));
vi.mock('@/models/catalog/Product', () => ({
  default: { find: productFind },
}));

const { getLinkageDriftReport } = await import('@/services/sync/linkage-drift');

describe('marketplace linkage drift report', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    emptyAggregate.mockReturnValue(aggregateResult([]));
    emptyFind.mockReturnValue(findResult([]));
    dgkAggregate.mockReturnValue(aggregateResult([]));
    dgkFind.mockReturnValue(findResult([]));
    productFind.mockReturnValue(findResult([]));
  });

  it('reports a barcode claimed by two rows of the same vendor', async () => {
    dgkAggregate.mockReturnValue(
      aggregateResult([
        {
          _id: { vendorId: 'dgk-main', barcode: '001-000101' },
          count: 2,
          rows: [
            { id: 'r1', displayName: 'A', variantId: 'v1', quantity: 4 },
            { id: 'r2', displayName: 'B', variantId: 'v2', quantity: 9 },
          ],
        },
      ]),
    );

    const report = await getLinkageDriftReport();

    expect(report.stats.duplicateGroups).toBe(1);
    expect(report.stats.duplicateRows).toBe(2);
    expect(report.duplicates[0].service).toBe('digikala');
    // Both rows are linked, so the advice must be "keep one link", not "unknown".
    expect(report.duplicates[0].suggestion).toContain('فقط ردیف درست را نگه دارید');
  });

  it('flags a row whose linked site variant carries a different barcode', async () => {
    dgkFind.mockReturnValue(
      findResult([
        { _id: 'r1', vendorId: 'dgk-main', barcode: 'OLD-1', variantId: 'v1', quantity: 3 },
      ]),
    );
    productFind.mockReturnValue(
      findResult([
        {
          title: 'کالا',
          slug: 'kala',
          variants: [{ _id: 'v1', barcode: 'NEW-1' }],
        },
      ]),
    );

    const report = await getLinkageDriftReport();

    expect(report.stats.barcodeDrift).toBe(1);
    expect(report.barcodeDrift[0]).toMatchObject({
      rowBarcode: 'OLD-1',
      siteBarcode: 'NEW-1',
      variantId: 'v1',
    });
  });

  it('does not flag a row whose barcode matches its site variant', async () => {
    dgkFind.mockReturnValue(
      findResult([{ _id: 'r1', vendorId: 'dgk-main', barcode: 'SAME', variantId: 'v1' }]),
    );
    productFind.mockReturnValue(
      findResult([{ title: 'کالا', variants: [{ _id: 'v1', barcode: 'SAME' }] }]),
    );

    const report = await getLinkageDriftReport();

    expect(report.stats.barcodeDrift).toBe(0);
  });

  it('ignores a site variant that has no barcode of its own', async () => {
    dgkFind.mockReturnValue(
      findResult([{ _id: 'r1', vendorId: 'dgk-main', barcode: 'ROW-1', variantId: 'v1' }]),
    );
    productFind.mockReturnValue(
      findResult([{ title: 'کالا', variants: [{ _id: 'v1', barcode: '' }] }]),
    );

    const report = await getLinkageDriftReport();

    expect(report.stats.barcodeDrift).toBe(0);
  });

  it('returns an empty report when every channel is clean', async () => {
    const report = await getLinkageDriftReport();

    expect(report.stats).toEqual({
      duplicateGroups: 0,
      duplicateRows: 0,
      barcodeDrift: 0,
      invalidMappings: 0,
    });
    expect(report.generatedAt).toEqual(expect.any(String));
  });
});

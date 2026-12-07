import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const single = () =>
  readFileSync(
    resolve(
      'src/views/admin/digikala/components/become-seller-dialog.become-seller-dialog-view.tsx',
    ),
    'utf8',
  );
const bulk = () =>
  readFileSync(
    resolve(
      'src/views/admin/digikala/components/bulk-become-seller-dialog.bulk-become-seller-dialog-view.tsx',
    ),
    'utf8',
  );

describe('Digikala transfer dialogs responsive contract', () => {
  it('keeps the single-transfer dialog inside the viewport with internal table scrolling', () => {
    const source = single();
    const table = readFileSync(
      resolve('src/views/admin/digikala/components/become-seller-dialog.variant-table.tsx'),
      'utf8',
    );
    expect(source).toContain("maxHeight: 'calc(100dvh - 24px)'");
    expect(table).toContain("overflowX: 'auto'");
    expect(source).toContain('aria-label="عملیات انتقال تکی"');
    expect(source).toContain('left: { xs: 8, sm: -58 }');
    expect(source).toContain('width: 48');
  });

  it('makes the bulk result table and action bar safe on narrow screens', () => {
    const source = bulk();
    expect(source).toContain("overflowX: 'auto'");
    expect(source).toContain("wordBreak: 'break-word'");
    expect(source).toContain('aria-label="عملیات انتقال گروهی"');
    expect(source).toContain('left: { xs: 8, sm: -58 }');
    expect(source).toContain('width: 48');
  });

  it('keeps bulk reconciliation on the durable-job polling budget', () => {
    const source = readFileSync(
      resolve(
        'src/views/admin/digikala/components/bulk-become-seller-dialog.bulk-become-seller-dialog-controller.ts',
      ),
      'utf8',
    );
    expect(source).toContain('waitForDigikalaTransferOperation(operationId');
    expect(source).not.toContain('waitForDigikalaTransferJob(jobId');
  });

  it('requires a real preview and exposes selective retry only through the parent operation API', () => {
    const controller = readFileSync(
      resolve(
        'src/views/admin/digikala/components/bulk-become-seller-dialog.bulk-become-seller-dialog-controller.ts',
      ),
      'utf8',
    );
    const route = readFileSync(
      resolve('src/app/api/digikala/transfer-operations/route.ts'),
      'utf8',
    );
    expect(controller).not.toContain('createKeyedSerialQueue');
    expect(controller).toContain('previewTransfer');
    expect(controller).toContain('selectedRetryItems');
    expect(controller).toContain('retrySelected');
    expect(controller).toContain('item.safeToRetry === true');
    expect(controller).not.toContain('retryNonce');
    expect(route).toContain('createDigikalaTransferOperation');
  });

  it('binds live parent-operation updates to human-readable row status', () => {
    const controller = readFileSync(
      resolve(
        'src/views/admin/digikala/components/bulk-become-seller-dialog.bulk-become-seller-dialog-controller.ts',
      ),
      'utf8',
    );
    const singleController = readFileSync(
      resolve(
        'src/views/admin/digikala/components/become-seller-dialog.become-seller-dialog-controller.ts',
      ),
      'utf8',
    );
    expect(controller).toContain('onUpdate');
    expect(controller).toContain('در صف انتقال');
    expect(controller).not.toContain('fast-lane');
    expect(singleController).toContain('در صف انتقال');
    expect(singleController).toContain('در حال تطبیق نتیجه با پنل مقصد؛ دوباره ارسال نکنید');
  });

  it('preserves the worker transport status when mapping terminal bulk jobs', () => {
    const controller = readFileSync(
      resolve(
        'src/views/admin/digikala/components/bulk-become-seller-dialog.bulk-become-seller-dialog-controller.ts',
      ),
      'utf8',
    );
    expect(controller).toContain('resolveTransferTransportStatus');
    expect(controller).not.toContain('status: failed ? 422 : 200');
  });

  it('keeps creation chunks conservative on the server for the seller rate limit', () => {
    const controller = readFileSync(
      resolve(
        'src/views/admin/digikala/components/bulk-become-seller-dialog.bulk-become-seller-dialog-controller.ts',
      ),
      'utf8',
    );
    const route = readFileSync('src/app/api/digikala/become-seller/route.ts', 'utf8');
    const operation = readFileSync('src/services/digikala/transfer-operation.ts', 'utf8');
    expect(controller).not.toContain('const chunkSize = 2');
    expect(operation).toContain('chunks(input.variants, CHUNK_SIZE)');
    expect(route).not.toContain('readAttempt <= 5');
    expect(route).not.toContain('readAttempt < 5');
  });

  it('uses the shared canonical source-row converter for bulk preview and submit', () => {
    const controller = readFileSync(
      resolve(
        'src/views/admin/digikala/components/bulk-become-seller-dialog.bulk-become-seller-dialog-controller.ts',
      ),
      'utf8',
    );
    expect(controller).toContain('sourceSnapshotVariantsToTransferRows');
    expect(controller).toContain('@/services/digikala/transfer-source-rows');
    expect(controller).toContain('sourceSnapshotVariantsToTransferRows(j.snapshot)');
  });

  it('uses the same canonical source-row converter for single preview and submit', () => {
    const controller = readFileSync(
      resolve(
        'src/views/admin/digikala/components/become-seller-dialog.become-seller-dialog-controller.ts',
      ),
      'utf8',
    );
    expect(controller).toContain('sourceSnapshotVariantsToTransferRows');
    expect(controller).toContain('@/services/digikala/transfer-source-rows');
    expect(controller).toContain('sourceSnapshotVariantsToTransferRows(j.snapshot)');
  });

  it('re-applies destination theme mapping after source enrichment', () => {
    const controller = readFileSync(
      resolve(
        'src/views/admin/digikala/components/bulk-become-seller-dialog.bulk-become-seller-dialog-controller.ts',
      ),
      'utf8',
    );
    expect(controller).toContain('const enrichedVariantsForTarget =');
    expect(controller).toContain('enrichedVariantsByTarget.current.set');
    expect(controller).toContain('mappedEnrichedVariants');
  });

  it('guards bulk execution against duplicate clicks', () => {
    const controller = readFileSync(
      resolve(
        'src/views/admin/digikala/components/bulk-become-seller-dialog.bulk-become-seller-dialog-controller.ts',
      ),
      'utf8',
    );
    expect(controller).toContain('if (running || previewing || retrying) return;');
  });

  it('keeps definitive failures visible when a product also has pending read-backs', () => {
    const controller = readFileSync(
      resolve(
        'src/views/admin/digikala/components/bulk-become-seller-dialog.bulk-become-seller-dialog-controller.ts',
      ),
      'utf8',
    );
    expect(controller).toContain('const definitiveFailures = details.filter');
    expect(controller).not.toContain('status: pending ?');
  });

  it('never pretty-prints raw Digikala payloads in the single-transfer dialog', () => {
    expect(single()).not.toContain('JSON.stringify(preview');
    expect(single()).not.toContain('JSON.stringify(result.data');
  });

  it('does not reconcile the heavy variant table when confirmation changes', () => {
    const view = single();
    const table = readFileSync(
      resolve('src/views/admin/digikala/components/become-seller-dialog.variant-table.tsx'),
      'utf8',
    );
    const controller = readFileSync(
      resolve(
        'src/views/admin/digikala/components/become-seller-dialog.become-seller-dialog-controller.ts',
      ),
      'utf8',
    );
    expect(view).toContain('<BecomeSellerVariantTable');
    expect(view).not.toContain('rows.map((row)');
    expect(table).toContain('export const BecomeSellerVariantTable = memo(');
    expect(table).toContain('rows.map((row)');
    expect(controller).toContain('const updateRow = useCallback(');
    expect(controller).toContain('const updateRowSizeGuide = useCallback(');
    expect(controller).toContain('const getRowSizeGuideValue = useCallback(');
    expect(controller).toContain('const sizeGuideFields = useMemo(');
  });

  it('uses a bounded lightweight feed instead of polling the full error analytics report', () => {
    const feed = readFileSync(
      resolve('src/views/admin/digikala/components/live-error-feed.tsx'),
      'utf8',
    );
    const route = readFileSync(
      resolve('src/app/api/admin/error-logs/digikala-live/route.ts'),
      'utf8',
    );
    expect(feed).toContain('/api/admin/error-logs/digikala-live');
    expect(feed).not.toContain('/api/admin/error-logs?');
    expect(feed).not.toContain('setInterval');
    expect(route).toContain('.select({ source: 1, message: 1, statusCode: 1, createdAt: 1 })');
    expect(route).toContain('.limit(5)');
    expect(route).not.toContain('countDocuments');
    expect(route).not.toContain('aggregate(');
  });

  it('keeps decorative cross-panel chips off the live Digikala seller queues', () => {
    const route = readFileSync(
      resolve('src/app/api/digikala/products/[product_id]/vendors/route.ts'),
      'utf8',
    );
    const chips = readFileSync(
      resolve('src/views/admin/digikala/components/product-panel-presence.tsx'),
      'utf8',
    );
    expect(route).not.toContain('dgkGetProductVariants');
    expect(route).toContain('vendorId: { $in: vendors }');
    expect(route).toContain("source: 'database'");
    expect(route).toContain('private, max-age=30, stale-while-revalidate=60');
    expect(chips).not.toContain("cache: 'no-store'");
    expect(chips).toContain('در دیتابیس یافت نشد');
  });

  it('makes preview single-flight and explains active and timed-out attempts', () => {
    const controller = readFileSync(
      resolve(
        'src/views/admin/digikala/components/become-seller-dialog.become-seller-dialog-controller.ts',
      ),
      'utf8',
    );
    const view = single();
    expect(controller).toContain("if (step === 'preview' && previewAbortRef.current) return;");
    expect(controller).toContain('previewElapsedSeconds');
    expect(controller).toContain('previewTimedOut');
    expect(view).toContain('در حال بررسی پنل مقصد');
    expect(view).toContain('بررسی قبلی پس از ۳۵ ثانیه متوقف شد');
  });
});

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();

async function source(relativePath: string) {
  return readFile(path.join(root, relativePath), 'utf8');
}

/**
 * These guards used to read the variants view file directly, because that file
 * carried its own responsive table CSS. The four admin list pages now share one
 * implementation in `components/admin`, so the same properties are asserted
 * where they actually live — otherwise the guard passes on a file that no
 * longer decides anything.
 */
describe('admin list layout guards', () => {
  it('keeps the shared list scrollable on desktop rather than clipping modules', async () => {
    const list = await source('src/components/admin/data-list.tsx');
    const styles = await source('src/styles/tailwind.css');

    expect(list).toContain('overflow-x-visible');
    expect(list).toContain('md:overflow-x-auto');
    expect(styles).toContain('.padira-data-list-table');
  });

  it('turns rows into cards below the table breakpoint', async () => {
    const styles = await source('src/styles/tailwind.css');

    // The row is a grid below md and a real table-row on desktop. Without
    // this the products table rendered 699px wide inside a 311px viewport.
    expect(styles).toContain('.padira-data-list-table .admin-row');
    expect(styles).toContain('grid-template-columns: var(--data-list-mobile-grid)');
    expect(styles).toContain('display: table-row');
    // The desktop min-width must not leak below md, or the cards inherit it and
    // reintroduce the sideways scroll they exist to remove.
    expect(styles).toContain('min-width: var(--data-list-min-width)');
    // Column headers are hidden on mobile; per-field labels take over.
    expect(styles).toContain('.padira-data-list-table .admin-head');
    expect(styles).toContain('display: table-header-group');
    expect(styles).toContain('display: none');
  });

  it('keeps the bulk-action bar sticky while a long list scrolls', async () => {
    const toolbars = await source('src/components/admin/toolbars.tsx');

    expect(toolbars).toContain('sticky top-0');
    // Opaque, so rows scrolling underneath do not show through the bar's text.
    expect(toolbars).toContain('bg-card');
  });

  it('shows full product titles and wraps long identifiers inside the column', async () => {
    const tokens = await source('src/components/admin/admin-tokens.ts');
    const columns = await source('src/views/admin/catalog/variants/variants-columns.tsx');

    expect(tokens).toContain("overflowWrap: 'anywhere'");
    expect(columns).toContain('adminFullTextSx');
    expect(columns).not.toContain('clampLinesSx');
  });

  it('never labels a variant cell that already labels itself', async () => {
    const columns = await source('src/views/admin/catalog/variants/variants-columns.tsx');

    // The inventory editor renders a TextField labelled "موجودی اصلی". Without
    // `hideLabel` the mobile card printed that field name twice.
    expect(columns).toMatch(/key: 'inventory',[\s\S]*?hideLabel: true/);
  });

  it('keeps marketplace controls from overflowing narrow layouts', async () => {
    const row = await source(
      'src/views/admin/catalog/variants/marketplace-controls.service-row-view.tsx',
    );
    const controls = await source('src/views/admin/catalog/variants/marketplace-controls.tsx');
    const columns = await source('src/views/admin/catalog/variants/variants-columns.tsx');
    const view = await source('src/views/admin/catalog/variants/index.variants-view-view.tsx');

    // Whitespace-tolerant: the guard is that the grid collapses to one column on
    // xs, not that Prettier keeps the object on a single line.
    expect(row).toMatch(/gridTemplateColumns: \{\s*xs: '1fr'/);
    expect(row).toContain("width: { xs: '100%', md: 180 }");
    expect(row).toContain("whiteSpace: 'nowrap'");
    expect(controls).toContain(
      "gridTemplateColumns: { xs: '1fr', xl: 'repeat(2, minmax(0, 1fr))' }",
    );
    expect(controls).not.toContain('maxWidth: 260');
    expect(columns).not.toContain("key: 'services'");
    expect(view).not.toContain('renderRowDetail');
    expect(view).toContain('<AdminPage maxWidth={false}>');
    expect(view).toContain('minWidth={onSelect ? 720 : 1280}');
  });

  it('keeps marketplace controls visually staged and attribute labels readable', async () => {
    const row = await source(
      'src/views/admin/catalog/variants/marketplace-controls.service-row-view.tsx',
    );
    const attributes = await source('src/views/admin/catalog/variants/variant-attributes.ts');

    expect(row).toContain('اطلاعات پایهٔ پلتفرم');
    expect(row).toContain('تخفیف و زمان‌بندی');
    expect(row).toContain('borderInlineStart: 3');
    expect(attributes).toContain("size: 'سایز'");
    expect(attributes).toContain("pattern: 'طرح'");
  });

  it('offers an accessible product-grouped variant display without changing the flat mode', async () => {
    const view = await source('src/views/admin/catalog/variants/index.variants-view-view.tsx');
    const state = await source('src/views/admin/catalog/variants/use-variant-view-state.ts');
    const grouped = await source('src/views/admin/catalog/variants/variants-grouped-view.tsx');

    expect(view).toContain('نمایش محصولی');
    expect(view).toContain('نمایش واریانتی');
    expect(view).toContain('<VariantsGroupedView');
    expect(state).toContain("VariantDisplayMode = 'variant' | 'product'");
    expect(grouped).toContain('<Accordion');
    expect(grouped).toContain('aria-label="فهرست محصولی تنوع‌ها"');
  });
});

describe('variant filter and stock update guards', () => {
  it('does not throttle automatic page and filter loads after a manual refresh', async () => {
    const loader = await source('src/views/admin/catalog/variants/use-variant-inventory-loader.ts');

    expect(loader).toContain('function handleLoadInventory(force = false)');
    expect(loader).toContain('if (!force && now - lastLoadStartedAtRef.current < 750) return;');
    expect(loader).toContain('useEffect(() => handleLoadInventory(true)');
  });

  it('uses aggregation $not correctly for the no-mismatch filter', async () => {
    const service = await source('src/services/catalog/variantsService.ts');
    expect(service).toContain('$expr: { $not: [mismatchExpression] }');
  });

  it('sorts the complete variant result before pagination', async () => {
    const service = await source('src/services/catalog/variantsService.ts');
    const api = await source('src/app/api/admin/catalog/variants/route.ts');
    const filters = await source('src/views/admin/catalog/variants/variants-filters.tsx');

    expect(service).toContain("opts.sort === 'name-asc'");
    expect(service).toContain("opts.sort === 'price-desc'");
    expect(service).toContain("opts.sort === 'stock-asc'");
    expect(api).toContain("params.get('sort')");
    expect(filters).toContain('مرتب‌سازی');
    expect(filters).toContain('آخرین تغییر');
  });

  it('canonicalizes imported marketplace color labels from the product type catalog', async () => {
    const service = await source('src/services/catalog/variantsService.ts');
    expect(service).toContain('productTypeAttributes');
    expect(service).toContain('canonicalizeColorInput(');
    expect(service).toContain('buildColorMap(colorAttribute)');
    expect(service).toContain('variant.colorName = canonical.colorName');
  });

  it('supports multi-value attributes in bulk edits', async () => {
    const route = await source('src/app/api/admin/catalog/variants/bulk/route.ts');
    const controller = await source(
      'src/views/admin/catalog/variants/index.variants-view-controller.ts',
    );
    const payloadBuilder = await source(
      'src/views/admin/catalog/variants/variants-bulk-payload.ts',
    );
    const dialogs = await source('src/views/admin/catalog/variants/variants-dialogs.tsx');
    const attributeEditor = await source(
      'src/views/admin/catalog/variants/bulk-attribute-editor.tsx',
    );

    expect(route).toContain('z.array(z.string().trim().min(1).max(160))');
    expect(controller).toContain('buildBulkAttributePatch');
    expect(payloadBuilder).toContain('input.multiple ? values');
    expect(dialogs).toContain('<BulkAttributeEditor');
    expect(attributeEditor).toContain('چندمقداری');
  });

  it('does not drop attributes when a large bulk edit uses the stock queue', async () => {
    const controller = await source(
      'src/views/admin/catalog/variants/index.variants-view-controller.ts',
    );
    const route = await source('src/app/api/admin/catalog/variants/bulk/route.ts');

    expect(controller).toContain(
      'ids.length > 20 && !payload.price && !payload.discount && !payload.attributePatch',
    );
    expect(route).toContain('targetFinal >= targetBase');
    expect(controller).toContain('قیمت نهایی تخفیف معتبر نیست');
  });

  it('keeps per-variant bulk failures visible for retry instead of closing silently', async () => {
    const controller = await source(
      'src/views/admin/catalog/variants/index.variants-view-controller.ts',
    );
    const dialogs = await source('src/views/admin/catalog/variants/variants-dialogs.tsx');
    const report = await source('src/views/admin/catalog/variants/bulk-apply-report-alert.tsx');

    expect(controller).toContain('setBulkApplyReport({ succeeded: ok, partial, failed });');
    expect(controller).toContain('if (!fail) {');
    expect(dialogs).toContain('<BulkApplyReportAlert report={bulkApplyReport} />');
    expect(report).toContain('نتیجهٔ اعمال:');
    expect(report).toContain('report.failed.slice(0, 50)');
  });

  it('supports clearing a site discount without sending a fake marketplace promotion', async () => {
    const route = await source('src/app/api/admin/catalog/variants/bulk/route.ts');
    const controller = await source(
      'src/views/admin/catalog/variants/index.variants-view-controller.ts',
    );
    const dialogs = await source('src/views/admin/catalog/variants/variants-dialogs.tsx');

    expect(route).toContain('z.number().nonnegative().max(99)');
    expect(route).toContain('پاک‌کردن تخفیف فقط برای سایت پشتیبانی می‌شود');
    expect(route).toContain('clearingSiteDiscount');
    expect(controller).toContain('targets: [...PADIRA_SITE_ONLY_TARGETS]');
    expect(dialogs).toContain("setBulkDiscountPercent('0')");
  });

  it('shows active reservation conflicts during bulk stock preview', async () => {
    const route = await source('src/app/api/admin/catalog/variants/bulk/route.ts');
    expect(route).toContain('getInventoryReservations(beforeVariant.inventory)');
    expect(route).toContain('موجودی اصلی نمی‌تواند کمتر از مجموع رزرو فعال');
  });

  it('renders the terminal bulk-job result instead of losing queued failures', async () => {
    const controller = await source(
      'src/views/admin/catalog/variants/index.variants-view-controller.ts',
    );
    const bulkJobHook = await source('src/views/admin/catalog/variants/use-variant-bulk-job.ts');
    expect(controller).toContain('useVariantBulkJob');
    expect(bulkJobHook).toContain('const result = job?.result');
    expect(bulkJobHook).toContain('setBulkApplyReport({');
    expect(bulkJobHook).toContain('خواندن وضعیت عملیات گروهی سه بار ناموفق بود');
  });

  it('previews bulk discount values independently for every selected site', async () => {
    const route = await source('src/app/api/admin/catalog/variants/bulk/route.ts');
    const dialogs = await source('src/views/admin/catalog/variants/variants-dialogs.tsx');
    const preview = await source('src/views/admin/catalog/variants/bulk-edit-preview.tsx');
    expect(route).toContain('const previewSitePrices = selectedPreviewSites.map');
    expect(route).toContain('discountAmount');
    expect(dialogs).toContain('<BulkEditPreview rows={bulkEditPreview} />');
    expect(preview).toContain('Array.isArray(after.sitePrices)');
  });

  it('keeps the page checkbox correct when selections span multiple pages', async () => {
    const controller = await source(
      'src/views/admin/catalog/variants/index.variants-view-controller.ts',
    );
    const selection = await source('src/views/admin/catalog/variants/use-variant-selection.ts');
    expect(controller).toContain('useVariantSelection(selectableIds)');
    expect(selection).toContain('visibleIds.every((id) => selectedIds.has(id))');
    expect(controller).toContain('Selection survives pagination');
  });

  it('keeps active bulk mutations site-only', async () => {
    const controller = await source(
      'src/views/admin/catalog/variants/index.variants-view-controller.ts',
    );
    expect(controller).toContain('const PADIRA_SITE_ONLY_TARGETS = [...PADIRA_CATALOG_TARGETS];');
    expect(controller).toContain('payload.activeTargets = [...PADIRA_SITE_ONLY_TARGETS];');
    expect(controller).toContain('vendorTargets: {},');
    expect(controller).not.toContain('vendorTargets: bulkVendorTargets');
  });

  it('does not send disabled external scope through the dedicated bulk discount action', async () => {
    const controller = await source(
      'src/views/admin/catalog/variants/index.variants-view-controller.ts',
    );
    expect(controller).toContain('ids,\n        sync: false,\n        vendorTargets: {},');
    expect(controller).toContain('targets: [...PADIRA_SITE_ONLY_TARGETS]');
  });

  it('batches the dedicated bulk discount action to avoid large-request timeouts', async () => {
    const controller = await source(
      'src/views/admin/catalog/variants/index.variants-view-controller.ts',
    );
    const bulkOperations = await source(
      'src/views/admin/catalog/variants/variants-bulk-operations.ts',
    );
    expect(controller).toContain('executeBulkBatches(ids, async (batch)');
    expect(bulkOperations).toContain('chunkVariantIds(ids, batchSize)');
    expect(bulkOperations).toContain('return summarizeBulkResults(results);');
    expect(controller).toContain('setBulkApplyReport({ succeeded: ok, partial, failed });');
  });

  it('continues later bulk batches after an individual request fails', async () => {
    const bulkOperations = await source(
      'src/views/admin/catalog/variants/variants-bulk-operations.ts',
    );
    expect(bulkOperations).toContain('error instanceof Error ? error.message : errorMessage');
    expect(bulkOperations).toContain('failed: batch.map((id) => ({');
  });

  it('calculates percentage price edits from each marketplace row price', async () => {
    const route = await source('src/app/api/admin/catalog/variants/bulk/route.ts');
    expect(route).toContain('function calculatePriceChange(');
    expect(route).toContain('const targetPrice = calculatePriceChange');
    expect(route).toContain('mode: price.mode');
    expect(route).toContain('price: 1, referencePrice: 1');
  });

  it('keeps vendor selection semantics consistent for bulk rollback snapshots', async () => {
    const operation = await source('src/services/catalog/bulk-variant-operation.ts');
    expect(operation).toContain('function vendorIsSelected(');
    expect(operation).toContain('selected === undefined || selected.includes(String(vendorId))');
    expect(operation).toContain("vendorIsSelected(vendorTargets, 'dgk', row.vendorId)");
  });

  it('does not validate an unselected site when previewing marketplace-only discounts', async () => {
    const route = await source('src/app/api/admin/catalog/variants/bulk/route.ts');
    expect(route).toContain("if (discount && discount.targets.includes('site')) {");
    expect(route).toContain("discount && discount.targets.includes('site')");
  });

  it('keeps legacy booth targeting as a non-rendered compatibility surface', async () => {
    const selector = await source(
      'src/views/admin/catalog/variants/bulk-vendor-targets-selector.tsx',
    );
    expect(selector).toContain('return null');
    const dialogs = await source('src/views/admin/catalog/variants/variants-dialogs.tsx');
    expect(dialogs).not.toContain('onVendorChange');
  });

  it('deduplicates bulk variant ids and bounds direct API payloads', async () => {
    const route = await source('src/app/api/admin/catalog/variants/bulk/route.ts');
    expect(route).toContain(".max(10_000, 'حداکثر ۱۰٬۰۰۰ واریانت در هر عملیات مجاز است')");
    expect(route).toContain('const ids = Array.from(new Set(parsedIds));');
  });

  it('invalidates bulk preview when site or booth scope changes', async () => {
    const dialogs = await source('src/views/admin/catalog/variants/variants-dialogs.tsx');
    const targets = await source('src/views/admin/catalog/variants/bulk-edit-targets-panel.tsx');
    expect(dialogs).toContain('setBulkEditPreview([]);');
    expect(dialogs).toContain('<BulkEditTargetsPanel');
    expect(targets).toContain('onVendorChange');
  });

  it('applies duplicate and size guards to the queued stock editor too', async () => {
    const queue = await source('src/app/api/admin/catalog/variants/bulk/job/route.ts');
    expect(queue).toContain('new Set(');
    expect(queue).toContain('.map((id: unknown) => String(id).trim())');
    expect(queue).toContain('ids.length > 10_000');
  });

  it('requeues failed items from durable bulk-edit requests', async () => {
    const retryRoute = await source('src/app/api/admin/catalog/variants/bulk/job/[id]/route.ts');
    expect(retryRoute).toContain("siteRequest?.kind === 'bulk-variant-edit'");
    expect(retryRoute).toContain("bulk-variant-edit:retry:${id}:${ids.join(',')}");
    expect(retryRoute).toContain('Array.from(new Set(ids))');
  });

  it('allows quantity preview while keeping the audit reason mandatory for apply', async () => {
    const route = await source('src/app/api/admin/catalog/variants/bulk/route.ts');
    expect(route).toContain('quantity !== undefined && !stockChangeReason?.trim() && !dryRun');
    expect(route).toContain('A dry-run only validates the requested quantity');
  });

  it('does not activate a Digikala listing as a side effect of stock sync', async () => {
    const service = await source('src/services/digikala/veriant-update.ts');
    const stockFunction = service.slice(
      service.indexOf('export async function updateDgkVariantStockById'),
    );
    expect(stockFunction).not.toContain(
      "path: ['variants', String(Math.floor(dgikalaVariantId)), 'activation']",
    );
    expect(stockFunction).not.toContain(
      "path: ['variants', String(Math.floor(dgkVariantId)), 'activation']",
    );
  });
});

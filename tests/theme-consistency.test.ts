import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();

async function source(relativePath: string) {
  return readFile(path.join(root, relativePath), 'utf8');
}

describe('theme consistency guards', () => {
  // The site is single-scheme (light only). This used to assert the opposite —
  // that theme.ts branched on `palette.mode === 'dark'` — back when a dark scheme
  // was registered and was in fact the default a first-time visitor got.
  it('stays single-scheme: no dark colour scheme is registered', async () => {
    const schema = await source('src/theme/schema/index.ts');
    const appTheme = await source('src/theme/index.tsx');

    // Match the code, not the prose — these files explain the removal in
    // comments, so a bare `toContain('dark')` would match its own rationale.
    expect(schema).not.toContain("from './dark'");
    expect(schema).not.toMatch(/^\s*dark,?$/m);
    // No mode branching left in the theme now that there is only one scheme.
    expect(await source('src/theme/theme.ts')).not.toContain("palette.mode === 'dark'");
    // A first paint must be light; `defaultMode="dark"` here is what made new
    // visitors land on a dark page.
    expect(appTheme).toContain('defaultMode="light"');
    expect(appTheme).not.toContain('defaultMode="dark"');
  });

  it('keeps the page and card surfaces on the Padira warm-neutral palette', async () => {
    const light = await source('src/theme/schema/light.ts');
    const { padiraBrandTokens } = await import('@/theme/padira-tokens');

    expect(light).toContain('default: padiraBrandTokens.semantic.background');
    expect(light).toContain('paper: padiraBrandTokens.semantic.card');
    expect(padiraBrandTokens.semantic.background).toBe('#FFF8EC');
    expect(padiraBrandTokens.semantic.card).toBe('#FFFDF8');
  });

  it('avoids fixed light placeholders in public product/search surfaces', async () => {
    const files = await Promise.all([
      source('src/views/search/components/search-result-card.tsx'),
      source('src/views/search/components/product.tsx'),
      source('src/views/compare/index.tsx'),
      source('src/views/product/components/ProductBundle.tsx'),
      source('src/components/smart-popup/SmartPopup.tsx'),
    ]);

    files.forEach((file) => {
      // `grey.100` is no longer forbidden. This guard dates from the dual-scheme
      // era, when a fixed light grey stayed light in dark mode; the site is
      // single-scheme now (see the guard above), and `grey.100` is the palette
      // token the whole redesign uses for inset wells and skeletons. A literal
      // hex here would still be wrong, which is what the checks below catch.
      expect(file).not.toContain("bgcolor: 'warning.50'");
      expect(file).not.toMatch(/bgcolor: '#[0-9a-fA-F]{6}'/);
    });
  });

  it('keeps search and orders surfaces tied to shared semantic surfaces', async () => {
    const files = await Promise.all([
      source('src/views/search/components/search-result-card.tsx'),
      source('src/views/search/components/product.tsx'),
      source('src/views/orders/index.orders-view-view.tsx'),
    ]);

    files.forEach((file) => {
      expect(file).not.toContain("bgcolor: 'action.hover'");
    });
    expect(files[0]).toContain("borderColor: 'divider'");
    expect(files[2]).toContain("borderColor: 'divider'");
  });

  it('keeps the mobile storefront navigation on the shared shell surface', async () => {
    const mobileNav = await source('src/layout/core/mobile-bottom-nav.client.tsx');

    expect(mobileNav).toContain('shellSurfaceSx');
    expect(mobileNav).toContain("borderColor: 'divider'");
    expect(mobileNav).not.toContain('boxShadow:');
  });

  it('keeps operational cards and charts free of decorative lift', async () => {
    const holoo = await source(
      'src/views/admin/holoo/tabs/StoreInvoicesTab.store-invoices-tab-view.tsx',
    );
    const accounting = await source('src/views/admin/accounting/components/FinancialCharts.tsx');

    expect(holoo).toContain('borderRadius: 1');
    expect(accounting).toContain("boxShadow: 'none'");
  });

  it('keeps dashboard and label headers on the shared admin surface', async () => {
    const dashboard = await source('src/views/admin/dashboard/index.page-view.tsx');
    const labels = await source('src/views/admin/labels/index.labels-view.tsx');

    expect(dashboard).toContain('@/components/ui/card');
    expect(dashboard).toContain('border-border');
    expect(dashboard).not.toContain('0 18px 55px');
    expect(labels).toContain('adminCardSx');
    expect(labels).not.toContain('linear-gradient');
  });

  it('keeps order dialogs and invoice tables on compact operational chrome', async () => {
    const dialog = await source(
      'src/views/admin/orders/components/SnappPayUpdateDialog.snapp-pay-update-dialog-view.tsx',
    );
    const lines = await source('src/views/admin/orders/components/InvoiceLinesTable.tsx');

    expect(dialog).not.toContain('linear-gradient');
    expect(dialog).toContain('<DialogContent');
    expect(dialog).toContain('rounded-lg');
    expect(lines).toContain('rounded-lg');
  });

  it('keeps marketplace health and messaging headers on the shared admin surface', async () => {
    const health = await source('src/views/admin/marketplace-health/index.tsx');
    const healthHero = await source(
      'src/views/admin/marketplace-health/components/MarketplaceHealthHero.tsx',
    );
    const bale = await source('src/views/admin/bale/index.tsx');
    const healthSurface = `${health}\n${healthHero}`;

    expect(healthSurface).toContain('adminCardSx');
    expect(healthSurface).not.toContain('radial-gradient');
    expect(bale).toContain('adminCardSx');
    expect(bale).not.toContain('radial-gradient');
  });

  it('keeps homepage promotional surfaces aligned with palette channels', async () => {
    // `shopping-guide.tsx` and `home-hero.tsx` were dropped by the shell redesign
    // — both were unreachable from any route. The surviving promotional surfaces
    // still have to stay on palette channels.
    const files = await Promise.all([
      source('src/views/home/components/categories.tsx'),
      source('src/views/home/components/discount.tsx'),
    ]);

    files.forEach((file, index) => {
      // Colour now comes from the shared section card rather than being mixed in
      // each section, so the guard is "no hand-written colour here" plus the
      // delegation, instead of naming a specific channel variable.
      if (index === 0) {
        // The live reference renders categories as a bare horizontal rail;
        // adding a titled card here changes both its height and 40px rhythm.
        expect(file).toContain('StoreCategoryCircles');
        expect(file).not.toContain('SectionCard');
      } else {
        expect(file).toContain('SectionCard');
      }
      expect(file).not.toMatch(/#[0-9a-fA-F]{6}\b/);
      expect(file).not.toMatch(/rgba?\(\s*\d/);
      expect(file).not.toContain("bgcolor: 'action.hover'");
    });
  });

  it('keeps discount carousel cards compact and free of marketplace sub-cards', async () => {
    const discountClient = await source('src/views/home/components/discount-client.tsx');

    expect(discountClient).toContain("display: 'flex'");
    expect(discountClient).toContain("overflowX: 'auto'");
    expect(discountClient).toContain("'0 0 calc((100% - 64px) / 5)'");
  });

  it('keeps category and search surfaces visible and grid-based in light mode', async () => {
    const [categories, searchBox, searchView, storeGrid, storeFilters, storeSort] =
      await Promise.all([
        source('src/views/home/components/categories.tsx'),
        source('src/components/search/index.tsx'),
        source('src/views/search/index.tsx'),
        source('src/views/store/components/grid-client.tsx'),
        source('src/views/store/components/filters.tsx'),
        source('src/views/store/components/sort.tsx'),
      ]);

    // Categories dropped its bespoke 2/3/4/7-column grid for the same circular
    // row `/store` and the category pages use, so all three present a category
    // identically. The scroll container lives in that shared component.
    expect(categories).toContain('StoreCategoryCircles');
    expect(categories).not.toContain('SectionCard');
    // Reference search field: #f3f3f3, 8px radius, no border or shadow.
    expect(searchBox).toContain("bgcolor: 'grey.200'");
    expect(searchBox).toContain('border: 0');
    expect(searchBox).toContain("boxShadow: 'none'");
    expect(searchBox).not.toContain(
      "border: '1px solid rgba(var(--mui-palette-primary-mainChannel) / 0.14)'",
    );
    expect(searchView).toContain("display: 'grid'");
    // Results are a uniform grid. This used to assert the opposite — a `span 2`
    // cell for the first product plus a 12px `translateY` on every fifth result
    // — which made a page of results read as broken instead of comparable.
    expect(searchView).not.toContain("scope === 'product' && index === 0");
    expect(searchView).not.toContain('translateY(12px)');
    expect(storeGrid).toContain('spacing={{ xs: 0.75, sm: 1, md: 1.25 }}');
    // PLP controls use a comfortable 44px target and semantic shadcn tokens.
    expect(storeFilters).toContain("from '@/components/ui/button'");
    expect(storeFilters).toContain('min-h-11');
    expect(storeFilters).toContain('border-input');
    expect(storeSort).toContain("from '@/components/ui/select'");
    expect(storeSort).toContain('h-11');
    expect(storeSort).toContain('border-input');
  });
});

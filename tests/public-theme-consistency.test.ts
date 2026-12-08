import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs/promises';

describe('public theme consistency', () => {
  it('keeps public-facing product and store surfaces aligned with the active theme', async () => {
    const fs = await import('node:fs/promises');
    const productCard = await fs.readFile(
      'src/components/product/card.product-card-view.tsx',
      'utf8',
    );
    const storePage = await fs.readFile('src/app/(public)/store/page.tsx', 'utf8');

    expect(productCard).toContain("bgcolor: 'background.paper'");
    // The image well moved from a translucent `background.default` wash to the
    // neutral grey token. Still theme-driven — which is what this guard is for —
    // but a flat surface, so a `contain` product photo sits on an even field
    // instead of a tint that shifted with the page background.
    expect(productCard).toContain("bgcolor: 'grey.100'");
    expect(productCard).not.toContain('rgba(18, 16, 13, 0.58)');
    expect(productCard).not.toContain('rgba(18, 16, 13, 0.64)');

    // The redesign replaced the gradient banner with a flat Digikala-style
    // listing; its chrome comes from palette tokens rather than literal colors.
    expect(storePage).toContain("bgcolor: 'secondary.main'");
    expect(storePage).toContain("color: 'text.secondary'");
    expect(storePage).not.toContain('rgba(18,16,13,0.98)');
    expect(storePage).not.toContain('rgba(251,146,60,0.8)');
  });

  it('keeps the shared product card on surface tokens and semantic text colors', async () => {
    const productCard = await fs.readFile(
      'src/components/product/card.product-card-view.tsx',
      'utf8',
    );

    expect(productCard).toContain('surfaceCardSx');
    expect(productCard).toContain("color: 'text.secondary'");
    expect(productCard).not.toContain("color: '#888'");
    expect(productCard).not.toContain('rgba(165, 42, 42');
  });

  it('keeps product variant controls readable and theme-driven', async () => {
    const [colorControl, attributeControl] = await Promise.all([
      fs.readFile('src/views/product/components/ColorAttributeControl.tsx', 'utf8'),
      fs.readFile('src/views/product/components/AttributeControl.tsx', 'utf8'),
    ]);

    expect(colorControl).toContain('readableTextColor');
    expect(colorControl).toContain('--mui-palette-common-blackChannel');
    expect(attributeControl).toContain("from '@/components/ui/button'");
    expect(attributeControl).toContain("'border-primary bg-primary/10 text-foreground'");
    expect(attributeControl).toContain("'border-input bg-card text-foreground'");
    expect(attributeControl).not.toContain("color: '#53565a'");
  });

  it('keeps order surfaces flat and connected to the shared card language', async () => {
    const summary = await fs.readFile('src/views/orders/components/SummaryCard.tsx', 'utf8');
    const order = await fs.readFile('src/views/orders/components/OrderCard.tsx', 'utf8');

    expect(summary).toContain('surfaceCardSx');
    expect(summary).not.toContain('radial-gradient');
    expect(summary).not.toContain('linear-gradient');
    expect(order).toContain('surfaceCardSx');
    expect(order).not.toContain("boxShadow: '0 4px 18px");
  });

  it('keeps blog shell and empty states on semantic surfaces', async () => {
    const hero = await fs.readFile('src/views/blog/components/hero.tsx', 'utf8');
    const grid = await fs.readFile('src/views/blog/components/post-grid.tsx', 'utf8');

    expect(hero).toContain("bgcolor: 'background.paper'");
    expect(hero).toContain("sx={{ borderColor: 'divider' }}");
    expect(hero).not.toContain('radial-gradient');
    expect(hero).not.toContain('linear-gradient');
    expect(grid).toContain("bgcolor: 'action.hover'");
    expect(grid).not.toContain('linear-gradient');
  });

  it('keeps help and product questions readable on flat public surfaces', async () => {
    const help = await fs.readFile('src/views/help/index.tsx', 'utf8');
    const questions = await fs.readFile(
      'src/views/product/components/ProductQuestions.tsx',
      'utf8',
    );

    expect(help).toContain("bgcolor: 'background.paper'");
    expect(help).not.toContain('linear-gradient');
    expect(questions).toContain("borderColor: 'divider'");
    expect(questions).not.toContain('linear-gradient');
  });

  it('keeps payment confirmation and checkout surfaces compact', async () => {
    const payment = await fs.readFile('src/views/payment/index.tsx', 'utf8');
    const summary = await fs.readFile(
      'src/components/cart/CartSummary.cart-summary-view.tsx',
      'utf8',
    );

    expect(payment).toContain('borderRadius: 1');
    expect(summary).toContain('borderRadius: 1');
  });

  it('keeps reusable public overlays free of decorative background gradients', async () => {
    const popup = await fs.readFile('src/components/smart-popup/SmartPopup.tsx', 'utf8');
    const welcome = await fs.readFile('src/components/welcome/logic.tsx', 'utf8');
    const search = await fs.readFile('src/components/search/storefront-search.tsx', 'utf8');

    expect(popup).not.toContain('linear-gradient');
    expect(welcome).not.toContain('linear-gradient');
    expect(search).not.toContain('linear-gradient(110deg');
  });

  it('keeps public filters and transactional feedback on the shared compact chrome', async () => {
    const [blogFilters, storeFilters, cartPreview, orders, stockNotify] = await Promise.all([
      fs.readFile('src/views/blog/components/category-filter.tsx', 'utf8'),
      fs.readFile('src/views/store/components/filters.tsx', 'utf8'),
      fs.readFile('src/layout/components/cart-preview.tsx', 'utf8'),
      fs.readFile('src/views/orders/index.orders-view-view.tsx', 'utf8'),
      fs.readFile('src/views/product/components/StockNotifyForm.tsx', 'utf8'),
    ]);

    expect(blogFilters).toContain('borderRadius: 1');
    expect(blogFilters).toContain("boxShadow: 'none'");
    expect(storeFilters).toContain("from '@/components/ui/button'");
    expect(storeFilters).toContain("from '@/components/ui/drawer'");
    expect(storeFilters).toContain('min-h-11');
    expect(storeFilters).toContain('shadow-none');
    expect(cartPreview).toContain("boxShadow: 'none'");
    expect(orders).toContain('borderRadius: 1');
    expect(stockNotify).toContain('borderRadius: 1');
  });

  it('keeps comparison, review and loading placeholders in the same surface rhythm', async () => {
    const [compare, review, skeleton, lineItems] = await Promise.all([
      fs.readFile('src/views/compare/index.tsx', 'utf8'),
      fs.readFile('src/views/review/index.tsx', 'utf8'),
      fs.readFile('src/views/store/components/grid-skeleton.tsx', 'utf8'),
      fs.readFile('src/views/orders/components/OrderLineItems.tsx', 'utf8'),
    ]);

    expect(compare).toContain('borderRadius: 1');
    expect(review).toContain('borderRadius: 1');
    expect(skeleton).toContain('borderRadius: 1');
    expect(lineItems).toContain('borderRadius: 1');
  });

  it('gives deferred homepage sections a visible loading surface instead of a blank band', async () => {
    const lazyMount = await fs.readFile('src/components/lazy-mount.tsx', 'utf8');

    expect(lazyMount).toContain('aria-busy={!show}');
    expect(lazyMount).toContain('در حال بارگذاری بخش');
    expect(lazyMount).toContain("bgcolor: 'background.paper'");
    expect(lazyMount).toContain('borderRadius: 1');
  });
});

import { describe, expect, it } from 'vitest';

const read = async (path: string) => {
  const fs = await import('node:fs/promises');
  return fs.readFile(path, 'utf8');
};

const component = (name: string) => read(`src/views/product/components/${name}`);

describe('product page purchase focus', () => {
  it('keeps the buy box in its own column without overlapping the marketplace offer', async () => {
    const [tokens, grid, buyBox, purchaseBar] = await Promise.all([
      read('src/views/product/pdp-tokens.ts'),
      component('ProductMainGrid.tsx'),
      component('ProductBuyBox.tsx'),
      component('MobilePurchaseBar.tsx'),
    ]);

    // Three columns at lg, and the buy box keeps its own column at md — collapsing
    // it under the spec list is what the redesign set out to fix.
    expect(tokens).toContain(`lg: '"gallery summary buybox"'`);
    expect(tokens).toContain(`md: '"gallery buybox" "summary buybox"'`);
    expect(grid).toContain('PDP_MAIN_GRID_AREAS');
    expect(grid).toContain('PDP_MAIN_GRID_COLUMNS');

    // The marketplace offer follows this card in the same grid area. Keeping the
    // card itself sticky makes that sibling slide underneath it, so persistence
    // belongs to the independent purchase bar instead.
    expect(buyBox).not.toContain("position: { md: 'sticky' }");
    expect(buyBox).toContain('id="product-primary-purchase-action"');
    expect(purchaseBar).toContain("getElementById('product-primary-purchase-action')");
    expect(purchaseBar).toContain('intersectionRatio >= 0.5');

    // The CTA uses the shared accent button contract and remains full width.
    expect(buyBox).toContain("from '@/components/ui/button'");
    expect(buyBox).toContain('variant="default"');
    expect(buyBox).toContain('w-full');
    expect(buyBox).toContain('افزودن به سبد');
    expect(buyBox).toContain('عدد در انبار باقی مانده');
  });

  it('keeps the seller row driven by the resolved store name', async () => {
    const [rows, controller] = await Promise.all([
      component('ProductBuyBoxRows.tsx'),
      component('view.client.product-detail-client-controller.ts'),
    ]);
    // پادیرا and پادیرا share this codebase — a literal brand here would print
    // the wrong shop on one of the two storefronts, so the row's value has to be
    // the threaded prop rather than any string.
    expect(rows).toContain('label="فروشنده"');
    expect(rows).toContain('value={storeName}');
    expect(controller).toContain('storeName');
  });

  it('marks the external marketplace offer as a commercial outbound link', async () => {
    const offer = await read('src/components/product/digikala-offer.tsx');
    expect(offer).toContain('rel="noopener noreferrer nofollow sponsored"');
  });

  it('keeps the suggestion grids uniform and free of duplicate products', async () => {
    const [similar, suggestionGrid] = await Promise.all([
      component('similar.tsx'),
      component('ProductSuggestionGrid.tsx'),
    ]);

    expect(similar).toContain('جایگزین‌های اقتصادی‌تر');
    expect(similar).toContain('محصولات مشابه');

    // Every cell the same size: 2 / 3 / 4 per row. The old layout gave the first
    // card double width and nudged every third card down, which broke the price
    // and CTA alignment a comparison grid depends on.
    expect(suggestionGrid).toContain('size={{ xs: 6, sm: 4, md: 3 }}');
    // No per-card offset: every card in a row shares one baseline.
    expect(suggestionGrid).not.toContain('transform:');
    expect(similar).not.toContain('index === 0 ? 6 : 3');
    expect(similar).not.toContain('transform:');

    // The cheaper list is a filtered slice of the same ranked set, so its picks
    // have to be promoted out of the similar grid or they render twice.
    expect(similar).toContain('promoted');
    expect(similar).toContain('!promoted.has(item.id)');
    expect(similar).toContain('toWholeRows');
  });

  it('keeps the in-page section nav and specs table wired to real anchors', async () => {
    const [nav, stack, specs, quickSpecs] = await Promise.all([
      component('ProductSectionNav.tsx'),
      component('ProductSectionStack.tsx'),
      component('ProductSpecsTable.tsx'),
      component('ProductQuickSpecs.tsx'),
    ]);

    expect(nav).toContain("position: 'sticky'");
    expect(nav).toContain('IntersectionObserver');
    // Tabs whose section never rendered are dropped rather than left dead.
    expect(nav).toContain('document.getElementById(section.id)');

    ['product-specs', 'product-description', 'product-reviews', 'product-questions'].forEach((id) =>
      expect(stack).toContain(id),
    );
    expect(specs).toContain('id="product-specs"');
    // The short list and the full table now share one grouped public-spec
    // contract, so the two surfaces cannot drift apart.
    expect(specs).toContain('buildPublicProductSpecGroups');
    expect(specs).toContain('./product-spec-rows');
    expect(quickSpecs).toContain('#product-specs');
    expect(quickSpecs).toContain('buildPublicProductSpecGroups');
  });

  it('keeps the description open by default and the heavy sections collapsible', async () => {
    const [description, priceHistory, bundle, video, questions, reviews] = await Promise.all([
      component('ProductDescription.tsx'),
      component('ProductPriceHistory.tsx'),
      component('ProductBundle.tsx'),
      component('ProductVideo.tsx'),
      component('ProductQuestions.tsx'),
      component('ProductReviews.tsx'),
    ]);

    // Expanded with a fade-out clamp — it used to be a collapsed accordion, which
    // hid the description from every skim.
    expect(description).not.toContain('AccordionSummary');
    expect(description).toContain('CLAMP_HEIGHT');
    expect(description).toContain('مشاهده بیشتر');
    expect(description).toContain('& h2, & h3');

    // These stay collapsible so they don't push the buy box off screen.
    expect(priceHistory).toContain('AccordionSummary');
    expect(priceHistory).toContain('روند قیمت');
    expect(bundle).toContain('AccordionSummary');
    expect(bundle).toContain('خرید مکمل پیشنهادی');
    expect(video).toContain('AccordionSummary');
    expect(questions).toContain('AccordionSummary');
    expect(reviews).toContain('AccordionSummary');
  });

  it('keeps the mobile purchase bar and breadcrumb intact', async () => {
    const [mobileBar, breadcrumb] = await Promise.all([
      component('MobilePurchaseBar.tsx'),
      component('ProductBreadcrumb.tsx'),
    ]);

    expect(mobileBar).toContain('boxShadow');
    expect(mobileBar).toContain('خبرم کن');
    const backToTop = await read('src/components/back-to-top.tsx');
    expect(backToTop).toContain('--mobile-purchase-bar-height');
    expect(backToTop).toContain('+ 56px + env(safe-area-inset-bottom');
    expect(breadcrumb).toContain("display: 'flex'");
    expect(breadcrumb).toContain("overflowX: 'auto'");
    expect(breadcrumb).toContain('px: { xs: 3, md: 0 }');
  });

  it('keeps the public product page purchase-first and free of duplicate chrome', async () => {
    const [mobileBar, detailView, sectionStack, similar, colors] = await Promise.all([
      component('MobilePurchaseBar.tsx'),
      component('view.client.product-detail-client-view.tsx'),
      component('ProductSectionStack.tsx'),
      component('similar.tsx'),
      component('ColorAttributeControl.tsx'),
    ]);

    // The fixed bar owns its own conditional spacer. An unconditional spacer made
    // every product reserve an invisible second CTA above the mobile nav.
    expect(mobileBar).toContain('id="mobile-purchase-bar-spacer"');
    expect(detailView).not.toContain('var(--mobile-purchase-bar-height');
    expect(mobileBar).not.toContain('ContextHelpButton');

    // Trust copy is already present in the buy box; repeating a four-tile policy
    // panel and recently-viewed rail below the product only pushes the real CTA
    // and reviews further away.
    expect(sectionStack).not.toContain('import ProductPolicyBox');
    expect(sectionStack).not.toContain('import RecentlyViewed');
    expect(similar).toContain('MAX_FEATURED_RECOMMENDATIONS');

    // Color choices remain touchable but no longer consume a full square tile for
    // every option on narrow screens.
    expect(colors).toContain('min-h-12');
    expect(colors).toContain('minmax(68px, 1fr)');
  });

  it('splits the gallery into a desktop rail and a mobile swipe pager', async () => {
    const [gallery, pager, lightbox, actions] = await Promise.all([
      component('ProductGallery.tsx'),
      component('ProductGalleryPager.tsx'),
      component('ProductGalleryLightbox.tsx'),
      component('ProductGalleryActions.tsx'),
    ]);

    // Each layout renders at exactly one breakpoint range — no double-mounting.
    expect(gallery).toContain("display: { xs: 'block', md: 'none' }");
    expect(gallery).toContain("display: { xs: 'none', md: 'flex' }");
    expect(gallery).toContain('ProductGalleryPager');
    expect(gallery).toContain('ProductGalleryLightbox');

    // Mobile paging is CSS scroll-snap, and the dot comes from real scroll offset.
    expect(pager).toContain("scrollSnapType: 'x mandatory'");
    expect(pager).toContain('track.scrollLeft');

    // Fullscreen viewer with click-to-zoom anchored at the pointer.
    expect(lightbox).toContain('fullScreen');
    expect(lightbox).toContain('transformOrigin');
    expect(lightbox).toContain('ArrowLeft');

    // Share moved onto the gallery when ProductHeader was retired.
    expect(actions).toContain('اشتراک‌گذاری');
    expect(actions).toContain('useWishlist');
  });
});

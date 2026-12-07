import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();

async function source(relativePath: string) {
  return readFile(path.join(root, relativePath), 'utf8');
}

/**
 * A product grid only reads as a grid when the price and the buy button land on
 * the same line across every card in a row. Two parts of the card are optional —
 * the Digikala offer block (~74px) and the strike-through original price — and
 * when they sat *below* the price, a card that had one pushed its own price up
 * while its neighbours' stayed put. On the storefront that measured as a 163px
 * vs 83px gap between the price and the card's bottom edge in a single row.
 *
 * The fix is structural, not cosmetic: everything from the optional block down
 * lives in one `mt: 'auto'` group, so the optional parts grow upward and the
 * price/CTA pair stays pinned to the bottom. These assertions pin that ordering,
 * because reintroducing the old order is a one-line mistake that no type check
 * or unit test would otherwise catch.
 */
describe('product card bottom alignment', () => {
  const cardPath = 'src/components/product/card.product-card-view.tsx';

  it('anchors optional marketplace details and price as one bottom group', async () => {
    const view = await source(cardPath);

    // Exactly one bottom anchor: the group wrapper. If `mt: 'auto'` reappears on
    // the price row itself, the two anchors fight and the alignment regresses.
    const anchors = view.match(/mt:\s*'auto'/g) ?? [];
    expect(anchors).toHaveLength(1);

    const group = view.indexOf("mt: 'auto'");
    const digikala = view.indexOf('<DigikalaOffer');
    const price = view.indexOf('{formatPrice(finalPrice)}');

    expect(group).toBeGreaterThan(-1);
    expect(digikala).toBeGreaterThan(-1);
    expect(price).toBeGreaterThan(-1);

    // The anchor opens the group, then optional block and price.
    expect(group).toBeLessThan(digikala);
    expect(digikala).toBeLessThan(price);
  });

  it('keeps the optional Digikala block rendered once, above the price', async () => {
    const view = await source(cardPath);

    // It used to be easy to leave a stray second copy behind when moving it.
    const occurrences = view.match(/<DigikalaOffer/g) ?? [];
    expect(occurrences).toHaveLength(1);
  });

  it('stacks availability and price on narrow cards before returning to a row', async () => {
    const view = await source(cardPath);

    expect(view).toContain("direction={{ xs: 'column', sm: 'row' }}");
    expect(view).toContain("width: { xs: '100%', sm: 'auto' }");
  });
});

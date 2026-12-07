import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();

async function source(relativePath: string) {
  return readFile(path.join(root, relativePath), 'utf8');
}

/**
 * پادیرا and پادیرا run the same codebase from two repos, so shared screens
 * drift back into each other every time someone edits "the dashboard". They had
 * already converged once: same layout, same hero card, only the store name
 * differed.
 *
 * This repo is پادیرا — an operations dashboard built around a dense
 * `StatusRail`. پادیرا is a bento mosaic built around `BentoHero`. These
 * assertions fail loudly if this repo grows the other store's layout.
 *
 * The vocabulary these tests guard changed with the dashboard redesign: the
 * amber neon console (outer bloom, inner rim, engineering grid) was replaced by
 * flat cards and validated chart colours. The *identity* invariant is unchanged
 * and is what these assertions are really for.
 */
describe('پادیرا dashboard identity', () => {
  const viewPath = 'src/views/admin/dashboard/index.page-view.tsx';

  it('opens on the operations rail, not the other store’s bento hero', async () => {
    const view = await source(viewPath);

    expect(view).toContain('<StatusRail');
    expect(view).toContain("from './components/StatusRail'");
    // The bento mosaic belongs to پادیرا.
    expect(view).not.toContain('BentoHero');
  });

  it('names the store from data rather than a literal', async () => {
    const rail = await source('src/views/admin/dashboard/components/StatusRail.tsx');

    // The heading carries the store name, so the two dashboards read differently
    // — but it is threaded in, never written down. A literal here is exactly how
    // one repo ended up greeting operators with the other shop's name.
    expect(rail).toContain('{siteName}');
    expect(rail).not.toContain('پادیرا');
    expect(rail).not.toContain('پادیرا');
  });

  it('gives the metric bank a lead instrument rather than equal cards', async () => {
    const view = await source(viewPath);
    const tile = await source('src/views/admin/dashboard/components/StatTile.tsx');

    expect(view).toContain('lead={index === 0}');
    expect(tile).toContain('lead');
  });

  it('keeps the dashboard on theme tokens, with the neon vocabulary retired', async () => {
    const tokens = await source('src/views/admin/dashboard/dashboard-tokens.ts');
    const rail = await source('src/views/admin/dashboard/components/StatusRail.tsx');
    const tile = await source('src/views/admin/dashboard/components/StatTile.tsx');

    // Flat card chrome shared with the storefront, not a per-accent gradient deck.
    expect(tokens).toContain('dashboardCardSx');
    expect(tokens).toContain("borderColor: 'divider'");
    // Tabular figures: a column of numbers must not shimmer as values update.
    expect(tokens).toContain("fontVariantNumeric: 'tabular-nums'");

    // The glow vocabulary must not creep back in. Each of these was a real part
    // of the old console: two-layer box-shadow bloom, radial washes behind
    // figures, and the 44px engineering grid.
    for (const file of [rail, tile]) {
      expect(file).not.toContain('radial-gradient');
      expect(file).not.toContain('linear-gradient');
      expect(file).not.toMatch(/boxShadow:\s*`0 0 0 1px/);
    }
  });

  it('keeps chart colour decisions recorded, not improvised', async () => {
    const tokens = await source('src/views/admin/dashboard/dashboard-tokens.ts');

    // The series palette was run through the dataviz validator against both of
    // this project's real surfaces; the note is what stops the next edit from
    // swapping in an unvalidated hue.
    expect(tokens).toContain('SERIES');
    expect(tokens).toContain('#FFFFFF');
    expect(tokens).toContain('#1E1B17');
    // Status colours are NOT a categorical set here: error↔warning measured
    // ΔE 14.4 in normal vision, under the 15 floor, so colour alone cannot
    // carry status and every indicator ships an icon and a label.
    expect(tokens).toContain('STATUS_TOKEN');
  });
});

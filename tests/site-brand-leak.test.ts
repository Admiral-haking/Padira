import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * پادیرا and پادیرا run the SAME codebase from two repos. A brand name typed
 * directly into a shared component therefore appears on BOTH storefronts — which
 * is exactly how پادیرا's admin dashboard came to greet its operators with
 * "پادیرا", and how the other store's name ended up in the meta description of
 * every product page.
 *
 * These files must resolve the name at runtime (site settings / the site key)
 * rather than hard-code it. Comments are allowed to mention either brand — that is
 * how the constraint gets explained — so only executable lines are checked.
 */
const OTHER_BRANDS = ['پادیرا', 'پادیرا'];

/** Files that render or emit a store name to a user. */
const SHARED_SURFACES = [
  'src/views/admin/dashboard/index.page-view.tsx',
  'src/app/(public)/product/[slug]/page.tsx',
  'src/views/blog/post-jsonld.ts',
  'src/lib/bale-formatters.ts',
  'src/layout/core/footer.tsx',
  'src/app/layout.tsx',
];

function executableLines(relativePath: string): string[] {
  const source = readFileSync(join(process.cwd(), relativePath), 'utf8');
  const lines = source.split('\n');
  const out: string[] = [];
  let inBlockComment = false;

  for (const raw of lines) {
    let line = raw;
    if (inBlockComment) {
      const end = line.indexOf('*/');
      if (end === -1) continue;
      line = line.slice(end + 2);
      inBlockComment = false;
    }
    // Drop inline block comments, then anything after a line comment.
    line = line.replace(/\/\*.*?\*\//g, '');
    const blockStart = line.indexOf('/*');
    if (blockStart !== -1) {
      inBlockComment = true;
      line = line.slice(0, blockStart);
    }
    const lineComment = line.indexOf('//');
    if (lineComment !== -1) line = line.slice(0, lineComment);
    // JSX comments: {/* ... */} collapse to a bare `{}` after the strip above.
    if (line.trim() && line.trim() !== '{}') out.push(line);
  }

  return out;
}

describe('a shared surface must not hard-code either store name', () => {
  for (const file of SHARED_SURFACES) {
    it(`${file} resolves the store name at runtime`, () => {
      const offending = executableLines(file)
        .map((line, index) => ({ line: line.trim(), index }))
        .filter((entry) => OTHER_BRANDS.some((brand) => entry.line.includes(brand)));

      expect(
        offending,
        `Hard-coded store name in ${file}. Both repos share this file, so the name ` +
          `must come from site settings (resolveStoreName / appName / siteName), not a literal.`,
      ).toEqual([]);
    });
  }
});

describe('the resolver used to replace those literals', () => {
  it('exists and prefers configured appName over the site-key label', () => {
    const source = readFileSync(join(process.cwd(), 'src/services/settings/storeName.ts'), 'utf8');
    // appName must be consulted before the key label, or an operator renaming the
    // store in settings would silently keep seeing the built-in label.
    expect(source.indexOf('appName')).toBeLessThan(source.indexOf('siteLabel('));
  });

  it('falls back to something generic rather than to a brand', () => {
    const source = readFileSync(join(process.cwd(), 'src/services/settings/storeName.ts'), 'utf8');
    const fallback = source.match(/return '([^']+)';\s*\n\}/)?.[1];
    expect(fallback).toBeTruthy();
    expect(OTHER_BRANDS).not.toContain(fallback);
  });
});

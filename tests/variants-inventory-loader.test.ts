import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(process.cwd());

describe('variants inventory loader extraction', () => {
  it('keeps inventory loading and stale-response protection in a domain hook', () => {
    const controller = readFileSync(
      resolve(root, 'src/views/admin/catalog/variants/index.variants-view-controller.ts'),
      'utf8',
    );
    const hook = readFileSync(
      resolve(root, 'src/views/admin/catalog/variants/use-variant-inventory-loader.ts'),
      'utf8',
    );
    expect(controller).toContain("'./use-variant-inventory-loader'");
    expect(controller).not.toContain('lastLoadStartedAtRef');
    expect(controller).not.toContain('window.setInterval(refresh, 15_000)');
    expect(hook).toContain('useVariantInventoryLoader');
    expect(hook).toContain('loadRequestRef');
  });
});

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const controller = readFileSync(
  'src/views/admin/digikala/components/variant.variant-controller.ts',
  'utf8',
);
const loadingService = readFileSync(
  'src/views/admin/digikala/components/variant-loading.ts',
  'utf8',
);
const compareController = readFileSync(
  'src/views/admin/digikala/components/compare-variants.compare-dgk-variants-controller.ts',
  'utf8',
);

describe('Digikala import seller-code UI contract', () => {
  it('does not mark a copied site code as remotely registered', () => {
    expect(controller).toContain('site_supplier_code: accountingCode');
    expect(controller).toContain("!String(row?.site_supplier_code ?? '').trim()");
  });

  it('bounds both upstream variant and accounting-prefix loading', () => {
    expect(loadingService).toContain('digikala_variants_timeout');
    expect(loadingService).toContain('timeoutMs');
  });

  it('bounds the compare dialog requests too', () => {
    expect(compareController).toMatch(/timeout:\s*COMPARE_TIMEOUT_MS/);
    expect(compareController).toMatch(/timeout:\s*BARCODE_PREFIXES_TIMEOUT_MS/);
  });
});

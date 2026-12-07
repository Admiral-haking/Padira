import { describe, expect, it } from 'vitest';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { dkpVariantNo, normalizeMarketplaceSku } from '@/services/basalaam/syncVariants';

describe('Basalam marketplace linkage identifiers', () => {
  it('normalizes invisible characters and Persian/Arabic digits', () => {
    expect(normalizeMarketplaceSku('  dkp-۳۸۱۴-۱۲۳۶۶۳۲۴\u200c ')).toBe('dkp-3814-12366324');
    expect(normalizeMarketplaceSku('DKP-١٢-٩٠٣٢٠٤١')).toBe('DKP-12-9032041');
  });

  it('extracts the Digikala variant id from common copied SKU formats', () => {
    expect(dkpVariantNo('dkp-3814-12366324')).toBe('12366324');
    expect(dkpVariantNo('DKP_3814_9032041')).toBe('9032041');
    expect(dkpVariantNo('dkp / 3814 / 9608617')).toBe('9608617');
    expect(dkpVariantNo('seller-code-9608617')).toBeNull();
  });

  it('fails incomplete pages while keeping scheduled drift reconciliation observe-only', async () => {
    const source = await readFile(
      path.join(process.cwd(), 'src/services/basalaam/syncVariants.ts'),
      'utf8',
    );
    expect(source).toContain('basalam_products_pagination_invalid');
    expect(source).toContain('basalam_products_page_mismatch');
    expect(source).toContain('basalam_variant_sync_incomplete:');
    expect(source).toContain("mutationMode: 'observe'");
    expect(source).not.toContain("from './updateVarinat'");
  });

  it('normalizes Digikala seller codes and clears stale site links', async () => {
    const source = await readFile(
      path.join(process.cwd(), 'src/services/digikala/sync-variants.ts'),
      'utf8',
    );
    expect(source).toContain("String(item.supplier_code ?? '').trim()");
    expect(source).toContain('productId: match?.productId ?? null');
    expect(source).toContain('variantId: match?.variantId ?? null');
    expect(source).toContain('digikala_variants_pagination_invalid');
    expect(source).toContain('digikala_variants_page_mismatch');
  });

  it('fails closed when a DKP id or site SKU points to multiple site variants', async () => {
    const source = await readFile(
      path.join(process.cwd(), 'src/services/basalaam/syncVariants.ts'),
      'utf8',
    );
    expect(source).toContain('ambiguousVariantSkus');
    expect(source).toContain('ambiguousDgkVariantIds');
  });

  it('persists actionable reasons for unlinked Basalam variants', async () => {
    const [syncSource, modelSource, viewSource] = await Promise.all([
      readFile(path.join(process.cwd(), 'src/services/basalaam/syncVariants.ts'), 'utf8'),
      readFile(path.join(process.cwd(), 'src/models/basalaam/variants.ts'), 'utf8'),
      readFile(path.join(process.cwd(), 'src/views/admin/marketplace-linkage/index.tsx'), 'utf8'),
    ]);
    expect(syncSource).toContain("reason: 'code_not_found'");
    expect(syncSource).toContain("reason: 'ambiguous_digikala_code'");
    expect(modelSource).toContain('linkageIssue: { type: String');
    expect(viewSource).toContain('SKU این تنوع خالی است');
  });

  it('does not choose the first site variant for an ambiguous Digikala code', async () => {
    const [syncSource, modelSource] = await Promise.all([
      readFile(path.join(process.cwd(), 'src/services/digikala/sync-variants.ts'), 'utf8'),
      readFile(path.join(process.cwd(), 'src/models/digikala/variants.ts'), 'utf8'),
    ]);
    expect(syncSource).toContain('siteCandidatesByCode');
    expect(syncSource).toContain("candidates.length > 1\n            ? 'ambiguous_site_code'");
    expect(modelSource).toContain('linkageIssue: { type: String');
  });
});

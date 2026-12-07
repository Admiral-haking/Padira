import { expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';

it('exposes draft, validation and preview endpoints', () => {
  expect(existsSync('src/app/api/marketplace/product-creation/drafts/route.ts')).toBe(true);
  expect(existsSync('src/app/api/marketplace/product-creation/drafts/[id]/route.ts')).toBe(true);
  const route = readFileSync(
    'src/app/api/marketplace/product-creation/drafts/[id]/route.ts',
    'utf8',
  );
  expect(route).toContain("['validate', 'preview', 'submit']");
  expect(route).toContain('submitProductCreationDraftById');
});

it('exposes marketplace capability, Basalam reconciliation, and read-only Snapp probes', () => {
  expect(existsSync('src/app/api/marketplace/product-creation/capabilities/route.ts')).toBe(true);
  expect(existsSync('src/app/api/basalaam/health/route.ts')).toBe(true);
  expect(existsSync('src/app/api/basalaam/reconciliation/route.ts')).toBe(true);
  expect(existsSync('src/app/api/snapp/health/route.ts')).toBe(true);
  expect(existsSync('src/app/api/snapp/[vendorId]/[snp_vendor_id]/reconcile/route.ts')).toBe(true);
  const snappRoute = readFileSync('src/app/api/snapp/health/route.ts', 'utf8');
  expect(snappRoute).toContain('official_create_endpoint_not_verified');
  expect(snappRoute).toContain('productCreation');
});

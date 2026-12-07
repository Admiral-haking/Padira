import { describe, expect, it } from 'vitest';
import {
  normalizeDigikalaSellerCode,
  pickDigikalaSellerCode,
} from '@/services/digikala/supplier-code';

import { buildDigikalaTransferPayload } from '@/services/digikala/transfer-payload';

describe('Digikala transfer seller-code contract', () => {
  it('keeps the canonical supplier_code field in the submit endpoint', async () => {
    const source = await import('node:fs/promises').then((fs) =>
      fs.readFile(
        new URL('../src/app/api/digikala/become-seller/route.ts', import.meta.url),
        'utf8',
      ),
    );
    expect(source).toContain('supplier_code?: string');
    expect(source).toContain('pickDigikalaSellerCode(v)');
    expect(source).toContain("code: 'MISSING_DIGIKALA_SUPPLIER_CODE'");
    expect(source).not.toContain('`dgk-${productId}-${sourceVariantId}`');
  });

  it('normalizes Persian digits, zero-width characters, whitespace and Unicode dashes', () => {
    expect(normalizeDigikalaSellerCode('  ۰۰۶\u200c‑۰۰۰۴۴۰  ')).toBe('006-000440');
  });

  it('prefers Digikala supplier_code over a local site supplier code', () => {
    expect(
      pickDigikalaSellerCode({
        supplier_code: ' 006-000440 ',
        seller_code: '006-LOCAL',
        site_supplier_code: 'LOCAL-001',
      }),
    ).toBe('006-000440');
  });

  it('accepts the nested seller code shape returned by some Digikala responses', () => {
    expect(
      pickDigikalaSellerCode({
        seller: { code: '۰۰۷-۰۰۰۱۰۰' },
      } as never),
    ).toBe('007-000100');
  });

  it('reports missing supplier codes before the generic empty-variant error', async () => {
    const source = await import('node:fs/promises').then((fs) =>
      fs.readFile(
        new URL('../src/app/api/digikala/become-seller/route.ts', import.meta.url),
        'utf8',
      ),
    );
    expect(source.indexOf('if (missingSupplierCodes.length)')).toBeLessThan(
      source.indexOf('if (!mappedVariants.length)'),
    );
  });

  it('emits the canonical supplier_code field from the single-transfer payload', () => {
    expect(
      buildDigikalaTransferPayload({
        targetVendorId: 'پادیرا شاپ',
        productId: 123,
        step: 'submit',
        rows: [
          {
            product_variant_id: 10,
            price: '1000',
            stock: '2',
            seller_code: '۰۰۶‑۰۰۰۴۴۰',
          },
        ],
      }),
    ).toMatchObject({ variants: [{ supplier_code: '006-000440' }] });
  });

  it('keeps source variant fields needed by the destination request', () => {
    expect(
      buildDigikalaTransferPayload({
        targetVendorId: 'target',
        productId: 123,
        step: 'submit',
        rows: [
          {
            product_variant_id: 10,
            price: '1000',
            stock: '2',
            seller_code: '007-1',
            lead_time: 3,
            shipping_type: 'seller',
            warranty_id: 44,
            size_guide: [{ id: 'foot', value: 26 }],
          },
        ],
      }),
    ).toMatchObject({
      variants: [
        {
          lead_time: 3,
          shipping_type: 'seller',
          warranty_id: 44,
          size_guide: [{ id: 'foot', value: 26 }],
        },
      ],
    });
  });

  it('assigns an operation id to transfer results for reconciliation tracing', async () => {
    const route = await import('node:fs/promises').then((fs) =>
      fs.readFile(
        new URL('../src/app/api/digikala/become-seller/route.ts', import.meta.url),
        'utf8',
      ),
    );
    expect(route).toContain('operationId');
    expect(route).toContain('randomUUID');
  });

  it('does not replace a missing source price with the destination reference price', async () => {
    const route = await import('node:fs/promises').then((fs) =>
      fs.readFile(
        new URL('../src/app/api/digikala/become-seller/route.ts', import.meta.url),
        'utf8',
      ),
    );
    expect(route).toContain('price: Math.max(0, Math.floor(Number(v.price) || 0))');
    expect(route).toContain('lead_time: v.lead_time');
    expect(route).toContain('sizes: v.sizes');
  });
});

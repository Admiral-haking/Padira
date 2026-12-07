import { describe, expect, it } from 'vitest';

describe('Snapp tracking enrichment identity', () => {
  it('keeps vendorId in local Snapp order and variant lookups', async () => {
    const fs = await import('node:fs/promises');
    const source = await fs.readFile('src/services/tracking/enrich-tracking.ts', 'utf8');

    // Whitespace-tolerant: the guard is about the vendorId scoping surviving,
    // not about how Prettier wraps the query object.
    expect(source).toMatch(
      /await SnpOrder\.find\(\{\s*snpOrderId: orderId,\s*\.\.\.\(vendorId \? \{ vendorId \} : \{\}\),?\s*\}\)\.lean\(\)/,
    );
    expect(source).toContain('...(vendorId ? { vendorId } : {}),');
    expect(source).toContain('const vendors = [vendorId, ...configuredVendors].filter(');
  });
});

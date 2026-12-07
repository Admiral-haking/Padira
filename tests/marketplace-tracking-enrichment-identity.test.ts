import { describe, expect, it } from 'vitest';

describe('marketplace tracking enrichment identity', () => {
  it('scopes Basalaam and Digikala local lookups by vendorId when available', async () => {
    const fs = await import('node:fs/promises');
    const source = await fs.readFile('src/services/tracking/enrich-tracking.ts', 'utf8');

    // Matched with whitespace-tolerant regexes: the point is that the lookup is
    // scoped by vendorId, not how Prettier happens to wrap the object literal.
    expect(source).toMatch(
      /await BslOrder\.find\(\{\s*bslOrderId: orderId,\s*\.\.\.\(vendorId \? \{ vendorId \} : \{\}\),?\s*\}\)\.lean\(\)/,
    );
    expect(source).toMatch(
      /await DgkOrder\.find\(\{\s*dgkOrderId: orderId,\s*\.\.\.\(vendorId \? \{ vendorId \} : \{\}\),?\s*\}\)\.lean\(\)/,
    );
    expect(source).toContain('...(vendorId ? { vendorId } : {}),');
    expect(source).toContain('dgkVariantId: { $in: localRows.map((row) => row.dgkVariantId) }');
    expect(source).toContain('bslVariantId: { $in: localRows.map((row) => row.bslVariantId) }');
  });
});

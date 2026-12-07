import { describe, expect, it } from 'vitest';
import { digikalaEndpointRegistry } from '@/services/digikala/endpoint-registry';

describe('Digikala endpoint registry', () => {
  it('contains one explicit contract per supported operation', () => {
    const keys = digikalaEndpointRegistry.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(
      digikalaEndpointRegistry.every(
        (entry) => entry.status !== 'verified' || entry.source === 'servicehub+swagger',
      ),
    ).toBe(true);
  });

  it('keeps batch constraints explicit', () => {
    const batch = digikalaEndpointRegistry.filter((entry) => entry.operation === 'batch');
    expect(batch.length).toBeGreaterThan(0);
    expect(batch.every((entry) => entry.maxItems === 50 && entry.maxActivePerType === 1)).toBe(
      true,
    );
  });
});

import { describe, expect, it } from 'vitest';

import { buildInventoryComparisonFilterOptions } from '@/views/admin/inventory-comparison/components/InventoryComparisonFilters';

describe('inventory comparison filters', () => {
  it('keeps the shared status and risk options stable', () => {
    const options = buildInventoryComparisonFilterOptions();

    expect(options.status.map((item) => item.value)).toEqual([
      'issues',
      'mismatch',
      'availability',
      'reserved',
      'synced',
      'partial',
      'unlinked',
      'all',
    ]);
    expect(options.risk.map((item) => item.value)).toEqual([
      '',
      'critical',
      'warning',
      'any',
      'ok',
    ]);
  });
});

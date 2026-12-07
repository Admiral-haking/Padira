import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Get } from '@/services/http/client';
import { fetchFilteredVariantIds } from '@/views/admin/catalog/variants/variants-bulk-api';

vi.mock('@/services/http/client', () => ({ Get: vi.fn() }));

describe('variant bulk API helpers', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('builds the filtered ids request and returns unique valid ids', async () => {
    vi.mocked(Get).mockResolvedValue({
      ids: ['a', 'a', '', '  ', 42, 'b'],
    });

    await expect(fetchFilteredVariantIds('شال', 'active=true&sort=updated-desc')).resolves.toEqual([
      'a',
      'b',
    ]);
    expect(Get).toHaveBeenCalledWith(
      expect.stringContaining('q=%D8%B4%D8%A7%D9%84&idsOnly=true&limit=10000'),
    );
    expect(Get).toHaveBeenCalledWith(expect.stringContaining('active=true'));
    expect(Get).toHaveBeenCalledWith(expect.stringContaining('sort=updated-desc'));
  });
});

import { describe, expect, it } from 'vitest';
import { PRODUCT_BULK_STATUS_ACTIONS } from '@/views/admin/catalog/products/components/product-bulk-status-action-config';

describe('product bulk status actions', () => {
  it('keeps the supported statuses in their user-facing order', () => {
    expect(PRODUCT_BULK_STATUS_ACTIONS.map(({ status, label }) => [status, label])).toEqual([
      ['active', 'فعال‌سازی گروهی'],
      ['draft', 'پیش‌نویس گروهی'],
      ['archived', 'آرشیو گروهی'],
    ]);
  });
});

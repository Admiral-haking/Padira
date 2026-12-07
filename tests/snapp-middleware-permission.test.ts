import { describe, expect, it } from 'vitest';

import { requiredSnappPermission } from '@/auth/snapp-permissions';

describe('Snapp middleware permissions', () => {
  it('allows credential registration with product-write access', () => {
    expect(requiredSnappPermission('/api/snapp/auth', 'POST')).toBe('products:write');
  });

  it('keeps order mutations behind order-write access', () => {
    expect(requiredSnappPermission('/api/snapp/profile/branch/orders/123/shipment', 'POST')).toBe(
      'orders:write',
    );
    expect(requiredSnappPermission('/api/snapp/profile/branch/orders/123/return', 'POST')).toBe(
      'orders:write',
    );
  });

  it('keeps product reconciliation behind product-write access', () => {
    expect(requiredSnappPermission('/api/snapp/profile/branch/reconcile', 'POST')).toBe(
      'products:write',
    );
  });

  it('does not add a write permission requirement to reads', () => {
    expect(requiredSnappPermission('/api/snapp', 'GET')).toBeNull();
    expect(requiredSnappPermission('/api/snapp/health', 'GET')).toBeNull();
  });
});

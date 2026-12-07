import { describe, expect, it } from 'vitest';
import { summarizeVendorSyncResults } from '@/sync/concurrency';

describe('marketplace vendor sync result reporting', () => {
  const ok = (value: unknown = undefined): PromiseFulfilledResult<unknown> => ({
    status: 'fulfilled',
    value,
  });
  const failed = (message: string): PromiseRejectedResult => ({
    status: 'rejected',
    reason: new Error(message),
  });

  it('fails product and stock jobs when even one vendor was not synchronized', () => {
    expect(() =>
      summarizeVendorSyncResults(
        'basalaam_stock',
        ['shop-1', 'shop-2'],
        [ok(), failed('vendor_down')],
      ),
    ).toThrow('basalaam_stock_1_of_2_vendors_failed');
  });

  it('reports partial order success without hiding the failed vendor', () => {
    expect(
      summarizeVendorSyncResults(
        'snapp_orders',
        ['shop-1', 'shop-2'],
        [ok(), failed('vendor_down')],
        'all',
      ),
    ).toEqual({ vendors: 2, succeeded: 1, failed: 1 });
  });

  it('fails order receipt when every configured vendor failed', () => {
    expect(() =>
      summarizeVendorSyncResults(
        'snapp_orders',
        ['shop-1', 'shop-2'],
        [failed('down-1'), failed('down-2')],
        'all',
      ),
    ).toThrow('snapp_orders_2_of_2_vendors_failed');
  });

  it('treats a marketplace with no configured vendors as an empty successful run', () => {
    expect(summarizeVendorSyncResults('snapp_orders', [], [], 'all')).toEqual({
      vendors: 0,
      succeeded: 0,
      failed: 0,
    });
  });
});

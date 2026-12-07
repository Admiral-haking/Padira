import { describe, expect, it } from 'vitest';
import {
  formatStockNotificationDate,
  STOCK_NOTIFICATION_COLUMNS,
} from '@/views/admin/stock-notifications/stock-notifications-model';

describe('stock notification presentation model', () => {
  it('defines each table column exactly once and labels the target price', () => {
    expect(STOCK_NOTIFICATION_COLUMNS).toEqual([
      'کالا',
      'نوع',
      'شمارهٔ موبایل',
      'قیمت هدف',
      'وضعیت',
      'تاریخ درخواست',
      'تاریخ اطلاع',
      'اقدام',
    ]);
  });

  it('formats missing dates as an explicit empty value', () => {
    expect(formatStockNotificationDate(null)).toBe('—');
  });
});

import { describe, expect, it } from 'vitest';

import {
  PADIRA_DISABLED_SYSTEMS,
  isPadiraSystemDisabled,
  padiraDisabledSystemForPath,
} from '@/config/padira';
import { adminNavigationSections } from '@/layout/components/admin-navigation';

describe('Padira disabled integrations', () => {
  it('keeps the requested external systems disabled by default', () => {
    expect(PADIRA_DISABLED_SYSTEMS).toEqual([
      'worker',
      'holoo',
      'basalam',
      'snappShop',
      'digikala',
      'bulkSms',
    ]);

    for (const system of PADIRA_DISABLED_SYSTEMS) {
      expect(isPadiraSystemDisabled(system)).toBe(true);
    }
  });

  it('maps disabled admin and API surfaces without blocking unrelated checkout APIs', () => {
    expect(padiraDisabledSystemForPath('/admin/digikala')).toBe('digikala');
    expect(padiraDisabledSystemForPath('/api/digikala/products')).toBe('digikala');
    expect(padiraDisabledSystemForPath('/admin/holoo')).toBe('holoo');
    expect(padiraDisabledSystemForPath('/api/basalaam/webhook')).toBe('basalam');
    expect(padiraDisabledSystemForPath('/admin/snapp')).toBe('snappShop');
    expect(padiraDisabledSystemForPath('/api/snapp/vendor/orders')).toBe('snappShop');
    expect(padiraDisabledSystemForPath('/api/sync/orders-from-services')).toBe('worker');
    expect(padiraDisabledSystemForPath('/api/admin/sms/send')).toBe('bulkSms');
    expect(padiraDisabledSystemForPath('/admin/walk-in-visits')).toBe('bulkSms');

    expect(padiraDisabledSystemForPath('/api/snapppay/products')).toBeNull();
    expect(padiraDisabledSystemForPath('/api/payments/verify')).toBeNull();
    expect(padiraDisabledSystemForPath('/api/catalog/products')).toBeNull();
  });

  it('does not advertise disabled integrations in admin navigation', () => {
    const hrefs = adminNavigationSections.flatMap((section) => section.hrefs);
    expect(hrefs).not.toContain('/admin/digikala');
    expect(hrefs).not.toContain('/admin/holoo');
    expect(hrefs).not.toContain('/admin/basalaam');
    expect(hrefs).not.toContain('/admin/snapp');
    expect(hrefs).not.toContain('/admin/walk-in-visits');
  });
});

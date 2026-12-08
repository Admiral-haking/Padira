import { describe, expect, it } from 'vitest';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import {
  PADIRA_CATALOG_TARGETS,
  PADIRA_DISABLED_SYSTEMS,
  isPadiraSystemDisabled,
  padiraDisabledSystemForPath,
} from '@/config/padira';
import { adminNavigationSections } from '@/layout/components/admin-navigation';

describe('Padira disabled integrations', () => {
  it('keeps the active catalog target set site-only', () => {
    expect(PADIRA_CATALOG_TARGETS).toEqual(['site']);
  });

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

  it('keeps disabled marketplace outputs out of the Padira storefront and admin actions', async () => {
    const root = process.cwd();
    const source = (file: string) => readFile(path.join(root, file), 'utf8');
    const [publicLayout, dashboard, ordersTable] = await Promise.all([
      source('src/app/(public)/layout.tsx'),
      source('src/views/admin/dashboard/components/QuickActionsPanel.tsx'),
      source('src/views/admin/orders/components/OrdersTable.orders-table-view.tsx'),
    ]);

    expect(publicLayout).toContain("isPadiraSystemDisabled('digikala')");
    expect(dashboard).not.toContain('marketplace-health');
    expect(dashboard).not.toContain('inventory-comparison');
    expect(ordersTable).not.toContain('handleSendSelectedToHoloo');
    expect(ordersTable).not.toContain('ارسال به هلو');
  });

  it('keeps the active variant catalog site-only at both UI and mutation boundaries', async () => {
    const root = process.cwd();
    const source = (file: string) => readFile(path.join(root, file), 'utf8');
    const [variantsView, variantsColumns, controller, bulkRoute, resyncRoute, patchRoute] =
      await Promise.all([
        source('src/views/admin/catalog/variants/index.variants-view-view.tsx'),
        source('src/views/admin/catalog/variants/variants-columns.tsx'),
        source('src/views/admin/catalog/variants/index.variants-view-controller.ts'),
        source('src/app/api/admin/catalog/variants/bulk/route.ts'),
        source('src/app/api/admin/catalog/variants/resync/route.ts'),
        source('src/app/api/admin/catalog/variants/[id]/route.ts'),
      ]);

    expect(variantsView).not.toContain('همگام‌سازی با مارکت‌پلیس‌ها');
    expect(variantsView).not.toContain('renderRowDetail');
    expect(variantsView).not.toContain('گزارش ارسال مجدد موجودی');
    expect(variantsColumns).not.toContain('کنترل تفکیکی مارکت‌پلیس‌ها');
    expect(variantsColumns).not.toContain("key: 'services'");
    expect(controller).toContain('PADIRA_SITE_ONLY_TARGETS');
    expect(controller).toContain('vendorTargets: {},');
    expect(controller).not.toContain('vendorTargets: bulkVendorTargets');
    expect(bulkRoute).toContain('PADIRA_EXTERNAL_CATALOG_SYNC_DISABLED');
    expect(bulkRoute).toContain('padiraCatalogSyncMessage');
    expect(resyncRoute).toContain('PADIRA_EXTERNAL_CATALOG_SYNC_DISABLED');
    expect(patchRoute).toContain('PADIRA_EXTERNAL_CATALOG_SYNC_DISABLED');
  });
});

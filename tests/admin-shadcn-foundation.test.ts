import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();

async function source(relativePath: string) {
  return readFile(path.join(root, relativePath), 'utf8');
}

describe('Padira admin shadcn foundation', () => {
  it('exposes a shared admin bridge instead of a second palette', async () => {
    const bridge = await source('src/components/admin/admin-shadcn-bridge.tsx');
    const layout = await source('src/layout/admin.tsx');

    expect(bridge).toContain('adminShadcnClasses');
    expect(bridge).toContain('data-ui="admin-shadcn"');
    expect(bridge).toContain('bg-background');
    expect(layout).toContain('<AdminShadcnBridge>');
  });

  it('uses shadcn controls for admin navigation while retaining route semantics', async () => {
    const header = await source('src/layout/core/admin-header.tsx');
    const mobileHeader = await source('src/layout/core/admin-header-mobile.tsx');
    const menuView = await source('src/layout/components/admin-menu-view.tsx');
    const menuSection = await source('src/layout/components/admin-menu-section.tsx');

    for (const file of [header, mobileHeader, menuSection]) {
      expect(file).toContain('@/components/ui/button');
    }
    expect(menuView).toContain('@/components/ui/input');
    expect(menuView).toContain('@/components/ui/separator');
    expect(menuSection).toContain('aria-expanded');
    expect(menuSection).toContain('aria-controls');
    expect(menuSection).toContain('isAdminNavigationRouteActive');
    expect(menuSection).not.toContain('<ListItemButton');
  });

  it('uses the shadcn drawer shell and keeps the mobile entrypoint accessible', async () => {
    const drawer = await source('src/layout/core/admin-drawer.tsx');
    const backButton = await source('src/layout/components/admin-back-button.tsx');

    expect(drawer).toContain('@/components/ui/drawer');
    expect(drawer).toContain('<DrawerContent');
    expect(drawer).toContain('<DrawerOverlay');
    expect(drawer).toContain('aria-label="منوی مدیریت"');
    expect(backButton).toContain('@/components/ui/button');
    expect(backButton).toContain('aria-label="بازگشت"');
  });

  it('bridges shared admin page surfaces and statuses to shadcn primitives', async () => {
    const pageShell = await source('src/components/admin/page-shell.tsx');
    const status = await source('src/components/admin/status-badge.tsx');
    const surface = await source('src/components/admin/surface.ts');

    expect(pageShell).toContain('@/components/ui/card');
    expect(pageShell).toContain('adminShadcnClasses');
    expect(status).toContain('@/components/ui/badge');
    expect(status).toContain('badgeToneClasses');
    expect(surface).toContain('AdminShadcnBridge');
  });

  it('moves shared admin table controls to shadcn without changing table state contracts', async () => {
    const dataList = await source('src/components/admin/data-list.tsx');
    const header = await source('src/components/admin/data-list-header.tsx');
    const toolbar = await source('src/components/admin/data-list-toolbar.tsx');
    const bulkToolbar = await source('src/components/admin/toolbars.tsx');
    const filterBar = await source('src/components/admin/list-filter-bar.tsx');
    const pagination = await source('src/components/admin/data-table-pagination.tsx');

    expect(dataList).toContain('@/components/ui/checkbox');
    expect(dataList).toContain('@/components/ui/skeleton');
    expect(dataList).toContain('data-ui="admin-data-list"');
    expect(header).toContain('@/components/ui/button');
    expect(header).toContain('@/components/ui/checkbox');
    expect(toolbar).toContain('@/components/ui/button');
    expect(bulkToolbar).toContain('@/components/ui/button');
    expect(bulkToolbar).toContain('adminShadcnClasses.card');
    expect(filterBar).toContain('@/components/ui/badge');
    expect(filterBar).toContain('@/components/ui/input');
    expect(filterBar).toContain('@/components/ui/separator');
    expect(pagination).toContain('@/components/ui/pagination');
    expect(pagination).toContain('aria-label="صفحه‌بندی جدول"');
  });

  it('keeps confectionery catalog categories and seasonal offers on shadcn surfaces', async () => {
    const files = await Promise.all([
      source('src/app/admin/catalog/categories/page.tsx'),
      source('src/views/admin/catalog/categories/index.tsx'),
      source('src/views/admin/catalog/categories/components/categories-table.tsx'),
      source('src/views/admin/catalog/categories/save.category-save-view.tsx'),
      source('src/app/admin/offers/page.tsx'),
      source('src/views/admin/offers/index.tsx'),
      source('src/views/admin/offers/components/offers-table.tsx'),
      source('src/views/admin/offers/save.tsx'),
      source('src/views/admin/offers/components/offer-save-sections.tsx'),
    ]);

    for (const file of files) {
      expect(file).not.toMatch(/@mui\//);
      expect(file).not.toContain('@material-ui');
    }
    expect(files[1]).toContain('@/components/ui/input');
    expect(files[2]).toContain('@/components/ui/table');
    expect(files[3]).toContain('@/components/ui/form');
    expect(files[5]).toContain('@/components/ui/input');
    expect(files[6]).toContain('@/components/ui/badge');
    expect(files[8]).toContain('@/components/ui/textarea');
  });

  it('keeps customer and review operations on shadcn without external marketplace controls', async () => {
    const files = await Promise.all([
      source('src/views/admin/users/index.tsx'),
      source('src/views/admin/users/components/users-table.tsx'),
      source('src/views/admin/users/save.tsx'),
      source('src/views/admin/reviews/index.tsx'),
      source('src/components/admin/page-shell.tsx'),
    ]);

    for (const file of files) {
      expect(file).not.toMatch(/@mui\//);
      expect(file).not.toContain('@material-ui');
    }
    expect(files[0]).toContain('@/components/ui/button');
    expect(files[1]).toContain('@/components/ui/table');
    expect(files[2]).toContain('@/components/ui/card');
    expect(files[3]).toContain('@/components/ui/tabs');
    expect(files[3]).not.toContain('دیجی‌کالا');
    expect(files[4]).toContain('adminShadcnClasses');
  });
});

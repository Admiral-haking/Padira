import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  adminNavigationSections,
  adminNavigationSectionForPath,
  isAdminNavigationRouteActive,
} from '@/layout/components/admin-navigation';

function pageRoutes(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return pageRoutes(path);
    if (entry.name !== 'page.tsx') return [];
    const route = `/${relative(join(process.cwd(), 'src/app'), path)
      .replace(/\/page\.tsx$/, '')
      .replace(/\\/g, '/')}`;
    return [route === '/admin' ? route : route.replace(/\/\/?$/, '')];
  });
}

function routeExists(href: string, routes: string[]) {
  return routes.some((route) => {
    const expected = href.split('/');
    const actual = route.split('/');
    return (
      expected.length === actual.length &&
      expected.every(
        (segment, index) => segment === actual[index] || actual[index]?.startsWith('['),
      )
    );
  });
}

describe('admin navigation contract', () => {
  it('matches nested admin routes without falsely matching sibling paths', () => {
    expect(isAdminNavigationRouteActive('/admin/orders/123', '/admin/orders')).toBe(true);
    expect(isAdminNavigationRouteActive('/admin/orders-export', '/admin/orders')).toBe(false);
    expect(isAdminNavigationRouteActive('/admin/settings/site-info', '/admin')).toBe(false);
  });

  it('opens the section containing the current nested route', () => {
    expect(adminNavigationSectionForPath('/admin/catalog/variants/sku-1')).toBe('کاتالوگ و انبار');
    expect(adminNavigationSectionForPath('/admin/error-logs/abc')).toBe('سیستم و دسترسی');
    expect(adminNavigationSectionForPath('/admin/unknown')).toBe('سایر');
  });

  it('keeps every declared navigation href backed by a real app route', () => {
    const routes = pageRoutes(join(process.cwd(), 'src/app'));
    const hrefs = adminNavigationSections.flatMap((section) => section.hrefs);
    expect(hrefs.every((href) => routeExists(href, routes))).toBe(true);
  });

  it('keeps collapsible, mobile and RTL navigation semantics explicit', () => {
    const menu = readFileSync(
      join(process.cwd(), 'src/layout/components/admin-menu-view.tsx'),
      'utf8',
    );
    const menuSection = readFileSync(
      join(process.cwd(), 'src/layout/components/admin-menu-section.tsx'),
      'utf8',
    );
    const drawer = readFileSync(join(process.cwd(), 'src/layout/core/admin-drawer.tsx'), 'utf8');
    const mobile = readFileSync(
      join(process.cwd(), 'src/layout/core/admin-header-mobile.tsx'),
      'utf8',
    );
    const theme = readFileSync(join(process.cwd(), 'src/theme/design-system.ts'), 'utf8');

    expect(menu).toContain('<AdminMenuSection');
    expect(menu).toContain('memo(');
    expect(menuSection).toContain('aria-expanded');
    expect(menuSection).toContain('aria-controls');
    expect(menuSection).toContain('<Collapse');
    expect(drawer).toContain('addEventListener');
    expect(mobile).toContain('aria-controls="admin-navigation-drawer"');
    expect(theme).toContain("direction: 'rtl'");
  });
});

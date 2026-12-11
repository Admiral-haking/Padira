'use client';

import { Home, Menu } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { forwardRef, type ComponentProps } from 'react';

import { Button } from '@/components/ui/button';
import { visibleAdminMenu } from '../components/admin-menu';
import BarcodeFinder from '../components/barcode';
import AdminBackButton from '../components/admin-back-button';
import {
  adminQuickNavigationHrefs,
  isAdminNavigationRouteActive,
} from '../components/admin-navigation';

const drawerOnlyMenuHrefs = new Set([
  '/admin/marketplace-health',
  '/admin/error-logs',
  '/admin/payment-quality',
  '/admin/inventory-comparison',
  '/admin/inventory-risk',
]);
const headerMenu = adminQuickNavigationHrefs
  .map((href) => visibleAdminMenu.find((item) => item.href === href))
  .filter((item): item is NonNullable<typeof item> => Boolean(item))
  .filter((item) => !drawerOnlyMenuHrefs.has(item.href));
const AdminNavLink = forwardRef<HTMLAnchorElement, ComponentProps<typeof Link>>(
  function AdminNavLink(props, ref) {
    return <Link ref={ref} prefetch={false} {...props} />;
  },
);

export default function AdminHeaderDesktop() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-[1100] flex min-h-16 items-center gap-1 overflow-hidden border-b border-border bg-card p-2">
      <Button
        variant="ghost"
        size="icon"
        id="menu-admin-button"
        aria-label="باز و بسته کردن منوی مدیریت"
        aria-controls="admin-navigation-drawer"
        aria-haspopup="dialog"
      >
        <Menu aria-hidden="true" />
      </Button>
      <AdminBackButton />
      <Button
        asChild
        variant="ghost"
        size="icon"
        aria-label="رفتن به سایت"
        title="رفتن به سایت"
        className="text-primary"
      >
        <Link href="/">
          <Home aria-hidden="true" />
        </Link>
      </Button>
      <BarcodeFinder />
      <div aria-hidden="true" className="mx-1 h-[35px] w-px shrink-0 bg-border" />
      <h1 className="truncate text-sm font-bold">پنل مدیریت</h1>
      <div className="min-w-0 flex-1" />
      <nav
        aria-label="دسترسی سریع مدیریت"
        className="flex min-w-0 gap-1 overflow-x-auto overflow-y-hidden"
      >
        {headerMenu.map((item) => {
          const active = isAdminNavigationRouteActive(pathname, item.href);
          return (
            <Button
              asChild
              variant={active ? 'secondary' : 'ghost'}
              size="sm"
              key={item.title}
              className="h-9 shrink-0"
            >
              <AdminNavLink href={item.href} aria-current={active ? 'page' : undefined}>
                <span className="flex shrink-0 items-center">{item.icon}</span>
                <span>{item.title}</span>
              </AdminNavLink>
            </Button>
          );
        })}
      </nav>
    </header>
  );
}

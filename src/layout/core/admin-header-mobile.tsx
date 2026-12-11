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
const mobileQuickMenu = adminQuickNavigationHrefs
  .filter((href) => href !== '/admin/orders')
  .map((href) => visibleAdminMenu.find((item) => item.href === href))
  .filter((item): item is NonNullable<typeof item> => Boolean(item))
  .filter((item) => !drawerOnlyMenuHrefs.has(item.href));
const AdminNavLink = forwardRef<HTMLAnchorElement, ComponentProps<typeof Link>>(
  function AdminNavLink(props, ref) {
    return <Link ref={ref} prefetch={false} {...props} />;
  },
);

export default function AdminHeaderMobile() {
  const pathname = usePathname();
  const isActive = (href: string) => isAdminNavigationRouteActive(pathname, href);

  return (
    <header className="fixed inset-x-0 bottom-0 z-[1100] flex min-h-[calc(56px+env(safe-area-inset-bottom))] items-center justify-between gap-1 overflow-hidden border-t border-border bg-card p-2 pb-[calc(8px+env(safe-area-inset-bottom))] min-[900px]:hidden">
      {mobileQuickMenu.slice(0, 2).map((item) => (
        <Button
          key={item.title}
          asChild
          variant={isActive(item.href) ? 'secondary' : 'ghost'}
          size="icon"
          aria-label={item.title}
          className="min-w-10 flex-[1_1_40px]"
        >
          <AdminNavLink href={item.href} aria-current={isActive(item.href) ? 'page' : undefined}>
            {item.icon}
          </AdminNavLink>
        </Button>
      ))}

      <BarcodeFinder globalListener={false} />

      <div className="flex min-w-[56px] justify-center">
        <AdminBackButton compact />
      </div>
      <Button
        asChild
        variant="ghost"
        size="icon"
        aria-label="رفتن به سایت"
        title="رفتن به سایت"
        className="min-w-10 flex-[1_1_40px]"
      >
        <Link href="/">
          <Home aria-hidden="true" className="size-4" />
        </Link>
      </Button>
      <Button
        id="menu-admin-button-xs"
        variant="default"
        size="icon"
        aria-label="باز و بسته کردن منوی مدیریت"
        aria-controls="admin-navigation-drawer"
        aria-haspopup="dialog"
        className="absolute left-1/2 top-0 mx-auto size-12 -translate-x-1/2 -translate-y-1/2 shadow-md"
      >
        <Menu aria-hidden="true" className="size-7" />
      </Button>

      {mobileQuickMenu.slice(2).map((item) => (
        <Button
          key={item.title}
          asChild
          variant={isActive(item.href) ? 'secondary' : 'ghost'}
          size="icon"
          aria-label={item.title}
          className="min-w-10 flex-[1_1_40px]"
        >
          <AdminNavLink href={item.href} aria-current={isActive(item.href) ? 'page' : undefined}>
            {item.icon}
          </AdminNavLink>
        </Button>
      ))}
    </header>
  );
}

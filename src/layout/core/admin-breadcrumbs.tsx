'use client';

import { ChevronLeft } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { visibleAdminMenu } from '../components/admin-menu';
import {
  adminNavigationSectionForPath,
  isAdminNavigationRouteActive,
} from '../components/admin-navigation';

export default function AdminBreadcrumbs() {
  const pathname = usePathname();
  const current = visibleAdminMenu.find((item) =>
    isAdminNavigationRouteActive(pathname, item.href),
  );
  const section = adminNavigationSectionForPath(pathname);

  return (
    <nav
      aria-label="مسیر فعلی"
      className="border-b border-border px-3 py-3 text-[13px] text-muted-foreground md:px-6"
    >
      <ol className="flex flex-wrap items-center gap-1.5">
        <li>
          <Link href="/admin" className="rounded-sm hover:text-foreground hover:underline">
            پنل مدیریت
          </Link>
        </li>
        {section !== 'نمای کلی' && section !== 'سایر' ? (
          <>
            <li aria-hidden="true">
              <ChevronLeft className="size-3.5" />
            </li>
            <li>{section}</li>
          </>
        ) : null}
        <li aria-hidden="true">
          <ChevronLeft className="size-3.5" />
        </li>
        <li aria-current="page" className="font-medium text-foreground">
          {current?.title ?? 'صفحه فعلی'}
        </li>
      </ol>
    </nav>
  );
}

'use client';

import { SearchRounded } from '@mui/icons-material';
import { memo } from 'react';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import { adminNavigationSections } from './admin-navigation';
import { AdminMenuSection } from './admin-menu-section';
import { useAdminMenuModel, type AdminMenuItem } from './use-admin-menu-model';
import type { AuthUser } from '@/auth';

type AdminMenuViewProps = {
  collapsed?: boolean;
  menu: AdminMenuItem[];
  user: AuthUser | null;
  pathname: string;
};

/** Presentation-only shell; filtering and grouping remain in the domain hook. */
export const AdminMenuView = memo(function AdminMenuView({
  collapsed = false,
  menu,
  user,
  pathname,
}: AdminMenuViewProps) {
  const {
    query,
    setQuery,
    collapsedSections,
    setCollapsedSections,
    filteredMenu,
    menuItemsBySection,
  } = useAdminMenuModel({ user, pathname, menu });

  return (
    <nav aria-label="منوی مدیریت" data-ui="admin-navigation" className="space-y-2">
      {!collapsed ? (
        <div className="relative mb-3">
          <SearchRounded
            fontSize="small"
            aria-hidden
            className="pointer-events-none absolute end-3 top-1/2 z-10 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="جست‌وجوی بخش‌ها"
            aria-label="جست‌وجوی بخش‌های مدیریت"
            className="h-10 pe-10"
          />
        </div>
      ) : null}
      <div className="space-y-1">
        {adminNavigationSections.map((section) => (
          <AdminMenuSection
            key={section.title}
            title={section.title}
            items={menuItemsBySection.get(section.title) ?? []}
            pathname={pathname}
            collapsed={collapsed}
            sectionCollapsed={Boolean(collapsedSections[section.title])}
            onToggle={() =>
              setCollapsedSections((current) => ({
                ...current,
                [section.title]: !(current[section.title] ?? false),
              }))
            }
          />
        ))}
        {!filteredMenu.length ? (
          <div className="px-3 py-6 text-center text-sm text-muted-foreground">
            بخشی با این نام پیدا نشد.
          </div>
        ) : null}
      </div>
      <Separator className={cn('mt-3', collapsed && 'opacity-0')} />
    </nav>
  );
});

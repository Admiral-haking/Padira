import { Box, Collapse, Tooltip } from '@mui/material';
import { ExpandLessRounded, ExpandMoreRounded } from '@mui/icons-material';
import Link from 'next/link';
import { forwardRef, type ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import AdminMenuRiskBadge from './admin-menu-risk-badge';
import { isAdminNavigationRouteActive } from './admin-navigation';
import type { AdminMenuItem } from './use-admin-menu-model';

const AdminNavLink = forwardRef<HTMLAnchorElement, ComponentProps<typeof Link>>(
  function AdminNavLink(props, ref) {
    return <Link ref={ref} prefetch={false} {...props} />;
  },
);

export function AdminMenuSection({
  title,
  items,
  pathname,
  collapsed,
  sectionCollapsed,
  onToggle,
}: {
  title: string;
  items: AdminMenuItem[];
  pathname: string;
  collapsed: boolean;
  sectionCollapsed: boolean;
  onToggle: () => void;
}) {
  if (!items.length) return null;
  return (
    <Box component="li" sx={{ listStyle: 'none' }}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={!sectionCollapsed}
        aria-controls={`admin-nav-section-${title.replace(/\s+/g, '-')}`}
        className={cn(
          'flex w-full items-center justify-between border-0 bg-transparent px-3 py-2 text-start text-xs font-extrabold text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          collapsed && 'hidden',
        )}
      >
        {title}
        {sectionCollapsed ? (
          <ExpandMoreRounded fontSize="small" />
        ) : (
          <ExpandLessRounded fontSize="small" />
        )}
      </button>
      <Collapse
        id={`admin-nav-section-${title.replace(/\s+/g, '-')}`}
        in={!sectionCollapsed}
        timeout="auto"
        unmountOnExit
      >
        <div className="space-y-1">
          {items.map((item) => {
            const active = isAdminNavigationRouteActive(pathname, item.href);
            return (
              <Tooltip key={item.href} title={collapsed ? item.title : ''} placement="left">
                <Button
                  asChild
                  variant={active ? 'secondary' : 'ghost'}
                  className={cn(
                    'min-h-[46px] w-full justify-start rounded-lg px-3 text-start transition-colors',
                    active && 'font-extrabold text-primary',
                    collapsed && 'justify-center px-2',
                  )}
                >
                  <AdminNavLink
                    href={item.href}
                    aria-label={item.title}
                    aria-current={active ? 'page' : undefined}
                    title={collapsed ? item.title : undefined}
                  >
                    {item.icon ? (
                      <span className="flex shrink-0 items-center">{item.icon}</span>
                    ) : null}
                    {!collapsed ? (
                      <span className="min-w-0 flex-1 truncate text-start">{item.title}</span>
                    ) : null}
                    {!collapsed && item.href === '/admin/inventory-risk' ? (
                      <AdminMenuRiskBadge />
                    ) : null}
                  </AdminNavLink>
                </Button>
              </Tooltip>
            );
          })}
        </div>
      </Collapse>
    </Box>
  );
}

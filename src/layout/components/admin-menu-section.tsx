import {
  Box,
  Collapse,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  ListSubheader,
  Tooltip,
} from '@mui/material';
import { ExpandLessRounded, ExpandMoreRounded } from '@mui/icons-material';
import Link from 'next/link';
import { forwardRef, type ComponentProps } from 'react';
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
      <ListSubheader
        component="button"
        disableSticky
        onClick={onToggle}
        aria-expanded={!sectionCollapsed}
        aria-controls={`admin-nav-section-${title.replace(/\s+/g, '-')}`}
        sx={{
          width: '100%',
          border: 0,
          cursor: 'pointer',
          textAlign: 'right',
          bgcolor: 'transparent',
          px: 1.25,
          py: 0.75,
          color: 'text.secondary',
          fontSize: 12,
          fontWeight: 800,
          display: collapsed ? 'none' : 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        {title}
        {sectionCollapsed ? (
          <ExpandMoreRounded fontSize="small" />
        ) : (
          <ExpandLessRounded fontSize="small" />
        )}
      </ListSubheader>
      <Collapse
        id={`admin-nav-section-${title.replace(/\s+/g, '-')}`}
        in={!sectionCollapsed}
        timeout="auto"
        unmountOnExit
      >
        {items.map((item) => {
          const active = isAdminNavigationRouteActive(pathname, item.href);
          return (
            <ListItem key={item.href} disablePadding>
              <Tooltip title={collapsed ? item.title : ''} placement="left">
                <ListItemButton
                  selected={active}
                  LinkComponent={AdminNavLink}
                  href={item.href}
                  aria-label={item.title}
                  aria-current={active ? 'page' : undefined}
                  title={collapsed ? item.title : undefined}
                  sx={{ justifyContent: collapsed ? 'center' : 'initial' }}
                >
                  {item.icon ? (
                    <ListItemIcon
                      sx={{ mr: collapsed ? 0 : 2, minWidth: collapsed ? 0 : undefined }}
                    >
                      {item.icon}
                    </ListItemIcon>
                  ) : null}
                  {!collapsed ? <ListItemText primary={item.title} /> : null}
                  {!collapsed && item.href === '/admin/inventory-risk' ? (
                    <AdminMenuRiskBadge />
                  ) : null}
                </ListItemButton>
              </Tooltip>
            </ListItem>
          );
        })}
      </Collapse>
    </Box>
  );
}

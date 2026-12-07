'use client';

import { Box, Divider, InputAdornment, List, TextField } from '@mui/material';
import { SearchRounded } from '@mui/icons-material';
import { memo } from 'react';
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
    <Box component="nav" aria-label="منوی مدیریت">
      {!collapsed ? (
        <TextField
          fullWidth
          size="small"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="جست‌وجوی بخش‌ها"
          aria-label="جست‌وجوی بخش‌های مدیریت"
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRounded fontSize="small" />
                </InputAdornment>
              ),
            },
          }}
          sx={{ mb: 1.5, '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
        />
      ) : null}
      <List
        sx={{
          '& .MuiListItemIcon-root': { minWidth: 0 },
          '& .MuiListItemButton-root': { minHeight: 46, mb: 0.5, px: 1.25, borderRadius: 1.5 },
          '& .MuiListItemButton-root:hover': { bgcolor: 'action.hover' },
          '& .MuiListItemButton-root.Mui-selected': {
            bgcolor: 'rgba(var(--mui-palette-primary-mainChannel) / 0.12)',
            color: 'primary.main',
            fontWeight: 800,
          },
        }}
      >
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
          <Box sx={{ px: 1.25, py: 3, color: 'text.secondary', textAlign: 'center', fontSize: 13 }}>
            بخشی با این نام پیدا نشد.
          </Box>
        ) : null}
      </List>
      <Divider sx={{ mt: 1 }} />
    </Box>
  );
});

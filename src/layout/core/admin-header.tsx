'use client';

import { Box, Stack, Tooltip, Typography } from '@mui/material';
import HomeRoundedIcon from '@mui/icons-material/HomeRounded';
import MenuRoundedIcon from '@mui/icons-material/MenuRounded';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { forwardRef, type ComponentProps } from 'react';
import { Button as ShadcnButton } from '@/components/ui/button';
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
    <Stack
      component="header"
      direction="row"
      alignItems="center"
      sx={{
        right: 0,
        p: 1,
        zIndex: 1100,
        position: 'sticky',
        top: 0,
        gap: 0.5,
        minHeight: 64,
        overflow: 'hidden',
        bgcolor: 'background.paper',
        borderBottom: '1px solid',
        borderColor: 'divider',
      }}
    >
      <ShadcnButton
        variant="ghost"
        size="icon"
        id="menu-admin-button"
        aria-label="toggle admin menu"
        aria-controls="admin-navigation-drawer"
        aria-haspopup="dialog"
      >
        <MenuRoundedIcon />
      </ShadcnButton>
      <AdminBackButton />
      <Tooltip title="رفتن به سایت">
        <ShadcnButton
          asChild
          variant="ghost"
          size="icon"
          aria-label="رفتن به سایت"
          className="text-primary"
        >
          <Link href="/">
            <HomeRoundedIcon />
          </Link>
        </ShadcnButton>
      </Tooltip>
      <BarcodeFinder />
      <Box
        sx={{
          borderRight: `1px solid var(--mui-palette-divider)`,
          height: 35,
          mx: 1,
        }}
      />
      <Typography fontWeight="bold" variant="subtitle1" noWrap>
        پنل مدیریت
      </Typography>
      <Box flex="1 1 auto" />
      <Stack
        direction="row"
        spacing={0.5}
        sx={{ minWidth: 0, overflowX: 'auto', overflowY: 'hidden' }}
      >
        {headerMenu.map((x) => (
          <ShadcnButton
            asChild
            variant={isAdminNavigationRouteActive(pathname, x.href) ? 'secondary' : 'ghost'}
            size="sm"
            key={x.title}
            className="h-9 shrink-0"
          >
            <AdminNavLink
              href={x.href}
              aria-current={isAdminNavigationRouteActive(pathname, x.href) ? 'page' : undefined}
            >
              <span className="flex shrink-0 items-center">{x.icon}</span>
              <span>{x.title}</span>
            </AdminNavLink>
          </ShadcnButton>
        ))}
      </Stack>
    </Stack>
  );
}

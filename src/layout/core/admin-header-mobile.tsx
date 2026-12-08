'use client';

import { Box, Stack, Tooltip } from '@mui/material';
import HomeRoundedIcon from '@mui/icons-material/HomeRounded';
import MenuRoundedIcon from '@mui/icons-material/MenuRounded';
import { visibleAdminMenu } from '../components/admin-menu';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { forwardRef, type ComponentProps } from 'react';
import { Button as ShadcnButton } from '@/components/ui/button';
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

  function isActive(href: string) {
    return isAdminNavigationRouteActive(pathname, href);
  }

  return (
    <Stack
      component="header"
      direction="row"
      spacing={0.25}
      alignItems="center"
      justifyContent="space-between"
      sx={{
        p: 1,
        zIndex: 1100,
        position: 'fixed',
        bottom: 0,
        right: 0,
        left: 0,
        display: { xs: 'flex', md: 'none' },
        bgcolor: 'background.paper',
        borderTop: '1px solid',
        borderColor: 'divider',
        minHeight: 'calc(56px + env(safe-area-inset-bottom))',
        pb: 'calc(8px + env(safe-area-inset-bottom))',
        boxSizing: 'border-box',
        overflow: 'hidden',
        '& > [data-slot="button"]': { flex: '1 1 40px', minWidth: 40 },
      }}
    >
      {mobileQuickMenu.slice(0, 2).map((x) => (
        <ShadcnButton
          key={x.title}
          asChild
          variant={isActive(x.href) ? 'secondary' : 'ghost'}
          size="icon"
          aria-label={x.title}
        >
          <AdminNavLink href={x.href} aria-current={isActive(x.href) ? 'page' : undefined}>
            {x.icon}
          </AdminNavLink>
        </ShadcnButton>
      ))}

      <BarcodeFinder globalListener={false} />

      <Box sx={{ minWidth: 56, display: 'flex', justifyContent: 'center' }}>
        <AdminBackButton compact />
      </Box>
      <Tooltip title="رفتن به سایت">
        <ShadcnButton asChild variant="ghost" size="icon" aria-label="رفتن به سایت">
          <Link href="/">
            <HomeRoundedIcon fontSize="small" />
          </Link>
        </ShadcnButton>
      </Tooltip>
      <ShadcnButton
        id="menu-admin-button-xs"
        variant="default"
        size="icon"
        aria-label="toggle admin menu"
        aria-controls="admin-navigation-drawer"
        aria-haspopup="dialog"
        className="absolute left-1/2 top-0 mx-auto size-12 -translate-x-1/2 -translate-y-1/2 shadow-md"
      >
        <MenuRoundedIcon className="size-7" />
      </ShadcnButton>

      {mobileQuickMenu.slice(2).map((x) => (
        <ShadcnButton
          key={x.title}
          asChild
          variant={isActive(x.href) ? 'secondary' : 'ghost'}
          size="icon"
          aria-label={x.title}
        >
          <AdminNavLink href={x.href} aria-current={isActive(x.href) ? 'page' : undefined}>
            {x.icon}
          </AdminNavLink>
        </ShadcnButton>
      ))}
    </Stack>
  );
}

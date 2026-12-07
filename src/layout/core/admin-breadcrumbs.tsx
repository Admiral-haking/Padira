'use client';

import { Breadcrumbs, Link as MuiLink, Typography } from '@mui/material';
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
    <Breadcrumbs
      aria-label="مسیر فعلی"
      sx={{
        px: { xs: 1.5, md: 3 },
        py: 1.25,
        fontSize: 13,
        borderBottom: '1px solid',
        borderColor: 'divider',
        color: 'text.secondary',
      }}
    >
      <MuiLink component={Link} href="/admin" underline="hover" color="inherit">
        پنل مدیریت
      </MuiLink>
      {section !== 'نمای کلی' && section !== 'سایر' ? (
        <Typography color="text.secondary" fontSize="inherit">
          {section}
        </Typography>
      ) : null}
      <Typography color="text.primary" fontSize="inherit">
        {current?.title ?? 'صفحه فعلی'}
      </Typography>
    </Breadcrumbs>
  );
}

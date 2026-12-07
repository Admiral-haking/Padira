import { Breadcrumbs, Link as MuiLink, Stack, Typography } from '@mui/material';
import Link from 'next/link';

import type { StoreCategoryContext } from '../data';

/**
 * Compact category header — breadcrumb, title, search and controls.
 *
 * Replaces the 190–250px themed hero banner. Digikala category pages carry no
 * decorative banner: the first thing below the site header is the trail and the
 * products. The banner cost roughly a third of the first screen on mobile and
 * pushed the grid below the fold on every category.
 *
 * The result count deliberately lives in `StoreResultsToolbar` instead of beside
 * the title: the total only exists once the product query has run, and this
 * header renders above that Suspense boundary.
 */
export default function StoreCategoryHeader({ category }: { category: StoreCategoryContext }) {
  return (
    <Stack spacing={0.75}>
      <Breadcrumbs
        component="nav"
        aria-label="مسیر دسته‌بندی"
        separator="›"
        sx={{
          display: { xs: 'none', sm: 'flex' },
          fontSize: 12,
          color: 'text.secondary',
          '& .MuiBreadcrumbs-separator': { mx: 0.75 },
        }}
      >
        <MuiLink component={Link} href="/" underline="hover" color="inherit">
          خانه
        </MuiLink>
        <MuiLink component={Link} href="/store" underline="hover" color="inherit">
          فروشگاه
        </MuiLink>
        {category.breadcrumbs.map((crumb, index) => {
          const isLast = index === category.breadcrumbs.length - 1;
          return isLast ? (
            <Typography key={crumb.id} color="text.secondary" fontSize="inherit">
              {crumb.name}
            </Typography>
          ) : (
            <MuiLink
              key={crumb.id}
              component={Link}
              href={`/store/${crumb.path}`}
              underline="hover"
              color="inherit"
              sx={{ whiteSpace: 'nowrap' }}
            >
              {crumb.name}
            </MuiLink>
          );
        })}
      </Breadcrumbs>

      <Typography
        component="h1"
        sx={{
          fontSize: { xs: 18, md: 21 },
          fontWeight: 750,
          letterSpacing: 0,
          minWidth: 0,
        }}
      >
        {category.active.name}
      </Typography>
    </Stack>
  );
}

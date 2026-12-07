import { Breadcrumbs, Link as MuiLink, Typography } from '@mui/material';
import Link from 'next/link';

import type { ProductDetailData } from '../data';

type ProductBreadcrumbProps = {
  categories: ProductDetailData['categories'];
  title: string;
};

/**
 * The thin category trail above the main grid.
 *
 * Digikala runs this as a standalone strip across the full page width rather
 * than nesting it inside the title column, so the three columns below all start
 * at the same baseline. Split out of `ProductHeader` for exactly that move.
 *
 * It remains horizontally scrollable on mobile so the full category path stays
 * available without wrapping above the gallery.
 */
export default function ProductBreadcrumb({ categories, title }: ProductBreadcrumbProps) {
  return (
    <Breadcrumbs
      component="nav"
      aria-label="مسیر دسترسی محصول"
      separator="›"
      sx={{
        display: 'flex',
        gap: { xs: 0.25, md: 0.5 },
        overflowX: 'auto',
        whiteSpace: 'nowrap',
        scrollbarWidth: 'none',
        px: { xs: 3, md: 0 },
        py: { xs: 1.25, md: 2 },
        borderTop: { xs: 0, md: '1px solid' },
        borderColor: '#ededed',
        fontSize: 12,
        color: 'text.secondary',
        mb: { xs: 0, md: 1 },
        '&::-webkit-scrollbar': { display: 'none' },
        '& .MuiBreadcrumbs-ol': { flexWrap: 'nowrap' },
        '& .MuiBreadcrumbs-li': { minWidth: 0 },
        '& .MuiBreadcrumbs-separator': { mx: 0.75 },
      }}
    >
      <MuiLink component={Link} href="/" underline="hover" color="inherit">
        خانه
      </MuiLink>
      <MuiLink component={Link} href="/store" underline="hover" color="inherit">
        فروشگاه
      </MuiLink>
      {categories.map((category) => (
        <MuiLink
          key={category.id}
          component={Link}
          href={`/store/${category.path}`}
          underline="hover"
          color="inherit"
          sx={{ whiteSpace: 'nowrap' }}
        >
          {category.name}
        </MuiLink>
      ))}
      <Typography
        color="text.secondary"
        fontSize="inherit"
        sx={{
          maxWidth: { sm: 240, md: 380 },
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {title}
      </Typography>
    </Breadcrumbs>
  );
}

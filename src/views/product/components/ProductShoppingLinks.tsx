import { Box, Link as MuiLink, Stack, Typography } from '@mui/material';
import Link from 'next/link';

import type { ProductDetailData } from '../data';

/**
 * A small, crawlable commerce hub near the product recommendations.  These are
 * real category destinations for the current SKU, rather than manufactured
 * keyword links, so they help both shoppers and crawlers move from a detail
 * page back into useful product listings.
 */
export default function ProductShoppingLinks({
  product,
}: {
  product: Pick<ProductDetailData, 'categories' | 'title'>;
}) {
  const categories = Array.from(
    new Map(
      product.categories
        .filter((category) => category.path?.trim() && category.name?.trim())
        .map((category) => [category.path, category]),
    ).values(),
  );

  if (categories.length === 0) return null;

  return (
    <Box component="nav" aria-label={`مسیرهای خرید مرتبط با ${product.title}`} sx={{ mt: 2.5 }}>
      <Stack direction="row" flexWrap="wrap" alignItems="center" gap={0.75}>
        <Typography component="span" sx={{ fontSize: 13, fontWeight: 750, ml: 0.25 }}>
          ادامهٔ خرید:
        </Typography>
        <MuiLink component={Link} href="/store" underline="hover" sx={{ fontSize: 13 }}>
          همهٔ کالاها
        </MuiLink>
        {categories.map((category) => (
          <MuiLink
            key={category.id}
            component={Link}
            href={`/store/${category.path}`}
            underline="hover"
            sx={{ fontSize: 13 }}
          >
            {`خرید ${category.name}`}
          </MuiLink>
        ))}
      </Stack>
    </Box>
  );
}

'use client';

import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import { Box, IconButton, Stack, Typography } from '@mui/material';
import { useEffect, useState } from 'react';

import ProductCard, { type ProductCardProps } from '@/components/product';
import { useRecentlyViewed } from '@/hooks/useRecentlyViewed';
import { useHorizontalRail } from '@/hooks/use-horizontal-rail';
import { surfaceCardSx } from '@/theme/surface-tokens';
import { axiosRequest, safeJson } from '@/utils/axios-request';

/** One row on every breakpoint: 2 / 3 / 4 cards, matching the suggestion grids. */
const MAX_ITEMS = 10;

/**
 * "بازدیدهای اخیر" — the products this browser looked at, most recent first.
 *
 * Rendered client-side from localStorage ids, with card data fetched fresh so
 * prices are never stale. `excludeId` drops the product currently being viewed:
 * showing the page you are already on as a "recently viewed" suggestion is noise.
 *
 * Renders nothing until there is something worth showing, so a first-time visitor
 * never sees an empty band.
 */
export default function RecentlyViewed({ excludeId }: { excludeId?: string }) {
  const { ids } = useRecentlyViewed();
  const [products, setProducts] = useState<ProductCardProps[]>([]);
  const { railRef, canGoBack, canGoForward, move } = useHorizontalRail();

  const wanted = ids.filter((id) => id !== excludeId).slice(0, MAX_ITEMS);
  const key = wanted.join(',');

  useEffect(() => {
    if (!key) {
      setProducts([]);
      return;
    }
    let active = true;
    void axiosRequest(`/api/store/products/by-ids?ids=${encodeURIComponent(key)}`)
      .then((response) => safeJson<{ products?: ProductCardProps[] }>(response))
      .then((data) => {
        // The effect may have been superseded while the request was in flight.
        if (active) setProducts(Array.isArray(data.products) ? data.products : []);
      })
      .catch(() => {
        // A failed lookup leaves the row hidden rather than surfacing an error
        // for a secondary convenience.
      });
    return () => {
      active = false;
    };
  }, [key]);

  const visible = products.slice(0, MAX_ITEMS);
  if (visible.length === 0) return null;

  return (
    <Box
      component="section"
      aria-labelledby="recently-viewed-title"
      sx={{ ...surfaceCardSx, position: 'relative', overflow: 'hidden' }}
    >
      <Stack direction="row" alignItems="center" sx={{ px: 3, pt: 3, mb: 3 }}>
        <Typography
          id="recently-viewed-title"
          component="h2"
          sx={{ fontSize: { xs: 16, lg: 24 }, fontWeight: 500 }}
        >
          بازدیدهای اخیر شما
        </Typography>
      </Stack>

      <IconButton
        aria-label="محصولات قبلی"
        disabled={!canGoBack}
        onClick={() => move(-1)}
        sx={railButtonSx('right')}
      >
        <ChevronRightRoundedIcon />
      </IconButton>
      <IconButton
        aria-label="محصولات بعدی"
        disabled={!canGoForward}
        onClick={() => move(1)}
        sx={railButtonSx('left')}
      >
        <ChevronLeftRoundedIcon />
      </IconButton>

      <Box
        ref={railRef}
        sx={{
          display: 'flex',
          gap: 1,
          px: 3,
          pb: 3,
          overflowX: 'auto',
          scrollSnapType: 'x proximity',
          overscrollBehaviorInline: 'contain',
          scrollbarWidth: 'none',
          '&::-webkit-scrollbar': { display: 'none' },
          '@media (min-width: 1024px)': { gap: 2 },
        }}
      >
        {visible.map((product) => (
          <Box
            key={`recent-${product.id}`}
            sx={{
              minWidth: 0,
              flex: { xs: '0 0 calc((100% - 9.6px) / 2.2)', sm: '0 0 calc((100% - 17.6px) / 3.2)' },
              '@media (min-width: 768px)': { flex: '0 0 calc((100% - 25.6px) / 4.2)' },
              '@media (min-width: 1024px)': { flex: '0 0 calc((100% - 64px) / 5)' },
              scrollSnapAlign: 'start',
              '& .MuiCard-root': { height: '100%' },
            }}
          >
            <ProductCard {...product} />
          </Box>
        ))}
      </Box>
    </Box>
  );
}

const railButtonSx = (side: 'left' | 'right') => ({
  display: { xs: 'none', lg: 'inline-flex' },
  position: 'absolute',
  top: '48%',
  [side]: 8,
  zIndex: 4,
  width: 44,
  height: 44,
  border: '1px solid',
  borderColor: 'divider',
  bgcolor: 'rgba(255,255,255,.94)',
  '& svg': { fontSize: 16 },
  '&:focus-visible': { outline: '3px solid', outlineColor: 'secondary.main', outlineOffset: 2 },
  '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
  '&:hover': { bgcolor: 'common.white', borderColor: 'grey.400' },
});

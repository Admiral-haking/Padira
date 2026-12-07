import ProductCard, { type ProductCardProps } from '@/components/product';
import { Box, Grid, Stack, Typography } from '@mui/material';

import { PDP_SCROLL_MARGIN, pdpCardPadding, pdpCardSx } from '../pdp-tokens';

type ProductSuggestionGridProps = {
  id?: string;
  title: string;
  subtitle?: string;
  /** Colour of the accent bar beside the heading. */
  accent: 'success' | 'secondary';
  items: ProductCardProps[];
  keyPrefix: string;
};

/**
 * A titled row of product cards — used by both "جایگزین‌های اقتصادی‌تر" and
 * "محصولات مشابه".
 *
 * The grid is deliberately uniform: 2 / 3 / 4 cards per row with every cell the
 * same size. The previous layout gave the first card double width and nudged
 * every third card down by 10–12px with a `translateY`, which read as a broken
 * row rather than a designed stagger — prices and buy buttons no longer lined up
 * across the row, which is the one thing a comparison grid has to get right.
 * `ProductCard` is already built to stretch to its cell (`height: 100%`), so
 * equal cells give equal cards for free.
 */
export default function ProductSuggestionGrid({
  id,
  title,
  subtitle,
  accent,
  items,
  keyPrefix,
}: ProductSuggestionGridProps) {
  if (items.length === 0) return null;

  return (
    <Box
      component="section"
      id={id}
      aria-labelledby={id ? `${id}-title` : undefined}
      sx={{ ...pdpCardSx, p: pdpCardPadding, scrollMarginTop: PDP_SCROLL_MARGIN }}
    >
      <Stack direction="row" alignItems="flex-start" gap={1.25} sx={{ mb: { xs: 1.75, md: 2.25 } }}>
        <Box
          aria-hidden
          sx={{
            width: 3,
            height: 20,
            mt: 0.25,
            borderRadius: 1,
            flexShrink: 0,
            bgcolor: accent === 'success' ? 'success.main' : 'secondary.main',
          }}
        />
        <Box sx={{ minWidth: 0 }}>
          <Typography
            id={id ? `${id}-title` : undefined}
            component="h2"
            sx={{ fontSize: { xs: 16, md: 18 }, fontWeight: 800 }}
          >
            {title}
          </Typography>
          {subtitle ? (
            <Typography sx={{ fontSize: 12.5, color: 'text.secondary', mt: 0.4 }}>
              {subtitle}
            </Typography>
          ) : null}
        </Box>
      </Stack>

      <Grid container spacing={{ xs: 1.25, sm: 1.5, md: 2 }}>
        {items.map((item) => (
          <Grid key={`${keyPrefix}-${item.id}`} size={{ xs: 6, sm: 4, md: 3 }}>
            <ProductCard {...item} />
          </Grid>
        ))}
      </Grid>
    </Box>
  );
}

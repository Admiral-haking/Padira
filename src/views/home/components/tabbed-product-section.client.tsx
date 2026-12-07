'use client';

import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import { Box, IconButton, Stack } from '@mui/material';
import { useMemo, useState } from 'react';
import { useHorizontalRail } from '@/hooks/use-horizontal-rail';

import ProductCard, { type ProductCardProps } from '@/components/product';
import ProductRailSeeAll from './product-rail-see-all';

export type ProductTab = {
  id: string;
  label: string;
  /** Every category id in this tab's subtree; a product matches if it has any. */
  matchIds: string[];
};

/** Below this a tab is not worth showing — a tab that reveals one card is noise. */
const MIN_PRODUCTS_PER_TAB = 2;

const ALL_TAB_ID = '__all__';

export default function TabbedProductSectionClient({
  products,
  tabs,
  href,
}: {
  products: ProductCardProps[];
  tabs: ProductTab[];
  href: string;
}) {
  const [active, setActive] = useState(ALL_TAB_ID);
  const { railRef, canGoBack, canGoForward, move, update } = useHorizontalRail();

  // Only keep tabs that actually have enough products in this section's set.
  // The category tree is site-wide, but a section holds ~12 products, so most
  // roots would otherwise render an empty tab.
  const visibleTabs = useMemo(() => {
    const withCounts = tabs.map((tab) => {
      const ids = new Set(tab.matchIds);
      const count = products.filter((product) =>
        (product.categoryIds ?? []).some((id) => ids.has(id)),
      ).length;
      return { tab, count };
    });
    return withCounts
      .filter((entry) => entry.count >= MIN_PRODUCTS_PER_TAB)
      .map((entry) => entry.tab);
  }, [products, tabs]);

  const shown = useMemo(() => {
    if (active === ALL_TAB_ID) return products;
    const tab = visibleTabs.find((item) => item.id === active);
    if (!tab) return products;
    const ids = new Set(tab.matchIds);
    return products.filter((product) => (product.categoryIds ?? []).some((id) => ids.has(id)));
  }, [active, products, visibleTabs]);

  return (
    <Box sx={{ position: 'relative', px: { xs: 1.5, md: 2 }, pb: { xs: 1.5, md: 2 } }}>
      {visibleTabs.length > 0 ? (
        <Stack
          direction="row"
          gap={0.75}
          role="tablist"
          sx={{
            mb: 1,
            overflowX: 'auto',
            borderBottom: 0,
            scrollbarWidth: 'none',
            '&::-webkit-scrollbar': { display: 'none' },
          }}
        >
          {[{ id: ALL_TAB_ID, label: 'همه', matchIds: [] }, ...visibleTabs].map((tab) => {
            const selected = tab.id === active;
            return (
              <Box
                key={tab.id}
                component="button"
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => {
                  setActive(tab.id);
                  requestAnimationFrame(update);
                }}
                // Active underline as an inline style rather than `sx`: it is
                // one declaration that must track `selected` exactly, and
                // inline beats every generated class, so it cannot be lost to
                // emotion class ordering or to the `borderColor` shorthand.
                sx={{
                  flexShrink: 0,
                  border: 0,
                  p: 0,
                  px: 1.1,
                  py: 0.65,
                  minHeight: 44,
                  borderRadius: '32px',
                  bgcolor: selected ? 'secondary.main' : 'background.paper',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  fontSize: { xs: 12, md: 13 },
                  fontWeight: selected ? 700 : 500,
                  color: selected ? 'common.white' : 'text.primary',
                  // The brand accent marks the active tab, matching the
                  // "see all" links so both controls read as one system.
                  //
                  // Longhands, not `borderBottom: '2px solid'` + `borderColor`:
                  // the shorthand carries an implicit colour, so whichever
                  // emotion emits last wins and the underline stops tracking
                  // the selected tab.
                  // Underline lives in the inline `style` above.
                  // Pull the 2px rule down onto the container's hairline so the
                  // active marker sits on the line rather than above it.
                  mb: 0,
                  transition: 'color .16s ease, border-color .16s ease',
                  '&:hover': {
                    color: selected ? 'common.white' : 'text.primary',
                    bgcolor: selected ? 'secondary.dark' : 'grey.100',
                  },
                  '&:focus-visible': {
                    outline: '3px solid',
                    outlineColor: 'secondary.main',
                    outlineOffset: 2,
                  },
                }}
              >
                {tab.label}
              </Box>
            );
          })}
        </Stack>
      ) : null}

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
          '@media (min-width: 1024px)': { gap: 2 },
          overflowX: 'auto',
          scrollSnapType: 'x proximity',
          scrollbarWidth: 'none',
          '&::-webkit-scrollbar': { display: 'none' },
          '@media (prefers-reduced-motion: reduce)': {
            scrollBehavior: 'auto',
            scrollSnapType: 'none',
          },
          alignItems: 'stretch',
          overscrollBehaviorInline: 'contain',
          scrollPaddingInline: { xs: 12, md: 20 },
        }}
      >
        {/* Every card the same size — deliberately no per-index `layoutVariant`.
              Switching some cards to `compact` misaligns the price and CTA across
              a row, which is the one thing a comparison grid has to hold. */}
        {shown.map((item, index) => (
          <Box
            key={item.id}
            sx={{
              minWidth: 0,
              flex: {
                xs: '0 0 calc((100% - 9.6px) / 2.2)',
                sm: '0 0 calc((100% - 17.6px) / 3.2)',
              },
              '@media (min-width: 768px)': {
                flex: '0 0 calc((100% - 25.6px) / 4.2)',
              },
              '@media (min-width: 1024px)': {
                flex: '0 0 calc((100% - 64px) / 5)',
              },
              scrollSnapAlign: 'start',
              '& .MuiCard-root': { height: '100%' },
            }}
          >
            <ProductCard {...item} priorityImage={index < 2} />
          </Box>
        ))}
        <Box sx={railItemSx}>
          <ProductRailSeeAll href={href} />
        </Box>
      </Box>
    </Box>
  );
}

const railItemSx = {
  minWidth: 0,
  flex: { xs: '0 0 calc((100% - 9.6px) / 2.2)', sm: '0 0 calc((100% - 17.6px) / 3.2)' },
  '@media (min-width: 768px)': { flex: '0 0 calc((100% - 25.6px) / 4.2)' },
  '@media (min-width: 1024px)': { flex: '0 0 calc((100% - 64px) / 5)' },
  scrollSnapAlign: 'start',
} as const;

const railButtonSx = (side: 'left' | 'right') => ({
  display: { xs: 'none', lg: 'inline-flex' },
  position: 'absolute',
  top: '48%',
  [side]: 8,
  zIndex: 4,
  width: 32,
  height: 32,
  border: '1px solid',
  borderColor: 'divider',
  bgcolor: 'rgba(255,255,255,.94)',
  boxShadow: 'none',
  '& svg': { fontSize: 16 },
  '&:hover': { bgcolor: 'common.white', borderColor: 'grey.400' },
});

'use client';

import { Box, Button, Stack, Typography } from '@mui/material';

import type { StoreViewSearchParams } from '..';
import type { StoreFilterAttribute } from '../data';
import { STORE_STICKY_TOP, storeCardSx } from '../store-tokens';
import StoreFilterGroup from './StoreFilterGroup';
import StorePriceFilter from './StorePriceFilter';
import { normalizeAttributes, useStoreFilters } from './use-store-filters';

type StoreFilterSidebarProps = {
  attributes: StoreFilterAttribute[];
  searchParams: StoreViewSearchParams;
};

/**
 * The persistent desktop filter rail.
 *
 * This is the biggest gap the store redesign closes: filters used to live only in
 * a `Drawer`, so even on a 1920px screen narrowing a category meant opening a
 * modal, picking, applying, and losing sight of the grid. Here each toggle
 * applies immediately — with the results visible beside it, a staged
 * "اعمال فیلتر" step buys nothing.
 *
 * Rendered `display: none` below `md`; `StoreFilters` still owns the mobile
 * drawer, where staging *is* right because the grid is hidden behind it.
 */
export default function StoreFilterSidebar({ attributes, searchParams }: StoreFilterSidebarProps) {
  const {
    applied,
    totalAppliedCount,
    priceRange,
    onSale,
    toggleAndApply,
    setScalarParams,
    clearAll,
  } = useStoreFilters({ attributes, searchParams });

  // Price and sale filters apply to every category, so the rail is useful even
  // where a category defines no filterable attributes — it used to disappear.

  const selected = normalizeAttributes(applied, attributes);

  return (
    <Box
      component="aside"
      aria-label="فیلترها"
      sx={{
        display: { xs: 'none', md: 'block' },
        position: 'sticky',
        top: STORE_STICKY_TOP,
        maxHeight: `calc(100vh - ${STORE_STICKY_TOP.md + 16}px)`,
        overflowY: 'auto',
        ...storeCardSx,
        p: 2,
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        gap={1}
        sx={{ mb: 0.5 }}
      >
        <Typography component="h2" sx={{ fontSize: 14.5, fontWeight: 800 }}>
          فیلترها
        </Typography>
        {totalAppliedCount > 0 ? (
          <Button
            size="small"
            color="secondary"
            onClick={clearAll}
            sx={{ fontSize: 13, fontWeight: 800, minWidth: 0, px: 1 }}
          >
            حذف همه
          </Button>
        ) : null}
      </Stack>

      <StorePriceFilter
        min={priceRange.min}
        max={priceRange.max}
        onSale={onSale}
        onApply={setScalarParams}
      />

      {attributes.map((attribute) => (
        <StoreFilterGroup
          key={attribute.key}
          attribute={attribute}
          selected={selected}
          onToggle={toggleAndApply}
        />
      ))}
    </Box>
  );
}

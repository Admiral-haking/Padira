'use client';

import { Button, Chip, Stack } from '@mui/material';

import type { StoreViewSearchParams } from '..';
import type { StoreFilterAttribute } from '../data';
import { ON_SALE_PARAM, PRICE_MAX_PARAM, PRICE_MIN_PARAM } from './search-params';
import { normalizeAttributes, useStoreFilters } from './use-store-filters';

const faPrice = (value: number) => value.toLocaleString('fa-IR');

const chipSx = {
  fontSize: 12,
  fontWeight: 600,
  borderRadius: 1,
  bgcolor: 'background.paper',
  border: '1px solid',
  borderColor: 'divider',
} as const;

type StoreAppliedFiltersProps = {
  attributes: StoreFilterAttribute[];
  searchParams: StoreViewSearchParams;
};

/**
 * The row of removable chips for currently-applied filters.
 *
 * Digikala shows this above the grid so the active narrowing is visible without
 * opening the filter panel — previously the only signal was a count badge on the
 * filter button, which told you *how many* filters were on but not which.
 */
export default function StoreAppliedFilters({
  attributes,
  searchParams,
}: StoreAppliedFiltersProps) {
  const {
    applied,
    totalAppliedCount,
    priceRange,
    onSale,
    toggleAndApply,
    setScalarParams,
    clearAll,
  } = useStoreFilters({ attributes, searchParams });

  // Counts price and sale too: a shopper who set only a price bound still needs a
  // visible, removable chip for it.
  if (totalAppliedCount === 0) return null;

  const selected = normalizeAttributes(applied, attributes);
  const labelFor = (attributeKey: string, value: string) => {
    const attribute = attributes.find((item) => item.key === attributeKey);
    const option = attribute?.options.find((item) => item.value === value);
    return `${attribute?.label ?? attributeKey}: ${option?.label ?? value}`;
  };

  return (
    <Stack direction="row" gap={0.75} flexWrap="wrap" alignItems="center">
      {Object.entries(selected).flatMap(([key, values]) =>
        values.map((value) => (
          <Chip
            key={`${key}-${value}`}
            label={labelFor(key, value)}
            size="small"
            onDelete={() => toggleAndApply(key, value)}
            sx={chipSx}
          />
        )),
      )}

      {priceRange.min !== undefined ? (
        <Chip
          label={`از ${faPrice(priceRange.min)} تومان`}
          size="small"
          onDelete={() => setScalarParams({ [PRICE_MIN_PARAM]: undefined })}
          sx={chipSx}
        />
      ) : null}

      {priceRange.max !== undefined ? (
        <Chip
          label={`تا ${faPrice(priceRange.max)} تومان`}
          size="small"
          onDelete={() => setScalarParams({ [PRICE_MAX_PARAM]: undefined })}
          sx={chipSx}
        />
      ) : null}

      {onSale ? (
        <Chip
          label="فقط تخفیف‌دار"
          size="small"
          onDelete={() => setScalarParams({ [ON_SALE_PARAM]: undefined })}
          sx={chipSx}
        />
      ) : null}

      <Button
        size="small"
        color="secondary"
        onClick={clearAll}
        sx={{ fontSize: 12, fontWeight: 700, minWidth: 0, px: 0.75 }}
      >
        حذف همه
      </Button>
    </Stack>
  );
}

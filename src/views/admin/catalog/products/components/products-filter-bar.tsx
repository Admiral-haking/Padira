'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Box, Button, Chip, InputAdornment, MenuItem, Stack, TextField } from '@mui/material';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import FilterAltOffRoundedIcon from '@mui/icons-material/FilterAltOffRounded';

import { adminCardSx } from '@/components/admin/admin-tokens';
import { fetchProductTypeOptions, type ProductTypeOption } from './products-filter-api';
import { buildProductsFilterUrl, type ProductFilterUpdates } from './products-filter-state';

const STATUS_OPTIONS: { value: 'active' | 'draft' | 'archived'; label: string }[] = [
  { value: 'active', label: 'فعال' },
  { value: 'draft', label: 'پیش‌نویس' },
  { value: 'archived', label: 'آرشیو' },
];

/**
 * Complete, self-contained filter/search bar for the products list. Drives the
 * URL query (q, status[], productTypeId), which the page reads to build its API
 * request. Search submits on Enter or after a short debounce; status is a
 * multi-toggle; product type is a dropdown. Resetting clears everything.
 */
export default function ProductsFilterBar({
  q,
  status,
  productTypeId,
}: {
  q: string;
  status: string[];
  productTypeId: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [term, setTerm] = useState(q);
  const [types, setTypes] = useState<ProductTypeOption[]>([]);

  // Keep the local search box in sync if the URL changes elsewhere.
  useEffect(() => {
    setTerm(q);
  }, [q]);

  // Load product types once for the dropdown.
  useEffect(() => {
    let alive = true;
    fetchProductTypeOptions()
      .then((nextTypes) => {
        if (alive) setTypes(nextTypes);
      })
      .catch(() => null);
    return () => {
      alive = false;
    };
  }, []);

  /** Merge updates into the current query, always resetting to page 1. */
  function apply(updates: ProductFilterUpdates) {
    router.replace(buildProductsFilterUrl(searchParams?.entries() ?? [], updates));
  }

  // Debounce free-text search so we don't hit the API on every keystroke.
  useEffect(() => {
    const handle = setTimeout(() => {
      if (term.trim() !== q.trim()) apply({ q: term });
    }, 450);
    return () => clearTimeout(handle);
  }, [term]);

  function toggleStatus(value: string) {
    const next = status.includes(value) ? status.filter((s) => s !== value) : [...status, value];
    apply({ status: next });
  }

  const hasFilters = useMemo(
    () => Boolean(q.trim()) || status.length > 0 || Boolean(productTypeId),
    [q, status, productTypeId],
  );

  return (
    <Box sx={{ ...adminCardSx, p: { xs: 1.25, md: 1.5 } }}>
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        gap={1.25}
        alignItems={{ xs: 'stretch', md: 'center' }}
        flexWrap="wrap"
        sx={{ minWidth: 0 }}
      >
        <TextField
          size="small"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') apply({ q: term });
          }}
          placeholder="جست‌وجو: عنوان، شناسه، SKU..."
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRoundedIcon fontSize="small" />
                </InputAdornment>
              ),
            },
          }}
          sx={{ flex: { md: '1 1 280px' }, minWidth: { md: 240 }, maxWidth: { md: 420 } }}
        />

        <TextField
          select
          size="small"
          label="نوع محصول"
          value={productTypeId}
          onChange={(e) => apply({ productTypeId: e.target.value })}
          sx={{ flex: { md: '0 1 200px' }, minWidth: { md: 180 } }}
        >
          <MenuItem value="">همه نوع‌ها</MenuItem>
          {types.map((t) => (
            <MenuItem key={t.id} value={t.id}>
              {t.name}
            </MenuItem>
          ))}
        </TextField>

        {/* Status is a filter, not a state readout, so the chips stay neutral:
            a green "فعال" chip beside a green "فعال" status badge in the rows
            below read as the same signal twice. Selection is the only thing
            these need to express. */}
        <Stack direction="row" gap={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
          {STATUS_OPTIONS.map((s) => {
            const active = status.includes(s.value);
            return (
              <Chip
                key={s.value}
                label={s.label}
                size="small"
                color={active ? 'primary' : 'default'}
                variant={active ? 'filled' : 'outlined'}
                onClick={() => toggleStatus(s.value)}
                clickable
              />
            );
          })}
        </Stack>

        <Box sx={{ flex: 1 }} />

        {hasFilters ? (
          <Button
            size="small"
            color="inherit"
            startIcon={<FilterAltOffRoundedIcon fontSize="small" />}
            onClick={() => {
              setTerm('');
              router.replace('/admin/catalog/products');
            }}
            sx={{ whiteSpace: 'nowrap', flexShrink: 0 }}
          >
            پاک کردن فیلترها
          </Button>
        ) : null}
      </Stack>
    </Box>
  );
}

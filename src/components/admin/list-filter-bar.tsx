'use client';

import { ReactNode } from 'react';
import {
  Box,
  Chip,
  Divider,
  InputAdornment,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import FilterAltOffRoundedIcon from '@mui/icons-material/FilterAltOffRounded';
import { Button } from '@mui/material';

import { adminCardSx, faNumber } from './admin-tokens';

export type FacetOption = { value: string; label: string; count?: number };

export type Facet = {
  /** Stable key for this facet group. */
  key: string;
  /** Persian label shown before the option chips. */
  label: string;
  options: FacetOption[];
  /** Currently selected values. */
  value: string[];
  /** Allow more than one option at once (default true). */
  multi?: boolean;
};

export type RangeFacet = {
  key: string;
  label: string;
  /** Current min / max as strings (empty = unbounded). */
  min: string;
  max: string;
  /** Optional unit shown after the inputs (e.g. "تومان"). */
  unit?: string;
};

/**
 * A reusable, compact filter bar for admin lists: a search field on top and a
 * single wrapping row of facet-chip groups + numeric ranges below it, separated
 * by dividers — instead of one full row per group, which grew very tall.
 * Each list owns its state and filtering; this is purely the consistent UI.
 */
export default function ListFilterBar({
  search,
  onSearchChange,
  searchPlaceholder = 'جست‌وجو...',
  facets = [],
  ranges = [],
  onFacetChange,
  onRangeChange,
  onClear,
  right,
  resultCount,
}: {
  search: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  facets?: Facet[];
  ranges?: RangeFacet[];
  onFacetChange?: (key: string, values: string[]) => void;
  onRangeChange?: (key: string, next: { min: string; max: string }) => void;
  onClear?: () => void;
  /** Extra controls on the right (e.g. a refresh button). */
  right?: ReactNode;
  /** Optional "N نتیجه" badge. */
  resultCount?: number;
}) {
  const activeCount =
    facets.reduce((sum, f) => sum + f.value.length, 0) +
    ranges.reduce((sum, r) => sum + (r.min.trim() ? 1 : 0) + (r.max.trim() ? 1 : 0), 0);
  const hasActive = Boolean(search.trim()) || activeCount > 0;

  function toggle(facet: Facet, value: string) {
    const has = facet.value.includes(value);
    let next: string[];
    if (facet.multi === false) {
      next = has ? [] : [value];
    } else {
      next = has ? facet.value.filter((v) => v !== value) : [...facet.value, value];
    }
    onFacetChange?.(facet.key, next);
  }

  const groupLabel = (text: string) => (
    <Typography
      variant="caption"
      color="text.secondary"
      sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}
    >
      {text}
    </Typography>
  );

  return (
    <Paper variant="outlined" sx={{ ...adminCardSx, p: 1.25 }}>
      <Stack gap={1}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          gap={1}
          alignItems={{ xs: 'stretch', sm: 'center' }}
        >
          <TextField
            size="small"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            inputProps={{ 'aria-label': searchPlaceholder }}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchRoundedIcon fontSize="small" />
                  </InputAdornment>
                ),
              },
            }}
            sx={{ minWidth: { xs: '100%', sm: 260 }, flex: { sm: '1 1 260px' }, maxWidth: 480 }}
          />
          {resultCount !== undefined && (
            <Chip
              size="small"
              variant="outlined"
              label={`${faNumber(resultCount)} نتیجه`}
              sx={{ flexShrink: 0 }}
            />
          )}
          {activeCount > 0 && (
            <Chip
              size="small"
              color="primary"
              label={`${faNumber(activeCount)} فیلتر فعال`}
              sx={{ flexShrink: 0 }}
            />
          )}
          <Box flex={1} />
          {hasActive && onClear && (
            <Button
              size="small"
              color="inherit"
              startIcon={<FilterAltOffRoundedIcon fontSize="small" />}
              onClick={onClear}
              sx={{ whiteSpace: 'nowrap', flexShrink: 0 }}
            >
              پاک کردن
            </Button>
          )}
          {right}
        </Stack>

        {(facets.length > 0 || ranges.length > 0) && (
          <Stack
            direction="row"
            alignItems="center"
            flexWrap="wrap"
            useFlexGap
            sx={{ columnGap: 0.75, rowGap: 0.75 }}
            divider={<Divider orientation="vertical" flexItem sx={{ mx: 0.5, my: 0.25 }} />}
          >
            {facets.map((facet) => (
              <Stack
                key={facet.key}
                direction="row"
                gap={0.5}
                alignItems="center"
                flexWrap="wrap"
                useFlexGap
              >
                {groupLabel(facet.label)}
                {facet.options.map((opt) => {
                  const active = facet.value.includes(opt.value);
                  return (
                    <Chip
                      key={opt.value}
                      size="small"
                      label={
                        opt.count !== undefined
                          ? `${opt.label} (${faNumber(opt.count)})`
                          : opt.label
                      }
                      color={active ? 'primary' : 'default'}
                      variant={active ? 'filled' : 'outlined'}
                      onClick={() => toggle(facet, opt.value)}
                      clickable
                      aria-pressed={active}
                      sx={{ height: 26 }}
                    />
                  );
                })}
              </Stack>
            ))}
            {ranges.map((range) => (
              <Stack
                key={range.key}
                direction="row"
                gap={0.5}
                alignItems="center"
                flexWrap="wrap"
                useFlexGap
              >
                {groupLabel(range.unit ? `${range.label} (${range.unit})` : range.label)}
                <TextField
                  size="small"
                  type="number"
                  placeholder="از"
                  inputProps={{ 'aria-label': `${range.label}؛ حداقل` }}
                  value={range.min}
                  onChange={(e) =>
                    onRangeChange?.(range.key, { min: e.target.value, max: range.max })
                  }
                  sx={{ width: 96, '& .MuiInputBase-input': { py: 0.4, fontSize: 13 } }}
                  slotProps={{ input: { inputProps: { min: 0 } } }}
                />
                <Typography variant="caption" color="text.secondary">
                  تا
                </Typography>
                <TextField
                  size="small"
                  type="number"
                  placeholder="تا"
                  inputProps={{ 'aria-label': `${range.label}؛ حداکثر` }}
                  value={range.max}
                  onChange={(e) =>
                    onRangeChange?.(range.key, { min: range.min, max: e.target.value })
                  }
                  sx={{ width: 96, '& .MuiInputBase-input': { py: 0.4, fontSize: 13 } }}
                  slotProps={{ input: { inputProps: { min: 0 } } }}
                />
              </Stack>
            ))}
          </Stack>
        )}
      </Stack>
    </Paper>
  );
}

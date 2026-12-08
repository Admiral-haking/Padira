import { Box, Stack, Typography } from '@mui/material';

import type { StoreViewSearchParams } from '..';
import type { StoreFilterAttribute } from '../data';
import StoreAppliedFilters from './StoreAppliedFilters';
import StoreFilters from './filters';
import StoreSort from './sort';

type StoreResultsToolbarProps = {
  total: number;
  attributes: StoreFilterAttribute[];
  searchParams: StoreViewSearchParams;
};

/**
 * The row above the product grid: how many results, and which filters produced
 * them.
 *
 * Lives here rather than in the category header because `total` only exists after
 * the product query resolves — this component renders inside that boundary.
 */
export default function StoreResultsToolbar({
  total,
  attributes,
  searchParams,
}: StoreResultsToolbarProps) {
  return (
    <Stack spacing={1} sx={{ mb: { xs: 1.5, md: 1.75 } }}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems={{ xs: 'stretch', sm: 'center' }}
        justifyContent="space-between"
        gap={1}
        flexWrap="nowrap"
      >
        <Typography
          sx={{
            width: 'auto',
            minWidth: 0,
            flex: 1,
            fontSize: { xs: 13, md: 13 },
            color: 'text.secondary',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {total > 0
            ? `${total.toLocaleString('fa-IR')} محصول لوازم قنادی یافت شد`
            : 'محصولی با این فیلترها یافت نشد'}
        </Typography>
        <Stack
          direction="row"
          alignItems="center"
          gap={0.75}
          sx={{ width: { xs: '100%', sm: 'auto' }, flexShrink: 0 }}
        >
          <Box sx={{ minWidth: { xs: 0, sm: 132 }, flex: { xs: 1, sm: '0 0 auto' } }}>
            <StoreSort searchParams={searchParams} />
          </Box>
          <StoreFilters attributes={attributes} searchParams={searchParams} />
        </Stack>
      </Stack>
      <StoreAppliedFilters attributes={attributes} searchParams={searchParams} />
    </Stack>
  );
}

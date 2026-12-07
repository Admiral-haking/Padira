'use client';

import { useMemo } from 'react';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import TrendingDownRoundedIcon from '@mui/icons-material/TrendingDownRounded';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Chip,
  Stack,
  Typography,
} from '@mui/material';
import type { ProductPriceHistory as PriceHistory } from '@/services/catalog/priceHistoryService';
import { formatPrice } from './view-client-helpers';

type ProductPriceHistoryProps = {
  history?: PriceHistory;
  currentPrice?: number;
};

const WIDTH = 320;
const HEIGHT = 72;
const PAD = 6;

/**
 * Compact price-trend view for the product page (backlog item 15): an inline
 * SVG sparkline of the recorded effective price plus the lowest price in the
 * trailing window. Renders only when there are at least two recorded points.
 */
export default function ProductPriceHistory({ history, currentPrice }: ProductPriceHistoryProps) {
  const points = history?.points ?? [];

  const path = useMemo(() => {
    if (points.length < 2) return '';
    const prices = points.map((point) => point.price);
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    const span = max - min || 1;
    const step = (WIDTH - PAD * 2) / (points.length - 1);
    return points
      .map((point, index) => {
        const x = PAD + index * step;
        const y = HEIGHT - PAD - ((point.price - min) / span) * (HEIGHT - PAD * 2);
        return `${index === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [points]);

  if (!history || points.length < 2) {
    return null;
  }

  const atLowest =
    typeof currentPrice === 'number' && currentPrice > 0 && currentPrice <= history.lowestInWindow;

  return (
    <Accordion
      disableGutters
      elevation={0}
      sx={{
        borderRadius: 2,
        border: '1px solid',
        borderColor: 'divider',
        bgcolor: 'background.paper',
        '&::before': { display: 'none' },
      }}
    >
      <AccordionSummary expandIcon={<ExpandMoreRoundedIcon />} sx={{ px: 1.5, minHeight: 56 }}>
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          gap={1}
          width="100%"
        >
          <Typography variant="subtitle2" fontWeight={800}>
            روند قیمت ({history.windowDays.toLocaleString('fa-IR')} روز اخیر)
          </Typography>
          {atLowest ? (
            <Chip
              size="small"
              color="success"
              icon={<TrendingDownRoundedIcon />}
              label="کمترین قیمت اخیر"
              sx={{ fontWeight: 700 }}
            />
          ) : null}
        </Stack>
      </AccordionSummary>
      <AccordionDetails sx={{ px: 1.5, pt: 0, pb: 1.5 }}>
        <Box
          component="svg"
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          role="img"
          aria-label="نمودار تغییرات قیمت"
          sx={{ width: '100%', height: 'auto', display: 'block' }}
        >
          <path
            d={path}
            fill="none"
            stroke="var(--mui-palette-primary-main)"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </Box>

        <Stack direction="row" gap={2} flexWrap="wrap" sx={{ mt: 1 }}>
          <Typography variant="caption" color="text.secondary">
            کمترین: <strong>{formatPrice(history.lowestInWindow)}</strong>
          </Typography>
          <Typography variant="caption" color="text.secondary">
            بیشترین: <strong>{formatPrice(history.highestPrice)}</strong>
          </Typography>
        </Stack>
      </AccordionDetails>
    </Accordion>
  );
}
